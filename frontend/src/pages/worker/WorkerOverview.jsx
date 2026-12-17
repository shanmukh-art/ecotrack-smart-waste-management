import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiClipboard, FiCrosshair, FiPlay, FiTruck } from 'react-icons/fi';
import { collectionService, requestService, workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { formatDate, formatNumber } from '../../utils/formatters';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import CompleteCollectionModal from '../../components/CompleteCollectionModal';
import { StatSkeletonGrid, TableSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import EcoTrackChatbot from '../../components/EcoTrackChatbot';

const WorkerOverview = () => {
  const { user, refreshProfile } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completingTask, setCompletingTask] = useState(null);
  const [updatingGps, setUpdatingGps] = useState(false);

  const handleBroadcastGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser Geolocation unavailable.', 'error');
      return;
    }
    setUpdatingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await workerService.updateLocation({
            latitude: Number(pos.coords.latitude.toFixed(6)),
            longitude: Number(pos.coords.longitude.toFixed(6)),
            accuracyMeters: pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null,
          });
          showToast('Live GPS telemetry updated in dispatch system!', 'success');
          if (refreshProfile) await refreshProfile();
        } catch (err) {
          showToast(extractErrorMessage(err), 'error');
        } finally {
          setUpdatingGps(false);
        }
      },
      (geoErr) => {
        setUpdatingGps(false);
        showToast(geoErr.message || 'Unable to read GPS location.', 'error');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, colRes] = await Promise.all([
        workerService.getMyTasks({ page: 1, limit: 50 }),
        collectionService.getAll({ page: 1, limit: 50 }),
      ]);
      setTasks(taskRes.data || []);
      setCollections(colRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAvailability = async (availability) => {
    if (!user?.workerProfile?._id) return;
    try {
      await workerService.update(user.workerProfile._id, { availability });
      await refreshProfile();
      showToast(`Availability set to ${availability}.`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleStatusUpdate = async (task, nextStatus) => {
    try {
      await requestService.updateStatus(task.requestId._id, { status: nextStatus });
      showToast(`Task ${task.requestId.requestId} marked ${nextStatus}.`, 'success');
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const activeTasks = tasks.filter((t) =>
    ['Assigned', 'Accepted', 'In Progress'].includes(t.status)
  );
  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const totalCollectedKg = collections.reduce((s, c) => s + Number(c.collectedWeight || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Worker Dispatch Portal
          </h2>
          <p className="text-sm text-gray-500">
            Assigned Zone: <strong>{user?.workerProfile?.assignedArea || user?.area}</strong> •{' '}
            {user?.workerProfile?.vehicleType} ({user?.workerProfile?.vehicleNumber})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBroadcastGps}
            disabled={updatingGps}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs disabled:opacity-60"
          >
            <FiCrosshair className={`h-3.5 w-3.5 ${updatingGps ? 'animate-spin' : ''}`} />
            {updatingGps ? 'Syncing GPS...' : 'Pin Live GPS'}
          </button>

          <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl p-1.5">
            {['Available', 'Busy', 'Off Duty'].map((av) => (
              <button
                key={av}
                type="button"
                onClick={() => handleAvailability(av)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  user?.workerProfile?.availability === av
                    ? 'bg-[#14532D] text-white'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {av}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {loading ? (
            <>
              <StatSkeletonGrid count={4} />
              <TableSkeleton rows={4} />
            </>
          ) : error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard
                  title="Active Tasks"
                  value={activeTasks.length}
                  subtitle="Assigned, accepted & in progress"
                  icon={FiClipboard}
                  accent="amber"
                />
                <StatCard
                  title="Completed Tasks"
                  value={completedCount}
                  subtitle="All-time completed pickups"
                  icon={FiCheckCircle}
                  accent="emerald"
                />
                <StatCard
                  title="Total Weight Collected"
                  value={`${formatNumber(totalCollectedKg, 1)} kg`}
                  subtitle="Verified waste logs"
                  icon={FiTruck}
                  accent="forest"
                />
                <StatCard
                  title="Daily Capacity"
                  value={`${user?.workerProfile?.dailyCapacityKg || 250} kg`}
                  subtitle={`Status: ${user?.workerProfile?.availability || 'Available'}`}
                  icon={FiTruck}
                  accent="blue"
                />
              </div>

              <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-gray-900 font-display">
                    Active Pickup Queue
                  </h3>
                  <Link to="/worker/tasks" className="text-xs font-semibold text-emerald-700 hover:underline">
                    View all tasks &rarr;
                  </Link>
                </div>

                {activeTasks.length === 0 ? (
                  <EmptyState
                    title="No pending tasks in your queue"
                    description="All assigned collections have been completed!"
                  />
                ) : (
                  <div className="divide-y divide-gray-100">
                    {activeTasks.slice(0, 6).map((task) => (
                      <div
                        key={task._id}
                        className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/worker/tasks/${task._id}`}
                              className="font-bold text-sm text-[#14532D] hover:underline"
                            >
                              {task.requestId?.requestId}
                            </Link>
                            <StatusBadge status={task.status} />
                            <StatusBadge status={task.requestId?.priority} />
                            <span className="text-xs text-gray-600">
                              {task.requestId?.wasteCategory}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-1">
                            {task.requestId?.address} • Scheduled: {formatDate(task.scheduledDate)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {task.status === 'Assigned' && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(task, 'Accepted')}
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                            >
                              Accept Task
                            </button>
                          )}
                          {task.status === 'Accepted' && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(task, 'In Progress')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold"
                            >
                              <FiPlay className="h-3 w-3" /> Start Collection
                            </button>
                          )}
                          {['Accepted', 'In Progress'].includes(task.status) && (
                            <button
                              type="button"
                              onClick={() => setCompletingTask(task)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              <FiCheckCircle className="h-3.5 w-3.5" /> Complete
                            </button>
                          )}
                          <Link
                            to={`/worker/tasks/${task._id}`}
                            className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            Details
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="xl:col-span-4 xl:sticky xl:top-6">
          <EcoTrackChatbot
            onActionExecuted={async () => {
              await loadData();
              if (refreshProfile) await refreshProfile();
            }}
          />
        </div>
      </div>

      <CompleteCollectionModal
        isOpen={Boolean(completingTask)}
        onClose={() => setCompletingTask(null)}
        task={completingTask}
        onCompleted={loadData}
      />
    </div>
  );
};

export default WorkerOverview;
