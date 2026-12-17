import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiActivity,
  FiAlertTriangle,
  FiCheckCircle,
  FiClipboard,
  FiRefreshCw,
  FiTrash2,
  FiTruck,
  FiUsers,
} from 'react-icons/fi';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsService, binService, requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { formatNumber } from '../../utils/formatters';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import LiveFleetMapPanel from '../../components/LiveFleetMapPanel';
import { PageSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';
import EcoTrackChatbot from '../../components/EcoTrackChatbot';

const AdminOverview = () => {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [bins, setBins] = useState([]);
  const [activeRequests, setActiveRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, catRes, monRes, binRes, reqRes] = await Promise.all([
        analyticsService.overview(),
        analyticsService.wasteCategories(),
        analyticsService.monthly(),
        binService.getAll({ page: 1, limit: 150, sortBy: 'currentFillPercentage', sortOrder: 'desc' }),
        requestService.getAll({ page: 1, limit: 50 }),
      ]);
      setOverview(ovRes.data);
      setCategories(catRes.data || []);
      setMonthly(monRes.data || []);
      setBins(binRes.data || []);
      setActiveRequests(
        (reqRes.data || []).filter((r) =>
          ['Pending', 'Assigned', 'Accepted', 'In Progress'].includes(r.status)
        )
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const res = await binService.simulate({ maxDelta: 10 });
      showToast(
        `Simulated sensor tick: ${res.data.updatedCount} bins updated, ${res.data.overflowingAlerts.length} overflow alerts.`,
        'info'
      );
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSimulating(false);
    }
  };

  const urgentBins = bins.filter((b) => b.currentFillPercentage >= 70).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Municipal Command Overview
          </h2>
          <p className="text-sm text-gray-500">
            Live waste collection metrics, smart-bin telemetry, and fleet dispatch across Vijayawada
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-300 bg-white text-[#14532D] text-sm font-semibold hover:bg-emerald-50 disabled:opacity-60 transition-colors"
          >
            <FiRefreshCw className={`h-4 w-4 ${simulating ? 'animate-spin' : ''}`} />
            {simulating ? 'Simulating...' : 'Simulate Sensors'}
          </button>
          <Link
            to="/admin/requests"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534]"
          >
            Dispatch Requests
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {loading && !overview ? (
            <PageSkeleton />
          ) : error && !overview ? (
            <ErrorState message={error} onRetry={loadDashboard} />
          ) : overview ? (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Total Waste Requests"
          value={formatNumber(overview.totalRequests)}
          subtitle={`${overview.pendingRequests} pending • ${overview.assignedRequests} assigned`}
          icon={FiClipboard}
          accent="forest"
        />
        <StatCard
          title="Collected Waste"
          value={`${formatNumber(overview.totalCollectedWeightKg, 1)} kg`}
          subtitle={`${overview.completedCollections} verified collections`}
          icon={FiTruck}
          accent="emerald"
        />
        <StatCard
          title="Completion Rate"
          value={`${overview.requestCompletionPercentage}%`}
          subtitle={`${overview.inProgressCollections} in progress now`}
          icon={FiCheckCircle}
          accent="blue"
        />
        <StatCard
          title="Overflowing Bins"
          value={overview.overflowingBins}
          subtitle={`${overview.binsNeedingCollection} bins >= 70% full`}
          icon={FiAlertTriangle}
          accent={overview.overflowingBins > 0 ? 'red' : 'emerald'}
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Registered Citizens"
          value={formatNumber(overview.totalCitizens)}
          icon={FiUsers}
          accent="emerald"
        />
        <StatCard
          title="Field Workers"
          value={formatNumber(overview.totalWorkers)}
          subtitle={`${overview.activeWorkers} available now`}
          icon={FiActivity}
          accent="forest"
        />
        <StatCard
          title="Smart Bins Tracked"
          value={formatNumber(overview.totalBins)}
          subtitle={`${overview.fullBins} full (85-94%)`}
          icon={FiTrash2}
          accent="amber"
        />
        <StatCard
          title="Accepted / Queued"
          value={formatNumber(overview.acceptedRequests)}
          subtitle="Ready for field pickup"
          icon={FiClipboard}
          accent="blue"
        />
      </div>

      {/* Live Route Optimization & Vehicle Tracking (matching SaaS command layout) */}
      <LiveFleetMapPanel
        bins={bins}
        requests={activeRequests}
        overview={overview}
        height="400px"
      />

      {/* High-Fill Bins Alert Strip */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-bold text-gray-900 font-display">
              High-Fill Bins Alert
            </h3>
            <span className="text-xs font-semibold text-red-600 bg-red-50 px-2.5 py-0.5 rounded-full">
              {overview.binsNeedingCollection} Urgent
            </span>
          </div>
          <Link to="/admin/bins" className="text-xs font-semibold text-emerald-700 hover:underline">
            Manage all bins &rarr;
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {urgentBins.map((b) => (
            <div
              key={b._id}
              className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-900">{b.binCode}</span>
                <StatusBadge status={b.status} />
              </div>
              <p className="text-xs text-gray-500">
                {b.area} • {b.wasteCategory} ({b.capacity} kg)
              </p>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    b.currentFillPercentage >= 95
                      ? 'bg-red-500'
                      : b.currentFillPercentage >= 85
                      ? 'bg-orange-500'
                      : 'bg-amber-500'
                  }`}
                  style={{ width: `${b.currentFillPercentage}%` }}
                />
              </div>
              <div className="text-right text-[11px] font-semibold text-gray-700">
                {b.currentFillPercentage}% full
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            Monthly Waste Collected (kg)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="totalWeightKg"
                  name="Collected (kg)"
                  stroke="#14532D"
                  fill="#10B981"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            Collected Weight by Waste Category (kg)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="totalWeightKg" name="Weight (kg)" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
            </>
          ) : null}
        </div>

        <div className="xl:col-span-4 xl:sticky xl:top-6">
          <EcoTrackChatbot onActionExecuted={loadDashboard} />
        </div>
      </div>
    </div>
  );
};

export default AdminOverview;
