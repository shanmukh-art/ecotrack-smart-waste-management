import { useCallback, useEffect, useState } from 'react';
import { FiEdit2, FiPlus, FiSearch } from 'react-icons/fi';
import { workerService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { VIJAYAWADA_AREAS } from '../../utils/constants';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import ErrorState from '../../components/ErrorState';

const WorkerManagement = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [assignedArea, setAssignedArea] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);

  const [modalMode, setModalMode] = useState(null); // 'create' | 'edit'
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    assignedArea: VIJAYAWADA_AREAS[0].name,
    vehicleNumber: '',
    vehicleType: 'Van',
    availability: 'Available',
    dailyCapacityKg: 250,
  });
  const [saving, setSaving] = useState(false);

  const loadWorkers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await workerService.getAll({
        page,
        limit: 15,
        ...(search ? { search } : {}),
        ...(assignedArea ? { assignedArea } : {}),
        ...(availability ? { availability } : {}),
      });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, assignedArea, availability]);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  const openCreate = () => {
    setForm({
      name: '',
      email: '',
      password: '',
      phone: '',
      assignedArea: VIJAYAWADA_AREAS[0].name,
      vehicleNumber: '',
      vehicleType: 'Van',
      availability: 'Available',
      dailyCapacityKg: 250,
    });
    setSelectedWorker(null);
    setModalMode('create');
  };

  const openEdit = (w) => {
    setSelectedWorker(w);
    setForm({
      name: w.userId?.name || '',
      email: w.userId?.email || '',
      password: '',
      phone: w.contactNumber || w.userId?.phone || '',
      assignedArea: w.assignedArea,
      vehicleNumber: w.vehicleNumber || '',
      vehicleType: w.vehicleType || 'Van',
      availability: w.availability || 'Available',
      dailyCapacityKg: w.dailyCapacityKg || 250,
    });
    setModalMode('edit');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'create') {
        await workerService.create(form);
        showToast('New worker account created!', 'success');
      } else if (selectedWorker) {
        await workerService.update(selectedWorker._id, {
          name: form.name,
          phone: form.phone,
          contactNumber: form.phone,
          assignedArea: form.assignedArea,
          vehicleNumber: form.vehicleNumber,
          vehicleType: form.vehicleType,
          availability: form.availability,
          dailyCapacityKg: Number(form.dailyCapacityKg),
        });
        showToast('Worker details updated.', 'success');
      }
      setModalMode(null);
      loadWorkers();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'workerId', label: 'Worker ID', render: (w) => <span className="font-bold text-[#14532D]">{w.workerId}</span> },
    {
      key: 'name',
      label: 'Worker',
      render: (w) => (
        <div>
          <p className="font-semibold text-gray-900">{w.userId?.name || '—'}</p>
          <p className="text-xs text-gray-500">{w.employeeCode} • {w.userId?.email}</p>
        </div>
      ),
    },
    { key: 'assignedArea', label: 'Assigned Area' },
    {
      key: 'vehicle',
      label: 'Vehicle',
      render: (w) => `${w.vehicleType} (${w.vehicleNumber || 'N/A'})`,
    },
    { key: 'dailyCapacityKg', label: 'Capacity', render: (w) => `${w.dailyCapacityKg} kg` },
    { key: 'availability', label: 'Availability', render: (w) => <StatusBadge status={w.availability} /> },
    {
      key: 'perf',
      label: 'Completed / Total',
      render: (w) => `${w.completedAssignments} / ${w.totalAssignments}`,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (w) => (
        <button
          type="button"
          onClick={() => openEdit(w)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
        >
          <FiEdit2 className="h-3.5 w-3.5" /> Edit
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-gray-900 font-display">Worker Management</h2>
          <p className="text-sm text-gray-500">Create field crew accounts and manage area coverage</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534]"
        >
          <FiPlus className="h-4 w-4" /> Add Worker
        </button>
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
            placeholder="Search worker ID, name, vehicle..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={assignedArea}
          onChange={(e) => {
            setAssignedArea(e.target.value);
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
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Availability</option>
          <option value="Available">Available</option>
          <option value="Busy">Busy</option>
          <option value="Off Duty">Off Duty</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadWorkers} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No workers found"
        />
      )}

      <Modal
        isOpen={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode === 'create' ? 'Add New Field Worker' : `Edit ${selectedWorker?.workerId}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
          </div>

          {modalMode === 'create' && (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
                />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Assigned Area *
              </label>
              <select
                value={form.assignedArea}
                onChange={(e) => setForm({ ...form, assignedArea: e.target.value })}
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
                Availability
              </label>
              <select
                value={form.availability}
                onChange={(e) => setForm({ ...form, availability: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
              >
                <option value="Available">Available</option>
                <option value="Busy">Busy</option>
                <option value="Off Duty">Off Duty</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Vehicle Type
              </label>
              <select
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm bg-white"
              >
                <option value="Three-wheeler">Three-wheeler</option>
                <option value="Van">Van</option>
                <option value="Truck">Truck</option>
                <option value="Compact">Compact</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Vehicle Number
              </label>
              <input
                type="text"
                value={form.vehicleNumber}
                onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                placeholder="APXX-1234"
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-gray-600 mb-1">
                Capacity (kg)
              </label>
              <input
                type="number"
                min="1"
                value={form.dailyCapacityKg}
                onChange={(e) => setForm({ ...form, dailyCapacityKg: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalMode(null)}
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Worker'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default WorkerManagement;
