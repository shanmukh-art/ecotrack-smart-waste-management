import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCheckCircle, FiXCircle } from 'react-icons/fi';
import { requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { formatDate, formatDateTime, resolveAssetUrl } from '../../utils/formatters';
import StatusBadge from '../../components/StatusBadge';
import SmartBinMap from '../../components/SmartBinMap';
import { PageSkeleton } from '../../components/SkeletonLoader';
import ErrorState from '../../components/ErrorState';

const WORKFLOW_STEPS = ['Pending', 'Assigned', 'Accepted', 'In Progress', 'Completed'];

const RequestDetails = () => {
  const { id } = useParams();
  const { showToast } = useToast();
  const [reqData, setReqData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestService.getById(id);
      setReqData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleCancel = async () => {
    if (!window.confirm(`Cancel request ${reqData.requestId}?`)) return;
    try {
      await requestService.updateStatus(reqData._id, { status: 'Cancelled' });
      showToast('Request cancelled.', 'success');
      loadDetails();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (loading) return <PageSkeleton />;
  if (error) return <ErrorState message={error} onRetry={loadDetails} />;
  if (!reqData) return null;

  const activeStepIdx = WORKFLOW_STEPS.indexOf(reqData.status);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/citizen/requests"
            className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600"
          >
            <FiArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-extrabold text-gray-900 font-display">
                {reqData.requestId}
              </h2>
              <StatusBadge status={reqData.status} />
              <StatusBadge status={reqData.priority} />
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Submitted {formatDateTime(reqData.createdAt)} • {reqData.area}
            </p>
          </div>
        </div>

        {['Pending', 'Assigned'].includes(reqData.status) && (
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100"
          >
            <FiXCircle className="h-4 w-4" /> Cancel Request
          </button>
        )}
      </div>

      {/* Progress Tracker */}
      {!['Cancelled', 'Rejected'].includes(reqData.status) && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-4">
            Collection Progress
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {WORKFLOW_STEPS.map((step, idx) => {
              const reached = activeStepIdx >= idx;
              return (
                <div
                  key={step}
                  className={`rounded-xl p-3 border text-center ${
                    reached
                      ? 'bg-emerald-50 border-emerald-300 text-[#14532D]'
                      : 'bg-gray-50 border-gray-200 text-gray-400'
                  }`}
                >
                  <FiCheckCircle
                    className={`h-5 w-5 mx-auto mb-1 ${
                      reached ? 'text-emerald-600' : 'text-gray-300'
                    }`}
                  />
                  <p className="text-xs font-bold">{step}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h3 className="font-bold text-gray-900">Request Details</h3>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-gray-500">Category</dt>
              <dd className="font-semibold text-gray-900">{reqData.wasteCategory}</dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Scheduled Date</dt>
              <dd className="font-semibold text-gray-900">{formatDate(reqData.scheduledDate)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-gray-500">Pickup Address</dt>
              <dd className="font-medium text-gray-800">{reqData.address}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-gray-500">Description</dt>
              <dd className="text-gray-700">{reqData.description}</dd>
            </div>
            <div className="col-span-2 rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-[#14532D]">
                  GPS Pin ({reqData.locationSource || 'Area Preset'}):
                </span>{' '}
                <span className="font-mono text-gray-800">
                  {Number(reqData.latitude).toFixed(5)}, {Number(reqData.longitude).toFixed(5)}
                </span>
                {reqData.gpsAccuracyMeters ? ` (±${Math.round(reqData.gpsAccuracyMeters)}m)` : ''}
              </div>
              <div className="font-mono text-[11px] text-emerald-800">
                Pinned:{' '}
                {formatDateTime(reqData.gpsPinnedAt || reqData.createdAt)}
              </div>
            </div>
          </dl>

          {reqData.imageUrl && (
            <div>
              <p className="text-xs text-gray-500 mb-1.5">Submitted Photo</p>
              <img
                src={resolveAssetUrl(reqData.imageUrl)}
                alt={reqData.requestId}
                className="rounded-xl border border-gray-200 max-h-52 object-cover"
              />
            </div>
          )}

          {reqData.assignment && (
            <div className="pt-4 border-t border-gray-100">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                Assigned Collection Crew
              </h4>
              <p className="text-sm font-bold text-gray-900">
                {reqData.assignment.workerId?.userId?.name || reqData.assignment.workerId?.workerId}
              </p>
              <p className="text-xs text-gray-500">
                {reqData.assignment.workerId?.vehicleType} •{' '}
                {reqData.assignment.workerId?.vehicleNumber} • Status:{' '}
                {reqData.assignment.status}
              </p>
            </div>
          )}

          {reqData.collection && (
            <div className="pt-4 border-t border-gray-100 bg-emerald-50/70 rounded-xl p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-800 mb-1">
                Verified Collection Record ({reqData.collection.collectionId})
              </h4>
              <p className="text-sm font-bold text-[#14532D]">
                {reqData.collection.collectedWeight} kg collected •{' '}
                {reqData.collection.disposalMethod}
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Collected on {formatDateTime(reqData.collection.collectionDate)}
              </p>
            </div>
          )}
        </div>

        <SmartBinMap
          height="380px"
          center={[reqData.latitude, reqData.longitude]}
          requests={[reqData]}
          zoom={14}
        />
      </div>
    </div>
  );
};

export default RequestDetails;
