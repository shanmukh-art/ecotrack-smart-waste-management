import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { formatNumber } from '../../utils/formatters';
import StatCard from '../../components/StatCard';
import { PageSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';

const CHART_COLORS = ['#14532D', '#059669', '#10B981', '#0ea5e9', '#f59e0b', '#ef4444', '#6b7280'];

const AnalyticsPage = () => {
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [overview, setOverview] = useState(null);
  const [categories, setCategories] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [areas, setAreas] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        ...(dateRange.startDate ? { startDate: dateRange.startDate } : {}),
        ...(dateRange.endDate ? { endDate: dateRange.endDate } : {}),
      };
      const [ov, cat, mon, areaRes, wrk] = await Promise.all([
        analyticsService.overview(params),
        analyticsService.wasteCategories(params),
        analyticsService.monthly(params),
        analyticsService.areas(params),
        analyticsService.workers(params),
      ]);
      setOverview(ov.data);
      setCategories(cat.data || []);
      setMonthly(mon.data || []);
      setAreas(areaRes.data || []);
      setWorkers((wrk.data || []).slice(0, 10));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadAnalytics} />;
  if (!overview) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Live Operations Analytics
          </h2>
          <p className="text-sm text-gray-500">
            Real-time MongoDB aggregation metrics across requests, collections, smart bins, and crew performance
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white border border-gray-200 rounded-xl p-2 text-xs">
          <span className="font-semibold text-gray-600 px-1">Date Range:</span>
          <input
            type="date"
            value={dateRange.startDate}
            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-gray-300"
          />
          <span className="text-gray-400">to</span>
          <input
            type="date"
            value={dateRange.endDate}
            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
            className="px-2.5 py-1.5 rounded-lg border border-gray-300"
          />
          {(dateRange.startDate || dateRange.endDate) && (
            <button
              type="button"
              onClick={() => setDateRange({ startDate: '', endDate: '' })}
              className="px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 font-semibold text-gray-700"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard title="Citizens" value={formatNumber(overview.totalCitizens)} accent="forest" />
        <StatCard title="Workers" value={formatNumber(overview.totalWorkers)} accent="blue" />
        <StatCard title="Total Requests" value={formatNumber(overview.totalRequests)} accent="amber" />
        <StatCard
          title="Collected (kg)"
          value={`${formatNumber(overview.totalCollectedWeightKg, 1)} kg`}
          accent="emerald"
        />
        <StatCard
          title="Completion %"
          value={`${overview.requestCompletionPercentage}%`}
          subtitle={`${overview.overflowingBins} overflowing bins`}
          accent="emerald"
        />
      </div>

      {/* 6 Recharts Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* 1. Waste Collected by Category */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            1. Waste Collected by Category (kg)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="totalWeightKg" name="Weight (kg)" fill="#14532D" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Monthly Waste Collection */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            2. Monthly Waste Collection Trend (kg)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="totalWeightKg"
                  name="Weight (kg)"
                  stroke="#059669"
                  fill="#10B981"
                  fillOpacity={0.25}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Area-wise Waste Distribution */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            3. Area-wise Waste Distribution (kg)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={areas} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="area" type="category" width={105} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="totalWeightKg" name="Collected (kg)" fill="#10B981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Top Worker Performance */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            4. Top Worker Performance (Collected kg)
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="workerId" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="totalCollectedKg" name="Collected (kg)" fill="#047857" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Request Status Distribution */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            5. Request Status Distribution
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={overview.requestStatusDistribution.filter((d) => d.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={95}
                  paddingAngle={2}
                >
                  {overview.requestStatusDistribution.map((entry, idx) => (
                    <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 6. Smart-Bin Fill Distribution */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-sm">
          <h3 className="text-base font-bold text-gray-900 font-display mb-4">
            6. Smart-Bin Fill Distribution
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.binFillDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" name="Bin Count" radius={[6, 6, 0, 0]}>
                  {overview.binFillDistribution.map((entry) => {
                    const colorMap = {
                      Normal: '#10b981',
                      Moderate: '#14b8a6',
                      'Almost Full': '#f59e0b',
                      Full: '#f97316',
                      Overflowing: '#ef4444',
                    };
                    return <Cell key={entry.status} fill={colorMap[entry.status] || '#10b981'} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
