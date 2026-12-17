import { useCallback, useEffect, useState } from 'react';
import { FiDownload, FiSearch } from 'react-icons/fi';
import { collectionService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { DISPOSAL_METHODS, WASTE_CATEGORIES } from '../../utils/constants';
import { exportToCsv, formatDateTime } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const AdminCollections = () => {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    wasteCategory: '',
    disposalMethod: '',
  });
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await collectionService.getAll({
        page,
        limit: 15,
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.wasteCategory ? { wasteCategory: filters.wasteCategory } : {}),
        ...(filters.disposalMethod ? { disposalMethod: filters.disposalMethod } : {}),
      });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = () => {
    exportToCsv(
      'ecotrack-collections.csv',
      rows.map((c) => ({
        collectionId: c.collectionId,
        requestId: c.requestId?.requestId || '',
        area: c.requestId?.area || '',
        worker: c.workerId?.userId?.name || c.workerId?.workerId || '',
        wasteCategory: c.wasteCategory,
        collectedWeightKg: c.collectedWeight,
        disposalMethod: c.disposalMethod,
        binCode: c.binId?.binCode || '',
        collectionDate: c.collectionDate,
      }))
    );
  };

  const columns = [
    { key: 'collectionId', label: 'Collection ID', render: (c) => <span className="font-bold text-[#14532D]">{c.collectionId}</span> },
    { key: 'request', label: 'Request', render: (c) => c.requestId?.requestId || '—' },
    { key: 'area', label: 'Area', render: (c) => c.requestId?.area || '—' },
    { key: 'worker', label: 'Worker', render: (c) => c.workerId?.userId?.name || c.workerId?.workerId || '—' },
    { key: 'wasteCategory', label: 'Category' },
    { key: 'collectedWeight', label: 'Weight', render: (c) => `${c.collectedWeight} kg` },
    { key: 'disposalMethod', label: 'Disposal', render: (c) => <StatusBadge status={c.disposalMethod} /> },
    { key: 'collectionDate', label: 'Collected On', render: (c) => formatDateTime(c.collectionDate) },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">Collection Records</h2>
          <p className="text-sm text-gray-500">Verified waste pickups, weights, and disposal methods</p>
        </div>
        <button
          type="button"
          disabled={rows.length === 0}
          onClick={handleExport}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-300 bg-white text-[#14532D] text-sm font-semibold hover:bg-emerald-50 disabled:opacity-40"
        >
          <FiDownload className="h-4 w-4" /> Export Page CSV
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200/80 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 h-4 w-4" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => {
              setFilters({ ...filters, search: e.target.value });
              setPage(1);
            }}
            placeholder="Search COL ID, remarks..."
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
          value={filters.disposalMethod}
          onChange={(e) => {
            setFilters({ ...filters, disposalMethod: e.target.value });
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Disposal Methods</option>
          {DISPOSAL_METHODS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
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
          emptyTitle="No collection records found"
        />
      )}
    </div>
  );
};

export default AdminCollections;
