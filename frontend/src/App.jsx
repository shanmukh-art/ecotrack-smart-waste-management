import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import AboutPage from './pages/public/AboutPage';
import ContactPage from './pages/public/ContactPage';

// Shared Pages
import NotificationsPage from './pages/shared/NotificationsPage';
import ProfilePage from './pages/shared/ProfilePage';

// Citizen Pages
import CitizenOverview from './pages/citizen/CitizenOverview';
import SubmitRequest from './pages/citizen/SubmitRequest';
import MyRequests from './pages/citizen/MyRequests';
import RequestDetails from './pages/citizen/RequestDetails';
import TrackCollection from './pages/citizen/TrackCollection';
import CollectionHistory from './pages/citizen/CollectionHistory';

// Admin Pages
import AdminOverview from './pages/admin/AdminOverview';
import UserManagement from './pages/admin/UserManagement';
import WorkerManagement from './pages/admin/WorkerManagement';
import AdminRequests from './pages/admin/AdminRequests';
import AdminAssignments from './pages/admin/AdminAssignments';
import SmartBinsPage from './pages/admin/SmartBinsPage';
import AdminCollections from './pages/admin/AdminCollections';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import ReportsPage from './pages/admin/ReportsPage';

// Worker Pages
import WorkerOverview from './pages/worker/WorkerOverview';
import AssignedTasks from './pages/worker/AssignedTasks';
import TaskDetails from './pages/worker/TaskDetails';
import PickupLocations from './pages/worker/PickupLocations';
import CompletedCollections from './pages/worker/CompletedCollections';
import WorkHistory from './pages/worker/WorkHistory';

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
            </Route>

            {/* Citizen Portal */}
            <Route
              path="/citizen"
              element={
                <ProtectedRoute allowedRoles={['CITIZEN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<CitizenOverview />} />
              <Route path="submit" element={<SubmitRequest />} />
              <Route path="requests" element={<MyRequests />} />
              <Route path="requests/:id" element={<RequestDetails />} />
              <Route path="track" element={<TrackCollection />} />
              <Route path="history" element={<CollectionHistory />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Admin Portal */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="workers" element={<WorkerManagement />} />
              <Route path="requests" element={<AdminRequests />} />
              <Route path="assignments" element={<AdminAssignments />} />
              <Route path="bins" element={<SmartBinsPage />} />
              <Route path="collections" element={<AdminCollections />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Worker Portal */}
            <Route
              path="/worker"
              element={
                <ProtectedRoute allowedRoles={['WORKER']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<WorkerOverview />} />
              <Route path="tasks" element={<AssignedTasks />} />
              <Route path="tasks/:id" element={<TaskDetails />} />
              <Route path="locations" element={<PickupLocations />} />
              <Route path="completed" element={<CompletedCollections />} />
              <Route path="history" element={<WorkHistory />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
