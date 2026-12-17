import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  FiBarChart2,
  FiBell,
  FiCheckSquare,
  FiClipboard,
  FiClock,
  FiFileText,
  FiHome,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiPlusCircle,
  FiTrash2,
  FiTruck,
  FiUser,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { FaLeaf } from 'react-icons/fa';
import { useAuth } from '../hooks/useAuth';
import { notificationService } from '../services';
import LiveStatusClock from '../components/LiveStatusClock';

const NAV_CONFIG = {
  CITIZEN: [
    { to: '/citizen', label: 'Overview', icon: FiHome, end: true },
    { to: '/citizen/submit', label: 'Submit Request', icon: FiPlusCircle },
    { to: '/citizen/requests', label: 'My Requests', icon: FiClipboard },
    { to: '/citizen/track', label: 'Track Collection', icon: FiMapPin },
    { to: '/citizen/history', label: 'Collection History', icon: FiClock },
    { to: '/citizen/notifications', label: 'Notifications', icon: FiBell },
    { to: '/citizen/profile', label: 'Profile', icon: FiUser },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: FiHome, end: true },
    { to: '/admin/requests', label: 'Waste Requests', icon: FiClipboard },
    { to: '/admin/assignments', label: 'Assignments', icon: FiCheckSquare },
    { to: '/admin/bins', label: 'Smart Bins & Map', icon: FiTrash2 },
    { to: '/admin/collections', label: 'Collection Records', icon: FiTruck },
    { to: '/admin/workers', label: 'Workers', icon: FiUsers },
    { to: '/admin/users', label: 'Users', icon: FiUser },
    { to: '/admin/analytics', label: 'Analytics', icon: FiBarChart2 },
    { to: '/admin/reports', label: 'Reports & Export', icon: FiFileText },
    { to: '/admin/notifications', label: 'Notifications', icon: FiBell },
    { to: '/admin/profile', label: 'Admin Profile', icon: FiUser },
  ],
  WORKER: [
    { to: '/worker', label: 'Overview', icon: FiHome, end: true },
    { to: '/worker/tasks', label: 'Assigned Tasks', icon: FiClipboard },
    { to: '/worker/locations', label: 'Pickup Locations', icon: FiMapPin },
    { to: '/worker/completed', label: 'Completed Collections', icon: FiCheckSquare },
    { to: '/worker/history', label: 'Work History', icon: FiClock },
    { to: '/worker/notifications', label: 'Notifications', icon: FiBell },
    { to: '/worker/profile', label: 'Profile', icon: FiUser },
  ],
};

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const navItems = NAV_CONFIG[user?.role] || [];
  const notifPath =
    user?.role === 'ADMIN'
      ? '/admin/notifications'
      : user?.role === 'WORKER'
      ? '/worker/notifications'
      : '/citizen/notifications';

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      try {
        const res = await notificationService.getAll({ page: 1, limit: 1 });
        if (active) setUnreadCount(res.unreadCount || 0);
      } catch {
        // Ignore transient badge fetch errors
      }
    };
    loadUnread();
    const timer = setInterval(loadUnread, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNav = (onItemClick) => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onItemClick}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#14532D] text-white shadow-sm'
                  : 'text-gray-600 hover:bg-emerald-50 hover:text-[#14532D]'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </span>
            {item.label === 'Notifications' && unreadCount > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-500 text-white">
                {unreadCount}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAF9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-white border-r border-gray-200/80 sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-gray-100">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#14532D] to-[#10B981] text-white flex items-center justify-center shadow-sm">
              <FaLeaf className="h-4 w-4" />
            </div>
            <div>
              <span className="text-lg font-extrabold text-[#14532D] font-display block leading-none">
                EcoTrack
              </span>
              <span className="text-[11px] font-medium text-emerald-700">
                {user?.role} Portal
              </span>
            </div>
          </Link>
        </div>

        {renderNav()}

        <div className="p-3 border-t border-gray-100">
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3 mb-2">
            <p className="text-xs font-semibold text-[#14532D] truncate">{user?.name}</p>
            <p className="text-[11px] text-emerald-800/80 truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <FiLogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-gray-100">
              <span className="text-lg font-extrabold text-[#14532D] font-display">EcoTrack</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
            <div className="p-3 border-t border-gray-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <FiLogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-gray-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              aria-label="Open menu"
            >
              <FiMenu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-gray-900 font-display">
                Smart Waste Operations
              </h1>
              <p className="hidden sm:block text-xs text-gray-500">
                Smarter Waste Collection. Cleaner Cities. Greener Future.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LiveStatusClock />
            <Link
              to={notifPath}
              className="relative p-2 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-[#14532D] hover:bg-emerald-50 transition-colors"
              aria-label="Notifications"
            >
              <FiBell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>
            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-gray-200">
              <div className="h-9 w-9 rounded-full bg-[#14532D] text-white font-bold text-xs flex items-center justify-center">
                {user?.name?.slice(0, 2).toUpperCase() || 'ET'}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-gray-900">{user?.name}</p>
                <p className="text-[11px] text-emerald-700 font-medium">{user?.area || user?.role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="border-t border-gray-200/80 bg-white/80 px-4 sm:px-6 py-3 text-center text-xs text-gray-500">
          <span>&copy; {new Date().getFullYear()} EcoTrack Smart Waste Management</span>
          <span className="mx-2 text-gray-300">|</span>
          <span className="font-semibold text-[#14532D]">
            Author : Gollavilli Shanmukh Vardhan Sai
          </span>
        </footer>
      </div>
    </div>
  );
};

export default DashboardLayout;
