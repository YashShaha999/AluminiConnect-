import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { AlumniDashboard } from './pages/AlumniDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { JobsPage } from './pages/JobsPage';
import { DirectoryPage } from './pages/DirectoryPage';
import { MentorshipPage } from './pages/MentorshipPage';
import { EventsPage } from './pages/EventsPage';
import { DonationsPage } from './pages/DonationsPage';
import { MessagesPage } from './pages/MessagesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { SettingsPage } from './pages/SettingsPage';

function Protected({ title, allowedRoles = null, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading AluminiConnect...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Layout title={title}>{children}</Layout>;
}

function DashboardRouter() {
  const { user } = useAuth();
  if (user?.role === 'alumni') return <AlumniDashboard />;
  if (user?.role === 'admin') return <AdminDashboard />;
  return <StudentDashboard />;
}

function DashboardTitleWrapper() {
  const { user } = useAuth();
  const titles = {
    student: 'Student Dashboard',
    alumni: 'Alumni Dashboard',
    admin: 'Admin Dashboard',
  };
  return (
    <Protected title={titles[user?.role] || 'Dashboard'}>
      <DashboardRouter />
    </Protected>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/setup" element={<AuthPage initialMode="setup" />} />
          <Route path="/dashboard" element={<DashboardTitleWrapper />} />
          <Route path="/admin" element={<Protected title="Admin Governance" allowedRoles={['admin']}><AdminDashboard /></Protected>} />
          <Route path="/analytics" element={<Protected title="Predictive Analytics & Reports"><AnalyticsPage /></Protected>} />
          <Route path="/jobs" element={<Protected title="Jobs & Referrals"><JobsPage /></Protected>} />
          <Route path="/directory" element={<Protected title="Alumni Directory"><DirectoryPage /></Protected>} />
          <Route path="/mentorship" element={<Protected title="AI Mentorship" allowedRoles={['student', 'alumni']}><MentorshipPage /></Protected>} />
          <Route path="/events" element={<Protected title="Events & RSVPs"><EventsPage /></Protected>} />
          <Route path="/donations" element={<Protected title="Donations & Scholarships"><DonationsPage /></Protected>} />
          <Route path="/messages" element={<Protected title="Direct Messages"><MessagesPage /></Protected>} />
          <Route path="/profile" element={<Protected title="My Profile"><ProfileSettingsPage /></Protected>} />
          <Route path="/settings" element={<Protected title="Settings"><SettingsPage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
