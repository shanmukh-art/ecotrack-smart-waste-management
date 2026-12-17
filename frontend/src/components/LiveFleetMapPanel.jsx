import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiMapPin, FiNavigation, FiRefreshCw, FiTruck } from 'react-icons/fi';
import { workerService } from '../services';
import SmartBinMap, { isValidCoordinate } from './SmartBinMap';
import { formatDateTime } from '../utils/formatters';

const ROUTE_COLORS = ['#10b981', '#2563eb', '#f59e0b', '#8b5cf6', '#059669', '#0891b2'];

const LiveFleetMapPanel = ({
  bins = [],
  requests = [],
  overview = null,
  height = '430px',
  title = 'Live Route Optimization & Vehicle Tracking',
}) => {
  const [vehicles, setVehicles] = useState([]);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [syncing, setSyncing] = useState(false);

  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [mapCenter, setMapCenter] = useState([16.5062, 80.648]);

  const loadFleet = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await workerService.getLiveFleet();
      setVehicles(res.data || []);
      setLastSyncedAt(res.timestamp || new Date().toISOString());
    } catch {
      // Non-fatal if telemetry endpoint fails transiently
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    loadFleet();
    const timer = setInterval(loadFleet, 20000);
    return () => clearInterval(timer);
  }, [loadFleet]);

  const availableZones = useMemo(() => {
    const set = new Set();
    requests.forEach((r) => r.area && set.add(r.area));
    vehicles.forEach((v) => v.assignedArea && set.add(v.assignedArea));
    return Array.from(set).sort();
  }, [requests, vehicles]);

  const filteredRequests = useMemo(
    () =>
      requests.filter((r) => {
        if (zoneFilter !== 'ALL' && r.area !== zoneFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        return true;
      }),
    [requests, zoneFilter, statusFilter]
  );

  const filteredBins = useMemo(
    () => bins.filter((b) => (zoneFilter === 'ALL' ? true : b.area === zoneFilter)),
    [bins, zoneFilter]
  );

  const filteredVehicles = useMemo(
    () =>
      vehicles.filter((v) => {
        if (zoneFilter !== 'ALL' && v.assignedArea !== zoneFilter) return false;
        if (vehicleFilter !== 'ALL' && v.workerId !== vehicleFilter) return false;
        return true;
      }),
    [vehicles, zoneFilter, vehicleFilter]
  );

  const routes = useMemo(
    () =>
      filteredVehicles
        .filter((v) => (v.stops || []).length > 0 && isValidCoordinate(v.latitude, v.longitude))
        .slice(0, 12)
        .map((v, idx) => ({
          id: v.workerId,
          color: ROUTE_COLORS[idx % ROUTE_COLORS.length],
          dashed: v.statusLabel !== 'On Route',
          positions: [
            [Number(v.latitude), Number(v.longitude)],
            ...v.stops.map((s) => [Number(s.latitude), Number(s.longitude)]),
          ],
        })),
    [filteredVehicles]
  );

  const routeStats = useMemo(() => {
    if (zoneFilter === 'ALL' && statusFilter === 'ALL' && overview) {
      const completed = Number(overview.completedCollections || 0);
      const inProgress = Number(overview.inProgressCollections || 0);
      const assigned = Number(overview.assignedRequests || 0) + Number(overview.acceptedRequests || 0);
      const pending = Number(overview.pendingRequests || 0);
      const total = Number(overview.totalRequests || completed + inProgress + assigned + pending);
      return {
        completed,
        inProgress,
        assigned,
        pending,
        total,
        coverage: Number(overview.requestCompletionPercentage || 0),
      };
    }

    const completed = filteredRequests.filter((r) => r.status === 'Completed').length;
    const inProgress = filteredRequests.filter((r) => r.status === 'In Progress').length;
    const assigned = filteredRequests.filter((r) =>
      ['Assigned', 'Accepted'].includes(r.status)
    ).length;
    const pending = filteredRequests.filter((r) => r.status === 'Pending').length;
    const total = filteredRequests.length;
    const coverage = total > 0 ? Math.round(((completed + inProgress + assigned) / total) * 100) : 0;
    return { completed, inProgress, assigned, pending, total, coverage };
  }, [zoneFilter, statusFilter, overview, filteredRequests]);

  const handleFocusVehicle = (v) => {
    if (isValidCoordinate(v.latitude, v.longitude)) {
      setMapCenter([Number(v.latitude), Number(v.longitude)]);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/90 shadow-sm overflow-hidden">
      {/* Top Toolbar */}
      <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gray-50/70">
        <div className="flex items-center gap-2">
          <FiNavigation className="h-4 w-4 text-emerald-700" />
          <h3 className="text-sm sm:text-base font-bold text-gray-900 font-display">{title}</h3>
          {lastSyncedAt && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-gray-500 bg-white px-2 py-0.5 rounded-full border border-gray-200">
              Synced {new Date(lastSyncedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-medium text-gray-700"
          >
            <option value="ALL">All Zones</option>
            {availableZones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-medium text-gray-700"
          >
            <option value="ALL">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Assigned">Assigned</option>
            <option value="Accepted">Accepted</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="text-xs rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-medium text-gray-700"
          >
            <option value="ALL">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.workerId} value={v.workerId}>
                {v.vehicleNumber || v.workerId} ({v.assignedArea})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadFleet}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-emerald-400 text-xs font-semibold text-gray-700"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>
      </div>

      {/* Main 3-Column Command Map Grid: Route Overview + Map + Live Vehicle Tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Route Overview Summary Card */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-gray-100 p-4 bg-white flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-3">
              Route Overview
            </p>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Completed
                </span>
                <span className="font-bold text-gray-900">{routeStats.completed}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> In Progress
                </span>
                <span className="font-bold text-gray-900">{routeStats.inProgress}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Assigned / Queued
                </span>
                <span className="font-bold text-gray-900">{routeStats.assigned}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-gray-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-violet-500" /> Pending
                </span>
                <span className="font-bold text-gray-900">{routeStats.pending}</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-gray-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Total Stops</span>
                <span className="font-bold text-gray-900">{routeStats.total}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-500">Route / Completion</span>
                <span className="font-bold text-emerald-700">{routeStats.coverage}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, routeStats.coverage)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100 text-[11px] text-gray-500 space-y-1">
            <div className="flex items-center gap-1.5">
              <FiMapPin className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <span>Municipal HQ: Vijayawada</span>
            </div>
            <div>Click any vehicle on the right to focus its live GPS stop route.</div>
          </div>
        </div>

        {/* Center Map */}
        <div className="lg:col-span-6 p-2 bg-gray-50/40">
          <SmartBinMap
            height={height}
            bins={filteredBins}
            requests={filteredRequests}
            vehicles={filteredVehicles}
            routes={routes}
            showDepot
            center={mapCenter}
            zoom={12}
          />
        </div>

        {/* Right Live Vehicle Tracking List */}
        <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-gray-100 p-3.5 flex flex-col max-h-[460px]">
          <div className="flex items-center justify-between mb-2.5 shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Live Vehicle Tracking ({filteredVehicles.length})
            </p>
          </div>

          {filteredVehicles.length === 0 ? (
            <div className="text-xs text-gray-500 py-8 text-center">
              No active fleet vehicles match the selected filter.
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
              {filteredVehicles.slice(0, 12).map((v) => {
                const isOnRoute = v.statusLabel === 'On Route';
                const isDispatched = v.statusLabel === 'Dispatched';
                const dotClass = isOnRoute
                  ? 'bg-blue-500'
                  : isDispatched
                  ? 'bg-amber-500'
                  : 'bg-emerald-500';
                const textClass = isOnRoute
                  ? 'text-blue-700'
                  : isDispatched
                  ? 'text-amber-700'
                  : 'text-emerald-700';

                return (
                  <button
                    key={v.workerId}
                    type="button"
                    onClick={() => handleFocusVehicle(v)}
                    className="w-full text-left rounded-xl border border-gray-200/80 hover:border-emerald-400 bg-gray-50/60 hover:bg-emerald-50/40 p-2.5 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-7 w-7 rounded-lg bg-[#14532D] text-white flex items-center justify-center shrink-0">
                          <FiTruck className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 truncate">
                            {v.vehicleNumber || v.workerId}
                          </p>
                          <p className="text-[11px] text-gray-500 truncate">
                            {v.assignedArea} • {v.workerName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold shrink-0 ${textClass}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                        {v.statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${dotClass}`}
                          style={{ width: `${Math.min(100, v.progressPercent)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-bold text-gray-700 tabular-nums">
                        {v.progressPercent}%
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-gray-500 gap-1">
                      <span className="truncate">
                        {v.nextStop ? `Next: ${v.nextStop.requestId}` : 'Standby in zone'}
                      </span>
                      <span className="shrink-0 font-mono">
                        {v.hasLiveGps
                          ? `GPS ${new Date(v.lastGpsUpdate).toLocaleTimeString()}`
                          : formatDateTime(v.lastGpsUpdate).split(',')[0]}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LiveFleetMapPanel;
