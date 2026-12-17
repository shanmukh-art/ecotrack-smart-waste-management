import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiClipboard, FiClock, FiPlusCircle } from 'react-icons/fi';
import { collectionService, requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { formatDateTime, formatNumber } from '../../utils/formatters';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import SmartBinMap from '../../components/SmartBinMap';
import { StatSkeletonGrid, TableSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import EcoTrackChatbot from '../../components/EcoTrackChatbot';

const CitizenOverview = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState([]);
  const [collections, setCollections] = useState([]);
  const [totalRequests, setTotalRequests] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [reqRes, colRes] = await Promise.all([
        requestService.getAll({ page: 1, limit: 50 }),
        collectionService.getAll({ page: 1, limit: 50 }),
      ]);
      setRequests(reqRes.data || []);
      setTotalRequests(reqRes.pagination?.total || 0);
      setCollections(colRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const pendingOrActive = requests.filter((r) =>
    ['Pending', 'Assigned', 'Accepted', 'In Progress'].includes(r.status)
  ).length;
  const completedCount = requests.filter((r) => r.status === 'Completed').length;
  const totalWeightKg = collections.reduce((sum, c) => sum + Number(c.collectedWeight || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Welcome back, {user?.name}
          </h2>
          <p className="text-sm text-gray-500">
            Track your waste pickup requests and municipal recycling impact in {user?.area}
          </p>
        </div>
        <Link
          to="/citizen/submit"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <FiPlusCircle className="h-4 w-4" /> Submit Waste Request
        </Link>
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
                  title="My Total Requests"
                  value={totalRequests}
                  subtitle="All submitted reports"
                  icon={FiClipboard}
                  accent="forest"
                />
                <StatCard
                  title="Active / Pending"
                  value={pendingOrActive}
                  subtitle="Awaiting or in collection"
                  icon={FiClock}
                  accent="amber"
                />
                <StatCard
                  title="Completed Pickups"
                  value={completedCount}
                  subtitle="Successfully collected"
                  icon={FiCheckCircle}
                  accent="emerald"
                />
                <StatCard
                  title="Waste Recycled/Collected"
                  value={`${formatNumber(totalWeightKg, 1)} kg`}
                  subtitle="Verified collection weight"
                  icon={FiCheckCircle}
                  accent="blue"
                />
              </div>

              <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-gray-900 font-display">
                    Recent Waste Requests
                  </h3>
                  <Link
                    to="/citizen/requests"
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    View all &rarr;
                  </Link>
                </div>

                {requests.length === 0 ? (
                  <EmptyState
                    title="No waste requests yet"
                    description="Submit your first pickup request to schedule a collection crew."
                    action={
                      <Link
                        to="/citizen/submit"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
                      >
                        Submit Request
                      </Link>
                    }
                  />
                ) : (
                  <div className="divide-y divide-gray-100">
                    {requests.slice(0, 5).map((req) => (
                      <div
                        key={req._id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/citizen/requests/${req._id}`}
                              className="font-bold text-sm text-[#14532D] hover:underline"
                            >
                              {req.requestId}
                            </Link>
                            <span className="text-xs font-medium text-gray-600">
                              • {req.wasteCategory}
                            </span>
                            <StatusBadge status={req.priority} />
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{req.address}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-gray-400">
                            {formatDateTime(req.gpsPinnedAt || req.createdAt)}
                          </span>
                          <StatusBadge status={req.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {requests.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-gray-900 font-display">
                      Pinned Pickup Locations Map
                    </h3>
                    <Link
                      to="/citizen/track"
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      Open Live Vehicle Tracker &rarr;
                    </Link>
                  </div>
                  <SmartBinMap height="280px" requests={requests.slice(0, 10)} zoom={12} />
                </div>
              )}
            </>
          )}
        </div>

        <div className="xl:col-span-4 xl:sticky xl:top-6">
          <EcoTrackChatbot onActionExecuted={loadData} />
        </div>
      </div>
    </div>
  );
};

export default CitizenOverview;
