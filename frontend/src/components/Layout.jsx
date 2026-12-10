import {
  BarChart3,
  Briefcase,
  CalendarDays,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/client';
import { NotificationBell } from './NotificationBell';
import { ChatbotWidget } from './ChatbotWidget';

function getNavItems(role) {
  if (role === 'admin') {
    return [
      { to: '/dashboard', label: 'Admin Overview', icon: LayoutDashboard },
      { to: '/analytics', label: 'Predictive Analytics', icon: BarChart3 },
      { to: '/directory', label: 'Alumni & Users', icon: Users },
      { to: '/jobs', label: 'Job Moderation', icon: Briefcase },
      { to: '/events', label: 'Manage Events', icon: CalendarDays },
      { to: '/donations', label: 'Campaigns & Funds', icon: HeartHandshake },
      { to: '/messages', label: 'Messages', icon: MessageSquare },
      { to: '/settings', label: 'Settings', icon: Settings },
    ];
  }

  if (role === 'alumni') {
    return [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/jobs', label: 'Jobs & Referrals', icon: Briefcase },
      { to: '/mentorship', label: 'Mentorship Requests', icon: Sparkles },
      { to: '/directory', label: 'Alumni & Students', icon: Users },
      { to: '/events', label: 'Events & Workshops', icon: CalendarDays },
      { to: '/donations', label: 'Give Back', icon: HeartHandshake },
      { to: '/messages', label: 'Messages', icon: MessageSquare },
      { to: '/settings', label: 'Settings', icon: Settings },
    ];
  }

  return [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/jobs', label: 'Find Jobs', icon: Briefcase },
    { to: '/directory', label: 'Find Alumni', icon: Users },
    { to: '/mentorship', label: 'AI Mentorship', icon: Sparkles },
    { to: '/events', label: 'Events & RSVPs', icon: CalendarDays },
    { to: '/donations', label: 'Scholarships & Giving', icon: HeartHandshake },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];
}

const PORTAL_BADGE = {
  student: 'Student Portal',
  alumni: 'Alumni Portal',
  admin: 'Admin Portal',
};

export function Layout({ title, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    apiFetch('/ai/health')
      .then((d) => setAiStatus(d))
      .catch(() => setAiStatus({ connected: false }));
  }, []);

  const navItems = getNavItems(user?.role);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200">
      <div className="p-5 border-b border-white/10">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-white text-navy-900 font-extrabold text-sm flex items-center justify-center shadow">
            AC
          </div>
          <div>
            <div className="text-white font-bold text-sm leading-tight">AluminiConnect</div>
            <span className="inline-block mt-0.5 text-[10px] font-medium px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/20">
              {PORTAL_BADGE[user?.role] || 'Portal'}
            </span>
          </div>
        </Link>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition ${
                active
                  ? 'bg-sky-500/15 text-white border border-sky-400/30 shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-sky-400' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center gap-2">
          <ShieldCheck className={`w-4 h-4 ${aiStatus?.connected ? 'text-emerald-400' : 'text-amber-300'}`} />
          <div className="text-[11px]">
            <div className="text-slate-200 font-medium">
              {aiStatus?.connected ? 'Python ML Engine' : 'AI Engine Ready'}
            </div>
            <div className="text-slate-400 text-[10px]">
              {aiStatus?.connected ? 'FastAPI + NumPy Active' : 'Smart Fallback Mode'}
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-medium text-rose-300 hover:text-white hover:bg-rose-500/15 transition"
        >
          <LogOut className="w-4 h-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div className="flex-1 bg-slate-950/60" onClick={() => setMobileOpen(false)}>
            <button
              onClick={() => setMobileOpen(false)}
              className="m-4 p-2 rounded-lg bg-white text-slate-900"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link
              to="/profile"
              title="Open My Profile"
              className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition"
            >
              <div className="w-8 h-8 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center">
                {user?.avatarInitials || 'AC'}
              </div>
              <div className="hidden sm:block text-left">
                <div className="text-xs font-semibold text-slate-900 leading-tight">{user?.name}</div>
                <div className="text-[11px] text-slate-500 capitalize">{user?.role}</div>
              </div>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      <ChatbotWidget />
    </div>
  );
}
