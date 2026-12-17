import { useCallback, useEffect, useState } from 'react';
import { FiCrosshair, FiRefreshCw } from 'react-icons/fi';
import { binService, workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import SmartBinMap from '../../components/SmartBinMap';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';
import { PageSkeleton } from '../../components/SkeletonLoader';
import { formatDateTime } from '../../utils/formatters';

const PickupLocations = () => {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [bins, setBins] = useState([]);
  const [fleet, setFleet] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncingGps, setSyncingGps] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [taskRes, binRes, fleetRes] = await Promise.all([
        workerService.getMyTasks({ page: 1, limit: 100 }),
        binService.getAll({ page: 1, limit: 150 }),
        workerService.getLiveFleet(),
      ]);
      setTasks(
        (taskRes.data || []).filter((t) =>
          ['Assigned', 'Accepted', 'In Progress'].includes(t.status)
        )
      );
      setBins(binRes.data || []);
      setFleet(fleetRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sendLocation = async (latitude, longitude, accuracyMeters = null) => {
    setSyncingGps(true);
    try {
      await workerService.updateLocation({ latitude, longitude, accuracyMeters });
      showToast('Vehicle live GPS location updated!', 'success');
      await load();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSyncingGps(false);
    }
  };

  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported. Click the map to set your position.', 'error');
      return;
    }
    setSyncingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        sendLocation(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null
        ),
      (geoErr) => {
        setSyncingGps(false);
        showToast(geoErr.message || 'Unable to read GPS.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const activeRequests = tasks.map((t) => t.requestId).filter(Boolean);
  const myVehicle = fleet[0] || null;
  const routes =
    myVehicle && myVehicle.stops?.length
      ? [
          {
            id: myVehicle.workerId,
            color: '#2563eb',
            positions: [
              [Number(myVehicle.latitude), Number(myVehicle.longitude)],
              ...myVehicle.stops.map((s) => [Number(s.latitude), Number(s.longitude)]),
            ],
          },
        ]
      : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Live Pickup Locations &amp; Route
          </h2>
          <p className="text-sm text-gray-500">
            Active stops ({activeRequests.length}) • Smart bins ({bins.length}) • Click the map or
            press Pin Live GPS to broadcast your vehicle position
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseBrowserGps}
            disabled={syncingGps}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            <FiCrosshair className={`h-3.5 w-3.5 ${syncingGps ? 'animate-spin' : ''}`} />
            {syncingGps ? 'Updating GPS...' : 'Broadcast Live GPS'}
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700"
          >
            <FiRefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {myVehicle && (
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>Vehicle:</strong> {myVehicle.vehicleNumber || myVehicle.workerId} •{' '}
            <span className="font-mono">
              {Number(myVehicle.latitude).toFixed(5)}, {Number(myVehicle.longitude).toFixed(5)}
            </span>
          </span>
          <span className="font-mono text-emerald-800">
            GPS Updated: {formatDateTime(myVehicle.lastGpsUpdate)}
          </span>
        </div>
      )}

      <SmartBinMap
        height="480px"
        bins={bins}
        requests={activeRequests}
        vehicles={fleet}
        routes={routes}
        showDepot
        onSelectLocation={({ latitude, longitude }) => sendLocation(latitude, longitude)}
        center={
          activeRequests[0]
            ? [activeRequests[0].latitude, activeRequests[0].longitude]
            : undefined
        }
        zoom={13}
      />

      {tasks.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {tasks.map((t) => (
            <div key={t._id} className="bg-white rounded-xl border border-gray-200 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#14532D]">{t.requestId?.requestId}</span>
                <StatusBadge status={t.status} />
              </div>
              <p className="text-gray-700 font-medium mt-1">{t.requestId?.address}</p>
              <p className="text-gray-400 mt-1 font-mono">
                Coords: {t.requestId?.latitude}, {t.requestId?.longitude}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PickupLocations;
