import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { FiMenu, FiX, FiArrowRight } from 'react-icons/fi';
import { FaLeaf } from 'react-icons/fa';
import { useAuth } from '../hooks/useAuth';

const PublicLayout = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isAuthenticated, user } = useAuth();

  const dashboardPath =
    user?.role === 'ADMIN' ? '/admin' : user?.role === 'WORKER' ? '/worker' : '/citizen';

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF9]">
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#14532D] to-[#10B981] text-white flex items-center justify-center shadow-sm">
              <FaLeaf className="h-4 w-4" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-[#14532D] font-display">
                EcoTrack
              </span>
              <span className="hidden sm:block text-[10px] font-medium text-emerald-700 -mt-1">
                Smart Waste Management
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  isActive ? 'text-emerald-700 font-semibold' : 'text-gray-600 hover:text-gray-900'
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14532D] text-white text-sm font-semibold hover:bg-[#166534] transition-colors"
              >
                Go to Dashboard <FiArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 shadow-sm transition-colors"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 rounded-lg text-gray-600 hover:bg-gray-100"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <FiX className="h-6 w-6" /> : <FiMenu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-gray-100 bg-white px-4 py-4 space-y-3">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-gray-700 hover:text-emerald-700"
              >
                {link.label}
              </NavLink>
            ))}
            <div className="pt-2 border-t border-gray-100 flex flex-col gap-2">
              {isAuthenticated ? (
                <Link
                  to={dashboardPath}
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center px-4 py-2 rounded-lg bg-[#14532D] text-white text-sm font-semibold"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="w-full text-center px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold"
                  >
                    Register as Citizen
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#14532D] text-emerald-100 py-10 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FaLeaf className="h-5 w-5 text-emerald-400" />
            <div>
              <p className="font-bold text-white font-display">EcoTrack</p>
              <p className="text-xs text-emerald-200">
                Smarter Waste Collection. Cleaner Cities. Greener Future.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-6 text-xs">
            <Link to="/about" className="hover:text-white">
              About EcoTrack
            </Link>
            <Link to="/contact" className="hover:text-white">
              Contact
            </Link>
            <Link to="/login" className="hover:text-white">
              Portal Login
            </Link>
          </div>
          <div className="text-center sm:text-right">
            <p className="text-xs text-emerald-200/80">
              &copy; {new Date().getFullYear()} EcoTrack Smart Waste Management.
            </p>
            <p className="text-xs font-semibold text-white mt-0.5">
              Author : Gollavilli Shanmukh Vardhan Sai
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PublicLayout;
