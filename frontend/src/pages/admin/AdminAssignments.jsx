import { useCallback, useEffect, useState } from 'react';
import { assignmentService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const AdminAssignments = () => {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await assignmentService.getAll({
        page,
        limit: 15,
        ...(status ? { status } : {}),
      });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    { key: 'assignmentId', label: 'Assignment ID', render: (a) => <span className="font-bold text-[#14532D]">{a.assignmentId}</span> },
    { key: 'request', label: 'Request', render: (a) => a.requestId?.requestId || '—' },
    { key: 'area', label: 'Area', render: (a) => a.requestId?.area || '—' },
    {
      key: 'worker',
      label: 'Worker',
      render: (a) => a.workerId?.userId?.name || a.workerId?.workerId || '—',
    },
    { key: 'assignedDate', label: 'Assigned', render: (a) => formatDate(a.assignedDate) },
    { key: 'scheduledDate', label: 'Scheduled', render: (a) => formatDate(a.scheduledDate) },
    { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
    { key: 'remarks', label: 'Remarks', render: (a) => a.remarks || '—' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">Worker Assignments</h2>
          <p className="text-sm text-gray-500">Monitor active and historical dispatch assignments</p>
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Assigned">Assigned</option>
          <option value="Accepted">Accepted</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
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
          emptyTitle="No assignments found"
        />
      )}
    </div>
  );
};

export default AdminAssignments;
