import { useCallback, useEffect, useState } from 'react';
import { FiPlus, FiRefreshCw, FiSearch, FiTrash2 } from 'react-icons/fi';
import { binService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { BIN_STATUSES, VIJAYAWADA_AREAS, WASTE_CATEGORIES } from '../../utils/constants';
import { formatDateTime } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import SmartBinMap from '../../components/SmartBinMap';
import Modal from '../../components/Modal';
import ErrorState from '../../components/ErrorState';

const SmartBinsPage = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [mapBins, setMapBins] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    area: '',
    status: '',
    needingCollection: false,
  });
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    locationName: '',
    area: VIJAYAWADA_AREAS[0].name,
    latitude: VIJAYAWADA_AREAS[0].lat,
    longitude: VIJAYAWADA_AREAS[0].lng,
    capacity: 250,
    currentFillPercentage: 25,
    wasteCategory: 'General',
  });
  const [saving, setSaving] = useState(false);

  const loadBins = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, allRes] = await Promise.all([
        binService.getAll({
          page,
          limit: 15,
          sortBy: 'currentFillPercentage',
          sortOrder: 'desc',
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.area ? { area: filters.area } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.needingCollection ? { needingCollection: 'true' } : {}),
        }),
        binService.getAll({
          page: 1,
          limit: 150,
          ...(filters.area ? { area: filters.area } : {}),
          ...(filters.status ? { status: filters.status } : {}),
        }),
      ]);
      setRows(listRes.data || []);
      setPagination(listRes.pagination);
      setMapBins(allRes.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    loadBins();
  }, [loadBins]);

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const res = await binService.simulate({ maxDelta: 12 });
      showToast(
        `Simulated update: ${res.data.updatedCount} bins progressed (${res.data.overflowingAlerts.length} overflow alerts).`,
        'info'
      );
      loadBins();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSimulating(false);
    }
  };

  const handleEmptyBin = async (bin) => {
    try {
      await binService.update(bin._id, { emptyBin: true });
      showToast(`${bin.binCode} emptied (0% Normal).`, 'success');
      loadBins();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await binService.create(form);
      showToast(`Registered ${res.data.binCode}.`, 'success');
      setShowCreate(false);
      loadBins();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'binCode', label: 'Bin Code', render: (b) => <span className="font-bold text-[#14532D]">{b.binCode}</span> },
    { key: 'area', label: 'Area' },
    { key: 'wasteCategory', label: 'Type' },
    { key: 'capacity', label: 'Capacity', render: (b) => `${b.capacity} kg` },
    {
      key: 'currentFillPercentage',
      label: 'Fill Level',
      render: (b) => (
        <div className="w-28">
          <div className="flex justify-between text-xs font-semibold mb-1">
            <span>{b.currentFillPercentage}%</span>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                b.currentFillPercentage >= 95
                  ? 'bg-red-500'
                  : b.currentFillPercentage >= 85
                  ? 'bg-orange-500'
                  : b.currentFillPercentage >= 70
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${b.currentFillPercentage}%` }}
            />
          </div>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
    { key: 'lastUpdated', label: 'Updated', render: (b) => formatDateTime(b.lastUpdated) },
    {
      key: 'actions',
      label: 'Actions',
      render: (b) => (
        <button
          type="button"
          onClick={() => handleEmptyBin(b)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
        >
          <FiTrash2 className="h-3.5 w-3.5" /> Empty
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">
            Smart Bin Monitoring & Map
          </h2>
          <p className="text-sm text-gray-500">
            Simulated bin telemetry (0-49% Normal, 50-69% Moderate, 70-84% Almost Full, 85-94% Full, 95-100% Overflowing)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-300 bg-white text-[#14532D] text-sm font-semibold hover:bg-emerald-50"
          >
            <FiRefreshCw className={`h-4 w-4 ${simulating ? 'animate-spin' : ''}`} />
            Simulate Sensor Tick
          </button>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534]"
          >
            <FiPlus className="h-4 w-4" /> Register Bin
          </button>
        </div>
      </div>

      <SmartBinMap bins={mapBins} height="380px" zoom={12} />

      <div className="bg-white rounded-xl border border-gray-200/80 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 h-4 w-4" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => {
              setFilters({ ...filters, search: e.target.value });
              setPage(1);
            }}
            placeholder="Search bin code, location..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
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
          {BIN_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.needingCollection}
            onChange={(e) => {
              setFilters({ ...filters, needingCollection: e.target.checked });
              setPage(1);
            }}
            className="rounded text-emerald-600"
          />
          Needs Collection (&ge; 70%)
        </label>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadBins} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No smart bins found"
        />
      )}

      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Register Smart Waste Bin">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
              Location Name / Address *
            </label>
            <input
              type="text"
              required
              value={form.locationName}
              onChange={(e) => setForm({ ...form, locationName: e.target.value })}
              placeholder="e.g. 42, Labbipet Main Rd, Vijayawada"
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">Area</label>
              <select
                value={form.area}
                onChange={(e) => {
                  const found = VIJAYAWADA_AREAS.find((a) => a.name === e.target.value);
                  setForm({
                    ...form,
                    area: e.target.value,
                    ...(found ? { latitude: found.lat, longitude: found.lng } : {}),
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
              >
                {VIJAYAWADA_AREAS.map((a) => (
                  <option key={a.name} value={a.name}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Category
              </label>
              <select
                value={form.wasteCategory}
                onChange={(e) => setForm({ ...form, wasteCategory: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
              >
                {WASTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Latitude *
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Longitude *
              </label>
              <input
                type="number"
                step="0.000001"
                required
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Capacity (kg) *
              </label>
              <input
                type="number"
                min="10"
                required
                value={form.capacity}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Initial Fill (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.currentFillPercentage}
                onChange={(e) => setForm({ ...form, currentFillPercentage: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] disabled:opacity-60"
            >
              {saving ? 'Registering...' : 'Register Bin'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default SmartBinsPage;
