import {
  Briefcase,
  CheckCircle2,
  GraduationCap,
  KeyRound,
  Mail,
  ShieldCheck,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, setToken } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function AuthPage({ initialMode = null }) {
  const [searchParams] = useSearchParams();
  const requestedMode = initialMode || searchParams.get('mode');
  const [mode, setMode] = useState(
    requestedMode === 'register' ? 'register' : requestedMode === 'setup' ? 'setup' : 'login'
  );
  const [needsSetup, setNeedsSetup] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [email, setEmail] = useState('alex.johnson@student.alumini.edu');
  const [password, setPassword] = useState('123456');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // One-time initial Admin setup state (locked once 1 Admin exists)
  const [setupName, setSetupName] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupDept, setSetupDept] = useState('Alumni Relations & Placement Cell');
  const [setupTitle, setSetupTitle] = useState('Dean of Alumni Relations');
  const [setupPassword, setSetupPassword] = useState('');

  // Registration state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regRole, setRegRole] = useState('student');
  const [regPassword, setRegPassword] = useState('');
  const [regDept, setRegDept] = useState('Computer Science & Engineering');
  const [regBatch, setRegBatch] = useState('2026');
  const [regRollNumber, setRegRollNumber] = useState('');
  const [idProofImage, setIdProofImage] = useState('');
  const [idProofName, setIdProofName] = useState('');
  const [regCompany, setRegCompany] = useState('');
  const [regTitle, setRegTitle] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);

  const { login, setUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    apiFetch('/auth/demo-accounts')
      .then((d) => setDemoAccounts(d.accounts || []))
      .catch(() => {});
    apiFetch('/auth/setup-status')
      .then((d) => {
        const required = Boolean(d?.needsSetup);
        setNeedsSetup(required);
        if (!required && requestedMode === 'setup') {
          setMode('login');
        }
      })
      .catch(() => {});
  }, [requestedMode]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickDemo(acct) {
    setEmail(acct.email);
    setPassword('123456');
    setError('');
    setSubmitting(true);
    try {
      await login(acct.email, '123456');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdminSetup(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const res = await apiFetch('/auth/setup', {
        method: 'POST',
        body: {
          name: setupName,
          email: setupEmail,
          department: setupDept,
          jobTitle: setupTitle,
          password: setupPassword,
        },
      });
      setToken(res.token);
      setUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp() {
    setError('');
    setStatusMsg('');
    try {
      const res = await apiFetch('/auth/send-otp', {
        method: 'POST',
        body: { email: regEmail },
      });
      setOtpSent(true);
      setDevOtpPreview(res.devOtpPreview || '');
      if (res.devOtpPreview) setOtpCode(res.devOtpPreview);
      setStatusMsg(res.message);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleVerifyOtp() {
    setError('');
    try {
      await apiFetch('/auth/verify-otp', {
        method: 'POST',
        body: { email: regEmail, otpCode },
      });
      setOtpVerified(true);
      setStatusMsg('Email verified via 6-digit OTP! Complete your profile below.');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleProofFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a PNG, JPG, or WEBP image for ID proof.');
      return;
    }
    if (file.size > 800 * 1024) {
      setError('ID proof image must be under 800 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setIdProofImage(String(reader.result || ''));
      setIdProofName(file.name);
      setError('');
    };
    reader.readAsDataURL(file);
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    if (!idProofImage && !otpSent) {
      setError('Please click "Send OTP" next to your email first — or upload your College ID Card below.');
      return;
    }
    if (idProofImage && !regEmail.trim() && !regRollNumber.trim()) {
      setError('Please enter your Roll Number so you can sign in after Institute Admin approval.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: {
          name: regName,
          email: regEmail,
          password: regPassword,
          role: regRole,
          otpCode,
          rollNumber: regRollNumber,
          idProofImage,
          department: regDept,
          graduationYear: Number(regBatch) || 2026,
          company: regCompany,
          jobTitle: regTitle,
        },
      });
      if (res.pendingApproval) {
        setStatusMsg(res.message);
        if (res.user?.email || res.user?.rollNumber) {
          setEmail(res.user.email || res.user.rollNumber);
        }
        setMode('login');
      } else if (res.token) {
        setToken(res.token);
        setUser(res.user);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="lg:col-span-5 bg-gradient-to-b from-navy-950 via-navy-900 to-navy-800 text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white text-navy-900 font-extrabold text-sm flex items-center justify-center">
              AC
            </div>
            <span className="font-bold text-lg">AluminiConnect</span>
          </Link>

          <div className="mt-12 space-y-4">
            <h1 className="text-3xl font-extrabold leading-tight">
              Connecting Students with Alumni for Careers &amp; Mentorship.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              A centralized MERN &amp; AI platform for institutional alumni engagement, job referrals,
              verified networking, and predictive insights.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {[
              { icon: GraduationCap, title: 'Students', sub: 'Find AI-matched jobs & request mentorship' },
              { icon: UserCheck, title: 'Alumni', sub: 'Post referrals, mentor juniors & give back' },
              { icon: ShieldCheck, title: 'Admin', sub: 'Verify alumni, manage events & view ML analytics' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3.5 p-3.5 rounded-xl bg-white/5 border border-white/10"
                >
                  <div className="w-9 h-9 rounded-lg bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-xs text-slate-400">{item.sub}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-xs text-slate-400 mt-10">
          SMART INDIA HACKATHON 2025 • SIH 25017
        </p>
      </div>

      {/* Right Auth Form Panel */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 p-7 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                {mode === 'login' ? 'Welcome back' : mode === 'setup' ? 'Initial Admin Setup' : 'Verified Registration'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {mode === 'login'
                  ? 'Sign in with Email or Roll Number & Password.'
                  : mode === 'setup'
                    ? 'One-time setup for the first Super Admin (locks once created).'
                    : 'Instant verification with Email & Password, or upload College ID Card for Admin approval.'}
              </p>
            </div>
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg transition ${
                  mode === 'login' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`px-3 py-1.5 rounded-lg transition ${
                  mode === 'register' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Register
              </button>
              {needsSetup && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('setup');
                    setError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    mode === 'setup' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Setup
                </button>
              )}
            </div>
          </div>

          {needsSetup && mode !== 'setup' && (
            <div className="mb-4 p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-between gap-2 text-xs text-indigo-900">
              <span>No Institute Admin exists yet. Run one-time setup first.</span>
              <button
                type="button"
                onClick={() => {
                  setMode('setup');
                  setError('');
                }}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-indigo-700 text-white font-semibold"
              >
                Setup Admin
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {statusMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
              {statusMsg}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <div className="mb-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Quick Demo Credentials (One-Click Sign In)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(demoAccounts.length
                    ? demoAccounts
                    : [
                        { role: 'student', label: 'Student', email: 'alex.johnson@student.alumini.edu' },
                        { role: 'alumni', label: 'Alumni', email: 'sarah.jenkins@alumni.alumini.edu' },
                        { role: 'admin', label: 'Admin', email: 'admin@gmail.com' },
                      ]
                  ).map((acct) => (
                    <button
                      key={acct.role}
                      type="button"
                      onClick={() => handleQuickDemo(acct)}
                      className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition text-center ${
                        email === acct.email
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-sky-400'
                      }`}
                    >
                      {acct.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email or Roll Number</label>
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com or 22CSE1042"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {submitting ? 'Signing in...' : 'Login'}
                </button>
              </form>

              <p className="text-center text-xs text-slate-500 mt-5">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="text-sky-600 font-semibold hover:underline"
                >
                  Register with Email or ID Card
                </button>
              </p>
            </>
          ) : mode === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Maya Rao"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="student">Student</option>
                    <option value="alumni">Alumni</option>
                  </select>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed space-y-0.5">
                <div>
                  <strong>Email + Password (OTP):</strong> Verified immediately — <strong>no Admin approval needed</strong>.
                </div>
                <div>
                  <strong>College ID Card + Roll No.:</strong> No email required — verified by <strong>Institute Admin</strong>.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institute / Professional Email {idProofImage ? '(Optional with ID Card)' : ''}
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required={!idProofImage}
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setOtpSent(false);
                      setOtpVerified(false);
                      setDevOtpPreview('');
                      setOtpCode('');
                    }}
                    placeholder={idProofImage ? 'Optional — you can add later in Settings' : 'name@alumini.edu'}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={!regEmail.trim()}
                    className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0 disabled:opacity-40"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Send OTP
                  </button>
                </div>
              </div>

              {otpSent && (
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 space-y-2">
                  {devOtpPreview && (
                    <div className="text-[11px] text-sky-800 flex items-center justify-between">
                      <span>Institute Inbox Preview OTP:</span>
                      <code className="font-bold px-2 py-0.5 rounded bg-white border border-sky-200">
                        {devOtpPreview}
                      </code>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-sky-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={otpVerified}
                      className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:bg-emerald-600"
                    >
                      {otpVerified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <KeyRound className="w-3.5 h-3.5" />}
                      {otpVerified ? 'Verified' : 'Verify OTP'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Roll Number {idProofImage && !regEmail.trim() ? '*' : ''}
                  </label>
                  <input
                    required={Boolean(idProofImage && !regEmail.trim())}
                    value={regRollNumber}
                    onChange={(e) => setRegRollNumber(e.target.value)}
                    placeholder="e.g. 22CSE1099"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <input
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Year</label>
                  <input
                    type="number"
                    value={regBatch}
                    onChange={(e) => setRegBatch(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              {regRole === 'alumni' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
                    <input
                      value={regCompany}
                      onChange={(e) => setRegCompany(e.target.value)}
                      placeholder="Google / Stripe"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                    <input
                      value={regTitle}
                      onChange={(e) => setRegTitle(e.target.value)}
                      placeholder="Software Engineer"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  College ID Card / Proof Image (Skip email requirement — requires Admin approval)
                </label>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    {idProofName ? 'Change Image' : 'Upload ID / Proof'}
                    <input type="file" accept="image/*" onChange={handleProofFileChange} className="hidden" />
                  </label>
                  {idProofName && (
                    <div className="flex items-center gap-2 text-[11px] text-emerald-700">
                      <span className="truncate max-w-[160px]">{idProofName}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIdProofImage('');
                          setIdProofName('');
                        }}
                        className="text-rose-600 font-semibold hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {submitting ? 'Creating Account...' : 'Create Verified Account'}
              </button>
            </form>
          ) : null}

          {mode === 'setup' && (
            needsSetup ? (
              <form onSubmit={handleAdminSetup} className="space-y-3.5">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  Only available while the database has <strong>0 Institute Admins</strong>. Creating this Super Admin permanently locks public setup.
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    required
                    value={setupName}
                    onChange={(e) => setSetupName(e.target.value)}
                    placeholder="Dr. Meera Krishnan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Institute Admin Email</label>
                  <input
                    type="email"
                    required
                    value={setupEmail}
                    onChange={(e) => setSetupEmail(e.target.value)}
                    placeholder="admin@college.edu"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                    <input
                      value={setupTitle}
                      onChange={(e) => setSetupTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department / Office</label>
                    <input
                      value={setupDept}
                      onChange={(e) => setSetupDept(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  {submitting ? 'Creating Admin...' : 'Create Initial Institute Admin'}
                </button>
              </form>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-3">
                <p>Initial Admin setup is already locked because an active Admin exists.</p>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="px-3 py-2 rounded-xl bg-navy-900 text-white font-semibold"
                >
                  Go to Login
                </button>
              </div>
            )
          )}
        </div>

        <p className="text-[11px] text-slate-400 mt-6">
          AluminiConnect — Live Express &amp; MongoDB REST backend connected.
        </p>
      </div>
    </div>
  );
}
