import { useCallback, useEffect, useState } from 'react';
import { FiSearch, FiUserCheck, FiUserX } from 'react-icons/fi';
import { userService } from '../../services';
import { extractErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { formatDate } from '../../utils/formatters';
import DataTable from '../../components/DataTable';
import StatusBadge from '../../components/StatusBadge';
import ErrorState from '../../components/ErrorState';

const UserManagement = () => {
  const { showToast } = useToast();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState('');
  const [page, setPage] = useState(1);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.getAll({
        page,
        limit: 15,
        ...(search ? { search } : {}),
        ...(role ? { role } : {}),
        ...(isActive !== '' ? { isActive } : {}),
      });
      setRows(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, search, role, isActive]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleStatus = async (user) => {
    try {
      await userService.update(user._id, { isActive: !user.isActive });
      showToast(
        `${user.name} has been ${user.isActive ? 'deactivated' : 'activated'}.`,
        'success'
      );
      loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const columns = [
    { key: 'userId', label: 'User ID', render: (u) => <span className="font-bold text-[#14532D]">{u.userId}</span> },
    {
      key: 'name',
      label: 'Name & Email',
      render: (u) => (
        <div>
          <p className="font-semibold text-gray-900">{u.name}</p>
          <p className="text-xs text-gray-500">{u.email}</p>
        </div>
      ),
    },
    { key: 'role', label: 'Role', render: (u) => <StatusBadge status={u.role} /> },
    { key: 'area', label: 'Area' },
    {
      key: 'isActive',
      label: 'Account Status',
      render: (u) => (
        <span
          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
            u.isActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          {u.isActive ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    { key: 'createdAt', label: 'Joined', render: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      label: 'Actions',
      render: (u) => (
        <button
          type="button"
          onClick={() => toggleStatus(u)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
            u.isActive
              ? 'border-red-200 text-red-600 hover:bg-red-50'
              : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          {u.isActive ? (
            <>
              <FiUserX className="h-3.5 w-3.5" /> Deactivate
            </>
          ) : (
            <>
              <FiUserCheck className="h-3.5 w-3.5" /> Activate
            </>
          )}
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold text-gray-900 font-display">User Management</h2>
        <p className="text-sm text-gray-500">
          Manage citizens, workers, and administrator account status
        </p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200/80 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 h-4 w-4" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, user ID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Roles</option>
          <option value="CITIZEN">CITIZEN</option>
          <option value="WORKER">WORKER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <select
          value={isActive}
          onChange={(e) => {
            setIsActive(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border border-gray-300 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadUsers} />
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          loading={loading}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No users found"
          emptyDescription="Try clearing the search or role filter."
        />
      )}
    </div>
  );
};

export default UserManagement;
