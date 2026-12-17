import { useCallback, useEffect, useState } from 'react';
import { collectionService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { formatDateTime } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const CompletedCollections = () => {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await collectionService.getAll({ page, limit: 15 });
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
    { key: 'collectionId', label: 'Collection ID', render: (c) => <span className="font-bold text-[#14532D]">{c.collectionId}</span> },
    { key: 'request', label: 'Request', render: (c) => c.requestId?.requestId || '—' },
    { key: 'area', label: 'Area', render: (c) => c.requestId?.area || '—' },
    { key: 'wasteCategory', label: 'Category' },
    { key: 'collectedWeight', label: 'Weight (kg)', render: (c) => `${c.collectedWeight} kg` },
    { key: 'disposalMethod', label: 'Disposal', render: (c) => <StatusBadge status={c.disposalMethod} /> },
    { key: 'collectionDate', label: 'Date', render: (c) => formatDateTime(c.collectionDate) },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">
          Completed Collections
        </h2>
        <p className="text-sm text-gray-500">All verified waste collections logged by you</p>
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
          emptyTitle="No completed collections"
          emptyDescription="Completed pickup logs will appear here."
        />
      )}
    </div>
  );
};

export default CompletedCollections;
