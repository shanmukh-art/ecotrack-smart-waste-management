import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiEye, FiPlay } from 'react-icons/fi';
import { requestService, workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import CompleteCollectionModal from '../../components/CompleteCollectionModal';
import ErrorState from '../../components/ErrorState';

const AssignedTasks = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completingTask, setCompletingTask] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workerService.getMyTasks({
        page,
        limit: 12,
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
    loadTasks();
  }, [loadTasks]);

  const handleStatusUpdate = async (task, nextStatus) => {
    try {
      await requestService.updateStatus(task.requestId._id, { status: nextStatus });
      showToast(`Task ${task.requestId.requestId} updated to ${nextStatus}.`, 'success');
      loadTasks();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const columns = [
    {
      key: 'assignmentId',
      label: 'Assignment',
      render: (t) => (
        <Link to={`/worker/tasks/${t._id}`} className="font-bold text-[#14532D] hover:underline">
          {t.assignmentId}
        </Link>
      ),
    },
    { key: 'request', label: 'Request', render: (t) => t.requestId?.requestId || '—' },
    { key: 'category', label: 'Category', render: (t) => t.requestId?.wasteCategory || '—' },
    { key: 'area', label: 'Area', render: (t) => t.requestId?.area || '—' },
    {
      key: 'priority',
      label: 'Priority',
      render: (t) => <StatusBadge status={t.requestId?.priority} />,
    },
    { key: 'scheduledDate', label: 'Scheduled', render: (t) => formatDate(t.scheduledDate) },
    { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (t) => (
        <div className="flex flex-wrap gap-1.5">
          {t.status === 'Assigned' && (
            <button
              type="button"
              onClick={() => handleStatusUpdate(t, 'Accepted')}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              Accept
            </button>
          )}
          {t.status === 'Accepted' && (
            <button
              type="button"
              onClick={() => handleStatusUpdate(t, 'In Progress')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-700"
            >
              <FiPlay className="h-3 w-3" /> Start
            </button>
          )}
          {['Accepted', 'In Progress'].includes(t.status) && (
            <button
              type="button"
              onClick={() => setCompletingTask(t)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <FiCheckCircle className="h-3 w-3" /> Complete
            </button>
          )}
          <Link
            to={`/worker/tasks/${t._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <FiEye className="h-3 w-3" /> View
          </Link>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">Assigned Tasks</h2>
          <p className="text-sm text-gray-500">Accept pickups, start collection, and log completion</p>
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3.5 py-2 rounded-xl border border-gray-300 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="Assigned">Assigned</option>
          <option value="Accepted">Accepted</option>
          <option value="In Progress">In Progress</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadTasks} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No tasks found"
          emptyDescription="You have no tasks matching this status filter."
        />
      )}

      <CompleteCollectionModal
        isOpen={Boolean(completingTask)}
        onClose={() => setCompletingTask(null)}
        task={completingTask}
        onCompleted={loadTasks}
      />
    </div>
  );
};

export default AssignedTasks;
