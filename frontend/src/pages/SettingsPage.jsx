import {
  Bell,
  CheckCircle2,
  Download,
  Eye,
  KeyRound,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, setToken } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusPill } from '../components/StatusPill';

function ToggleRow({ label, description, checked, onChange }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3 border-b border-slate-100 last:border-0 cursor-pointer">
      <div>
        <div className="text-sm font-semibold text-slate-800">{label}</div>
        <div className="text-xs text-slate-500 mt-0.5">{description}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 rounded border-slate-300 text-navy-900 focus:ring-sky-500"
      />
    </label>
  );
}

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const defaultPrefs = {
    emailNotifications: true,
    jobAlerts: true,
    mentorshipAlerts: true,
    eventReminders: true,
    messageAlerts: true,
    profileVisibility: 'all_verified',
    showEmailInDirectory: false,
    enableAiMatching: true,
    compactDashboard: false,
    ...(user?.preferences || {}),
  };

  const [prefs, setPrefs] = useState(defaultPrefs);
  const [isAvailableForMentorship, setIsAvailableForMentorship] = useState(
    Boolean(user?.isAvailableForMentorship)
  );

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [emailForm, setEmailForm] = useState({
    newEmail: '',
    otpCode: '',
    currentPassword: '',
  });
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailDevOtp, setEmailDevOtp] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  async function savePreferences(e) {
    e.preventDefault();
    setError('');
    setToast('');
    setSavingPrefs(true);
    try {
      const res = await apiFetch('/users/me', {
        method: 'PATCH',
        body: {
          preferences: prefs,
          isAvailableForMentorship,
        },
      });
      setUser(res.user);
      setToast('Preferences saved to your account.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setError('');
    setToast('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiFetch('/auth/change-password', {
        method: 'POST',
        body: {
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        },
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setToast(res.message || 'Password updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingPw(false);
    }
  }

  async function handleSendEmailOtp() {
    setError('');
    setToast('');
    try {
      const res = await apiFetch('/auth/change-email/send-otp', {
        method: 'POST',
        body: { newEmail: emailForm.newEmail },
      });
      setEmailOtpSent(true);
      setEmailDevOtp(res.devOtpPreview || '');
      if (res.devOtpPreview) {
        setEmailForm((prev) => ({ ...prev, otpCode: res.devOtpPreview }));
      }
      setToast(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleChangeEmail(e) {
    e.preventDefault();
    setError('');
    setToast('');
    setSavingEmail(true);
    try {
      const res = await apiFetch('/auth/change-email', {
        method: 'POST',
        body: emailForm,
      });
      if (res.token) setToken(res.token);
      if (res.user) setUser(res.user);
      setEmailForm({ newEmail: '', otpCode: '', currentPassword: '' });
      setEmailOtpSent(false);
      setEmailDevOtp('');
      setToast(res.message || 'Email updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEmail(false);
    }
  }

  function exportProfileJson() {
    const blob = new Blob([JSON.stringify(user, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aluminiconnect-profile-${user?.role || 'user'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-navy-900 text-white font-extrabold flex items-center justify-center">
            {user?.avatarInitials || 'AC'}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Account &amp; Platform Settings</h2>
            <p className="text-xs text-slate-500">
              Manage alerts, directory privacy, AI matching, and security for {user?.email || (user?.rollNumber ? `Roll No. ${user.rollNumber}` : 'your account')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <StatusPill status={user?.verificationStatus || 'verified'} />
          <Link
            to="/profile"
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 text-slate-700"
          >
            <UserCog className="w-3.5 h-3.5" />
            Edit My Profile
          </Link>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={savePreferences} className="space-y-6">
        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="w-4 h-4 text-sky-600" />
            <h3 className="font-bold text-slate-900">Notification Preferences</h3>
          </div>
          <div>
            <ToggleRow
              label="Institute Email Digest"
              description="Receive periodic summaries of new alumni referrals, workshops, and announcements."
              checked={prefs.emailNotifications}
              onChange={(v) => setPrefs({ ...prefs, emailNotifications: v })}
            />
            <ToggleRow
              label="Smart Job & Referral Alerts"
              description="Notify me when alumni post opportunities matching my skill profile."
              checked={prefs.jobAlerts}
              onChange={(v) => setPrefs({ ...prefs, jobAlerts: v })}
            />
            <ToggleRow
              label="Mentorship Activity Updates"
              description="Alerts for mentorship request acceptances, session notes, and schedule changes."
              checked={prefs.mentorshipAlerts}
              onChange={(v) => setPrefs({ ...prefs, mentorshipAlerts: v })}
            />
            <ToggleRow
              label="Event & Workshop Reminders"
              description="Get reminders before upcoming webinars, reunions, and career fairs you RSVP'd to."
              checked={prefs.eventReminders}
              onChange={(v) => setPrefs({ ...prefs, eventReminders: v })}
            />
            <ToggleRow
              label="Direct Message Notifications"
              description="Show unread alerts when alumni or students send you a direct message."
              checked={prefs.messageAlerts}
              onChange={(v) => setPrefs({ ...prefs, messageAlerts: v })}
            />
          </div>
        </div>

        {/* Privacy & AI Matching */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Privacy, Directory &amp; AI Personalization</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Directory Profile Visibility
            </label>
            <select
              value={prefs.profileVisibility}
              onChange={(e) => setPrefs({ ...prefs, profileVisibility: e.target.value })}
              className="w-full sm:w-80 px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="all_verified">All Verified AluminiConnect Members</option>
              <option value="alumni_and_admin">Verified Alumni &amp; Institute Admin Only</option>
              <option value="connections_only">Active Mentorship &amp; Job Connections Only</option>
            </select>
          </div>

          <div>
            <ToggleRow
              label="Show Email Address in Network Directory"
              description="Allow verified members to view your institutional/professional email on your directory card."
              checked={prefs.showEmailInDirectory}
              onChange={(v) => setPrefs({ ...prefs, showEmailInDirectory: v })}
            />
            <ToggleRow
              label="Enable AI Mentorship & Job Fit Scoring"
              description="Allow the Python ML engine to compute TF-IDF similarity scores for personalized matches."
              checked={prefs.enableAiMatching}
              onChange={(v) => setPrefs({ ...prefs, enableAiMatching: v })}
            />
            {user?.role === 'alumni' && (
              <ToggleRow
                label="Available for Student Mentorship"
                description="Appear in student AI mentor recommendations and accept new mentorship requests."
                checked={isAvailableForMentorship}
                onChange={setIsAvailableForMentorship}
              />
            )}
            <ToggleRow
              label="Compact Dashboard Cards"
              description="Use denser layout spacing across dashboards and directory views."
              checked={prefs.compactDashboard}
              onChange={(v) => setPrefs({ ...prefs, compactDashboard: v })}
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-5 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {savingPrefs ? 'Saving Preferences...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </form>

      {/* Change Email (Synced with College Records) */}
      <form onSubmit={handleChangeEmail} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-sky-600" />
            <h3 className="font-bold text-slate-900">Login Email &amp; College Record Sync</h3>
          </div>
          <span className="text-[11px] text-slate-500">
            Current: <strong>{user?.email || 'No email linked yet'}</strong>
            {user?.rollNumber ? ` • Roll: ${user.rollNumber}` : ''}
          </span>
        </div>

        <p className="text-xs text-slate-500">
          Update your email anytime using a 6-digit OTP — no ID card re-upload required. Your college record will stay synced with your latest email.
        </p>

        <div className="grid sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Email Address</label>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={emailForm.newEmail}
                onChange={(e) => {
                  setEmailForm({ ...emailForm, newEmail: e.target.value, otpCode: '' });
                  setEmailOtpSent(false);
                  setEmailDevOtp('');
                }}
                placeholder="newemail@gmail.com"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={handleSendEmailOtp}
                disabled={!emailForm.newEmail.trim()}
                className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shrink-0 disabled:opacity-40"
              >
                Send OTP
              </button>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">6-Digit OTP</label>
            <input
              required
              value={emailForm.otpCode}
              onChange={(e) => setEmailForm({ ...emailForm, otpCode: e.target.value })}
              placeholder="Enter OTP"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={emailForm.currentPassword}
              onChange={(e) => setEmailForm({ ...emailForm, currentPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {emailOtpSent && emailDevOtp && (
          <div className="px-3 py-2 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-800 inline-flex items-center gap-2">
            <span>Preview OTP:</span>
            <code className="font-bold px-2 py-0.5 rounded bg-white border border-sky-200">{emailDevOtp}</code>
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={savingEmail || !emailOtpSent}
            className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold disabled:opacity-40"
          >
            {savingEmail ? 'Updating Email...' : 'Verify & Update Email'}
          </button>
        </div>
      </form>

      {/* Security & Password */}
      <form onSubmit={handleChangePassword} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-slate-900">Security &amp; Password</h3>
          </div>
          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            OTP Verified Account
          </span>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              placeholder="Min 6 characters"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
              placeholder="Repeat password"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
        >
          {savingPw ? 'Updating Password...' : 'Update Password'}
        </button>
      </form>

      {/* Account Data & Session */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Data Export &amp; Session
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Download your profile &amp; preferences snapshot or sign out of this browser session.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportProfileJson}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export My Data
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
