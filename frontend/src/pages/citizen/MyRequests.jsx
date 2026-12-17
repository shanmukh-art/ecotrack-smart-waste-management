import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiEye, FiPlusCircle, FiSearch, FiXCircle } from 'react-icons/fi';
import { requestService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { REQUEST_STATUSES, WASTE_CATEGORIES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const MyRequests = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [wasteCategory, setWasteCategory] = useState('');
  const [page, setPage] = useState(1);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestService.getAll({
        page,
        limit: 12,
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
        ...(wasteCategory ? { wasteCategory } : {}),
      });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, status, wasteCategory]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleCancel = async (req) => {
    if (!window.confirm(`Cancel request ${req.requestId}?`)) return;
    try {
      await requestService.updateStatus(req._id, { status: 'Cancelled' });
      showToast(`Request ${req.requestId} cancelled.`, 'success');
      loadRequests();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const columns = [
    {
      key: 'requestId',
      label: 'Request ID',
      render: (r) => (
        <Link to={`/citizen/requests/${r._id}`} className="font-bold text-[#14532D] hover:underline">
          {r.requestId}
        </Link>
      ),
    },
    { key: 'wasteCategory', label: 'Category' },
    { key: 'area', label: 'Area' },
    { key: 'priority', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'createdAt', label: 'Submitted', render: (r) => formatDate(r.createdAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/citizen/requests/${r._id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50"
          >
            <FiEye className="h-3.5 w-3.5" /> Details
          </Link>
          {['Pending', 'Assigned'].includes(r.status) && (
            <button
              type="button"
              onClick={() => handleCancel(r)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              <FiXCircle className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">My Waste Requests</h2>
          <p className="text-sm text-gray-500">Search, inspect, and manage your submitted pickups</p>
        </div>
        <Link
          to="/citizen/submit"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
        >
          <FiPlusCircle className="h-4 w-4" /> New Request
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200/80 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 h-4 w-4" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by ID, address, description..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={wasteCategory}
          onChange={(e) => {
            setWasteCategory(e.target.value);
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
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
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
          emptyDescription="You haven't submitted any matching waste pickup requests."
        />
      )}
    </div>
  );
};

export default MyRequests;
