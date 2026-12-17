import { useEffect, useState } from 'react';
import { FiDownload } from 'react-icons/fi';
import { analyticsService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { exportToCsv, formatNumber } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import ErrorState from '../../components/ErrorState';

const ReportsPage = () => {
  const [areas, setAreas] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [areaRes, workerRes] = await Promise.all([
        analyticsService.areas(),
        analyticsService.workers(),
      ]);
      setAreas(areaRes.data || []);
      setWorkers(workerRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const areaColumns = [
    { key: 'area', label: 'Locality', render: (a) => <span className="font-bold text-[#14532D]">{a.area}</span> },
    { key: 'totalRequests', label: 'Requests' },
    { key: 'completedRequests', label: 'Completed' },
    { key: 'pendingRequests', label: 'Pending' },
    { key: 'totalWeightKg', label: 'Collected (kg)', render: (a) => `${formatNumber(a.totalWeightKg, 2)} kg` },
    { key: 'totalBins', label: 'Smart Bins' },
    { key: 'overflowingBins', label: 'Overflowing' },
    { key: 'avgBinFillPercentage', label: 'Avg Fill %', render: (a) => `${a.avgBinFillPercentage}%` },
  ];

  const workerColumns = [
    { key: 'workerId', label: 'Worker ID', render: (w) => <span className="font-bold text-[#14532D]">{w.workerId}</span> },
    { key: 'name', label: 'Name' },
    { key: 'assignedArea', label: 'Zone' },
    { key: 'totalAssignments', label: 'Assigned' },
    { key: 'completedAssignments', label: 'Completed' },
    { key: 'completionRate', label: 'Rate', render: (w) => `${w.completionRate}%` },
    { key: 'totalCollectedKg', label: 'Weight Logged', render: (w) => `${formatNumber(w.totalCollectedKg, 2)} kg` },
  ];

  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">
          Operational Reports & CSV Export
        </h2>
        <p className="text-sm text-gray-500">
          Download area-wise waste summaries and crew productivity reports
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900 font-display">
            Area-Wise Waste & Smart Bin Summary
          </h3>
          <button
            type="button"
            disabled={areas.length === 0}
            onClick={() => exportToCsv('ecotrack-area-report.csv', areas)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#14532D] text-white text-xs font-semibold hover:bg-[#166534] disabled:opacity-40"
          >
            <FiDownload className="h-3.5 w-3.5" /> Export Area CSV
          </button>
        </div>
        <DataTable columns={areaColumns} rows={areas} loading={loading} rowKey="area" />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-gray-900 font-display">
            Worker Productivity Report
          </h3>
          <button
            type="button"
            disabled={workers.length === 0}
            onClick={() => exportToCsv('ecotrack-worker-performance.csv', workers)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#14532D] text-white text-xs font-semibold hover:bg-[#166534] disabled:opacity-40"
          >
            <FiDownload className="h-3.5 w-3.5" /> Export Worker CSV
          </button>
        </div>
        <DataTable columns={workerColumns} rows={workers} loading={loading} />
      </div>
    </div>
  );
};

export default ReportsPage;
