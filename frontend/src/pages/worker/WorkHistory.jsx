import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const WorkHistory = () => {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workerService.getMyTasks({ page, limit: 15, sortBy: 'assignedDate', sortOrder: 'desc' });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    {
      key: 'assignmentId',
      label: 'Assignment ID',
      render: (t) => (
        <Link to={`/worker/tasks/${t._id}`} className="font-bold text-[#14532D] hover:underline">
          {t.assignmentId}
        </Link>
      ),
    },
    { key: 'request', label: 'Request', render: (t) => t.requestId?.requestId || '—' },
    { key: 'area', label: 'Area', render: (t) => t.requestId?.area || '—' },
    { key: 'assignedDate', label: 'Assigned', render: (t) => formatDate(t.assignedDate) },
    { key: 'scheduledDate', label: 'Scheduled', render: (t) => formatDate(t.scheduledDate) },
    { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    { key: 'remarks', label: 'Remarks', render: (t) => t.remarks || '—' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">Work History</h2>
        <p className="text-sm text-gray-500">Chronological log of all your dispatch assignments</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No assignment history"
          emptyDescription="Dispatch records assigned to you will appear here."
        />
      )}
    </div>
  );
};

export default WorkHistory;
