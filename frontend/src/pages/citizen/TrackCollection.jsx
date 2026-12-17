import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCrosshair, FiRefreshCw, FiTruck } from 'react-icons/fi';
import { requestService, workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import StatusBadge from '../../components/StatusBadge';
import SmartBinMap from '../../components/SmartBinMap';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { PageSkeleton } from '../../components/SkeletonLoader';
import { formatDate, formatDateTime } from '../../utils/formatters';

const TrackCollection = () => {
  const { showToast } = useToast();
  const [activeRequests, setActiveRequests] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [customerGps, setCustomerGps] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [reqRes, fleetRes] = await Promise.all([
        requestService.getAll({ page: 1, limit: 50 }),
        workerService.getLiveFleet(),
      ]);
      const active = (reqRes.data || []).filter((r) =>
        ['Pending', 'Assigned', 'Accepted', 'In Progress'].includes(r.status)
      );
      setActiveRequests(active);
      setVehicles(fleetRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [load]);

  const handlePinMyLocation = () => {
    if (!navigator.geolocation) {
      showToast('Browser Geolocation is unavailable.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomerGps({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 0),
          pinnedAt: new Date().toISOString(),
          source: 'Live GPS',
        });
        showToast('Your live GPS location is pinned on the tracking map.', 'success');
      },
      (geoErr) => {
        showToast(geoErr.message || 'Could not acquire live GPS.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const routes = vehicles
    .filter((v) => (v.stops || []).length > 0)
    .map((v) => ({
      id: v.workerId,
      color: '#2563eb',
      positions: [
        [Number(v.latitude), Number(v.longitude)],
        ...v.stops.map((s) => [Number(s.latitude), Number(s.longitude)]),
      ],
    }));

  const mapCenter = customerGps
    ? [customerGps.latitude, customerGps.longitude]
    : activeRequests[0]
    ? [activeRequests[0].latitude, activeRequests[0].longitude]
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Track Live Collection
          </h2>
          <p className="text-sm text-gray-500">
            Real-time pickup coordinates, assigned truck routes, and live GPS timestamps
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handlePinMyLocation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <FiCrosshair className="h-3.5 w-3.5" /> Pin My Live GPS
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold"
          >
            <FiRefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {activeRequests.length === 0 ? (
        <EmptyState
          title="No active pickups to track"
          description="Submit a new waste request to track its assignment and live vehicle progress."
          action={
            <Link
              to="/citizen/submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
            >
              Submit Request
            </Link>
          }
        />
      ) : (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {vehicles.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#14532D] flex items-center gap-1.5">
                  <FiTruck className="h-3.5 w-3.5" /> Assigned Live Collection Vehicles ({vehicles.length})
                </p>
                {vehicles.map((v) => (
                  <div
                    key={v.workerId}
                    className="bg-white rounded-lg p-2.5 border border-emerald-100 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900">
                        {v.vehicleNumber || v.workerId} ({v.workerName})
                      </span>
                      <span className="font-semibold text-blue-700">{v.statusLabel}</span>
                    </div>
                    <p className="text-[11px] text-gray-500">
                      Zone: {v.assignedArea} • GPS Updated: {formatDateTime(v.lastGpsUpdate)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {activeRequests.map((req) => (
              <Link
                key={req._id}
                to={`/citizen/requests/${req._id}`}
                className="block bg-white rounded-xl border border-gray-200 p-4 hover:border-emerald-400 transition-colors shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#14532D]">{req.requestId}</span>
                  <StatusBadge status={req.status} />
                </div>
                <p className="text-xs font-medium text-gray-700 mt-1">
                  {req.wasteCategory} • {req.priority} Priority
                </p>
                <p className="text-xs text-gray-500 mt-1">{req.address}</p>
                <p className="text-[11px] font-mono text-gray-400 mt-1">
                  Pin: {Number(req.latitude).toFixed(5)}, {Number(req.longitude).toFixed(5)} (
                  {req.locationSource || 'Area Preset'})
                </p>
                {req.scheduledDate && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1">
                    Scheduled: {formatDate(req.scheduledDate)}
                  </p>
                )}
              </Link>
            ))}
          </div>

          <div className="lg:col-span-3">
            <SmartBinMap
              height="480px"
              requests={activeRequests}
              vehicles={vehicles}
              routes={routes}
              selectedPoint={customerGps}
              center={mapCenter}
              zoom={13}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default TrackCollection;
