import { useCallback, useEffect, useState } from 'react';
import { FiCheckSquare, FiEye, FiSearch, FiXCircle } from 'react-icons/fi';
import { assignmentService, requestService, workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import {
  REQUEST_PRIORITIES,
  REQUEST_STATUSES,
  VIJAYAWADA_AREAS,
  WASTE_CATEGORIES,
} from '../../utils/constants';
import { formatDate, formatDateTime } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ErrorState from '../../components/ErrorState';

const AdminRequests = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    wasteCategory: '',
    priority: '',
    area: '',
    status: '',
  });
  const [page, setPage] = useState(1);

  const [assignModalReq, setAssignModalReq] = useState(null);
  const [assignForm, setAssignForm] = useState({
    workerId: '',
    scheduledDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });
  const [assigning, setAssigning] = useState(false);

  const [detailReq, setDetailReq] = useState(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 15 };
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      const res = await requestService.getAll(params);
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    workerService
      .getAll({ page: 1, limit: 100 })
      .then((res) => setWorkers(res.data || []))
      .catch(() => {});
  }, []);

  const openAssignModal = (req) => {
    const areaMatch = workers.find(
      (w) => w.assignedArea === req.area && w.userId?.isActive !== false
    );
    const fallback = workers.find((w) => w.userId?.isActive !== false);
    setAssignForm({
      workerId: areaMatch?._id || fallback?._id || '',
      scheduledDate: new Date().toISOString().slice(0, 10),
      remarks: 'Scheduled area pickup',
    });
    setAssignModalReq(req);
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignModalReq || !assignForm.workerId) return;
    setAssigning(true);
    try {
      await assignmentService.create({
        requestId: assignModalReq._id,
        workerId: assignForm.workerId,
        scheduledDate: assignForm.scheduledDate,
        remarks: assignForm.remarks,
      });
      showToast(`Worker assigned to ${assignModalReq.requestId}.`, 'success');
      setAssignModalReq(null);
      loadRequests();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setAssigning(false);
    }
  };

  const handleReject = async (req) => {
    const reason = window.prompt(`Enter rejection reason for ${req.requestId}:`);
    if (reason === null) return;
    try {
      await requestService.updateStatus(req._id, {
        status: 'Rejected',
        rejectionReason: reason || 'Unable to service request',
      });
      showToast(`Request ${req.requestId} rejected.`, 'info');
      loadRequests();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const openDetails = async (req) => {
    try {
      const res = await requestService.getById(req._id);
      setDetailReq(res.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'requestId', label: 'Request ID', render: (r) => <span className="font-bold text-[#14532D]">{r.requestId}</span> },
    { key: 'citizen', label: 'Citizen', render: (r) => r.citizenId?.name || '—' },
    { key: 'wasteCategory', label: 'Category' },
    { key: 'area', label: 'Area' },
    { key: 'priority', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatDate(r.createdAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => openDetails(r)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <FiEye className="h-3.5 w-3.5" /> View
          </button>
          {['Pending', 'Assigned'].includes(r.status) && (
            <button
              type="button"
              onClick={() => openAssignModal(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14532D] text-white text-xs font-semibold hover:bg-[#166534]"
            >
              <FiCheckSquare className="h-3.5 w-3.5" /> Assign
            </button>
          )}
          {r.status === 'Pending' && (
            <button
              type="button"
              onClick={() => handleReject(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <FiXCircle className="h-3.5 w-3.5" /> Reject
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">Waste Requests</h2>
        <p className="text-sm text-gray-500">
          Review citizen waste reports, filter by priority/area, and assign field workers
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200/80 p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 h-4 w-4" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => {
              setFilters({ ...filters, search: e.target.value });
              setPage(1);
            }}
            placeholder="Search REQ ID, address..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={filters.wasteCategory}
          onChange={(e) => {
            setFilters({ ...filters, wasteCategory: e.target.value });
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Categories</option>
          {WASTE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={filters.priority}
          onChange={(e) => {
            setFilters({ ...filters, priority: e.target.value });
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Priorities</option>
          {REQUEST_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <select
          value={filters.area}
          onChange={(e) => {
            setFilters({ ...filters, area: e.target.value });
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Areas</option>
          {VIJAYAWADA_AREAS.map((a) => (
            <option key={a.name} value={a.name}>
              {a.name}
            </option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => {
            setFilters({ ...filters, status: e.target.value });
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadRequests} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No waste requests found"
        />
      )}

      {/* Assign Worker Modal */}
      <Modal
        isOpen={Boolean(assignModalReq)}
        onClose={() => setAssignModalReq(null)}
        title={`Assign Worker — ${assignModalReq?.requestId || ''}`}
      >
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900">
            <p className="font-bold">
              {assignModalReq?.wasteCategory} ({assignModalReq?.priority}) • {assignModalReq?.area}
            </p>
            <p className="mt-0.5">{assignModalReq?.address}</p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
              Select Worker *
            </label>
            <select
              required
              value={assignForm.workerId}
              onChange={(e) => setAssignForm({ ...assignForm, workerId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm bg-white"
            >
              <option value="">Choose worker...</option>
              {workers
                .filter((w) => w.userId?.isActive !== false)
                .map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.userId?.name} ({w.workerId}) — {w.assignedArea} [{w.availability}]
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
              Scheduled Pickup Date *
            </label>
            <input
              type="date"
              required
              value={assignForm.scheduledDate}
              onChange={(e) => setAssignForm({ ...assignForm, scheduledDate: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
              Remarks
            </label>
            <input
              type="text"
              value={assignForm.remarks}
              onChange={(e) => setAssignForm({ ...assignForm, remarks: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssignModalReq(null)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning}
              className="px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] disabled:opacity-60"
            >
              {assigning ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Request Details Modal */}
      <Modal
        isOpen={Boolean(detailReq)}
        onClose={() => setDetailReq(null)}
        title={`Request Details — ${detailReq?.requestId || ''}`}
      >
        {detailReq && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <StatusBadge status={detailReq.status} />
              <StatusBadge status={detailReq.priority} />
              <span className="text-xs text-gray-500">{formatDateTime(detailReq.createdAt)}</span>
            </div>
            <p><strong>Citizen:</strong> {detailReq.citizenId?.name} ({detailReq.citizenId?.phone})</p>
            <p><strong>Category:</strong> {detailReq.wasteCategory}</p>
            <p><strong>Address:</strong> {detailReq.address}</p>
            <p><strong>Coordinates:</strong> {detailReq.latitude}, {detailReq.longitude}</p>
            <p><strong>Description:</strong> {detailReq.description}</p>
            {detailReq.assignment && (
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs">
                <strong>Assignment:</strong> {detailReq.assignment.assignmentId} —{' '}
                {detailReq.assignment.workerId?.userId?.name} ({detailReq.assignment.status})
              </div>
            )}
            {detailReq.collection && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                <strong>Collection:</strong> {detailReq.collection.collectionId} —{' '}
                {detailReq.collection.collectedWeight} kg ({detailReq.collection.disposalMethod})
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminRequests;
