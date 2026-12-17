import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCheckCircle, FiPlay } from 'react-icons/fi';
import { assignmentService, requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { formatDate, formatDateTime, resolveAssetUrl } from '../../utils/formatters';
import StatusBadge from '../../components/StatusBadge';
import SmartBinMap from '../../components/SmartBinMap';
import CompleteCollectionModal from '../../components/CompleteCollectionModal';
import { PageSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';

const TaskDetails = () => {
  const { id } = useParams();
  const { showToast } = useToast();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await assignmentService.getById(id);
      setTask(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusUpdate = async (nextStatus) => {
    try {
      await requestService.updateStatus(task.requestId._id, { status: nextStatus });
      showToast(`Task updated to ${nextStatus}.`, 'success');
      load();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!task) return null;

  const req = task.requestId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/worker/tasks"
            className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600"
          >
            <FiArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-extrabold text-gray-900 font-display">
                {req?.requestId} ({task.assignmentId})
              </h2>
              <StatusBadge status={task.status} />
              <StatusBadge status={req?.priority} />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Assigned {formatDateTime(task.assignedDate)} • Scheduled {formatDate(task.scheduledDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {task.status === 'Assigned' && (
            <button
              type="button"
              onClick={() => handleStatusUpdate('Accepted')}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
            >
              Accept Assignment
            </button>
          )}
          {task.status === 'Accepted' && (
            <button
              type="button"
              onClick={() => handleStatusUpdate('In Progress')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-semibold"
            >
              <FiPlay className="h-4 w-4" /> Start Collection
            </button>
          )}
          {['Accepted', 'In Progress'].includes(task.status) && (
            <button
              type="button"
              onClick={() => setShowCompleteModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              <FiCheckCircle className="h-4 w-4" /> Complete & Log Weight
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-gray-900">Pickup & Citizen Information</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-gray-500">Citizen</dt>
              <dd className="font-semibold text-gray-900">{req?.citizenId?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Contact</dt>
              <dd className="font-semibold text-gray-900">{req?.citizenId?.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Waste Category</dt>
              <dd className="font-semibold text-gray-900">{req?.wasteCategory}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Area</dt>
              <dd className="font-semibold text-gray-900">{req?.area}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-gray-500">Pickup Address</dt>
              <dd className="font-medium text-gray-800">{req?.address}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-gray-500">Description</dt>
              <dd className="text-gray-700">{req?.description}</dd>
            </div>
            {task.remarks && (
              <div className="col-span-2">
                <dt className="text-xs text-gray-500">Dispatcher Remarks</dt>
                <dd className="text-gray-700">{task.remarks}</dd>
              </div>
            )}
          </dl>

          {req?.imageUrl && (
            <div>
              <p className="text-xs text-gray-500 mb-1">Citizen Waste Photo</p>
              <img
                src={resolveAssetUrl(req.imageUrl)}
                alt={req.requestId}
                className="rounded-xl border border-gray-200 max-h-52 object-cover"
              />
            </div>
          )}
        </div>

        {req && (
          <SmartBinMap
            height="380px"
            center={[req.latitude, req.longitude]}
            requests={[req]}
            zoom={14}
          />
        )}
      </div>

      <CompleteCollectionModal
        isOpen={showCompleteModal}
        onClose={() => setShowCompleteModal(false)}
        task={task}
        onCompleted={load}
      />
    </div>
  );
};

export default TaskDetails;
