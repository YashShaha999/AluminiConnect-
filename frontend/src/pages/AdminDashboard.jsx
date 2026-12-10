import {
  BarChart3,
  Briefcase,
  Check,
  CheckCircle2,
  Database,
  Download,
  Eye,
  HeartHandshake,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';
import { useAuth } from '../context/AuthContext';

export function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const [overview, setOverview] = useState(null);
  const [toast, setToast] = useState('');
  const [proofPreviewUser, setProofPreviewUser] = useState(null);
  const [registryOpen, setRegistryOpen] = useState(false);
  const [registryRecords, setRegistryRecords] = useState([]);
  const [registrySearch, setRegistrySearch] = useState('');
  const [newRecord, setNewRecord] = useState({
    rollNumber: '',
    name: '',
    email: '',
    department: 'Computer Science & Engineering',
    graduationYear: 2026,
    recordType: 'student',
  });
  const [csvBulkText, setCsvBulkText] = useState('');
  const [registryError, setRegistryError] = useState('');

  const [adminsOpen, setAdminsOpen] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminUsers, setAdminUsers] = useState([]);
  const [verifiedUsers, setVerifiedUsers] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [newAdmin, setNewAdmin] = useState({
    name: '',
    email: '',
    password: '',
    jobTitle: 'Institute Administrator',
    department: 'Alumni Relations & Placement Cell',
  });

  async function loadOverview() {
    const data = await apiFetch('/admin/overview');
    setOverview(data);
  }

  async function loadRegistry(search = registrySearch) {
    const params = new URLSearchParams({ search });
    const data = await apiFetch(`/admin/registry?${params.toString()}`);
    setRegistryRecords(data.records || []);
  }

  async function loadAdminTeam(search = memberSearch) {
    const [adminsRes, verifiedRes] = await Promise.all([
      apiFetch('/admin/users?role=admin'),
      apiFetch(`/admin/users?verificationStatus=verified&search=${encodeURIComponent(search)}`),
    ]);
    setAdminUsers(adminsRes.users || []);
    setVerifiedUsers((verifiedRes.users || []).filter((u) => u.role !== 'admin'));
  }

  async function handleCreateAdmin(e) {
    e.preventDefault();
    setAdminError('');
    try {
      await apiFetch('/admin/admins', { method: 'POST', body: newAdmin });
      setNewAdmin({
        name: '',
        email: '',
        password: '',
        jobTitle: 'Institute Administrator',
        department: 'Alumni Relations & Placement Cell',
      });
      await Promise.all([loadAdminTeam(), loadOverview()]);
      setToast('Provisioned new Institute Admin account.');
    } catch (err) {
      setAdminError(err.message);
    }
  }

  async function handleChangeRole(userId, role, name) {
    setAdminError('');
    try {
      await apiFetch(`/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: { role },
      });
      await Promise.all([loadAdminTeam(), loadOverview()]);
      setToast(`${name} updated to ${role}.`);
    } catch (err) {
      setAdminError(err.message);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleAddRegistryRecord(e) {
    e.preventDefault();
    setRegistryError('');
    try {
      await apiFetch('/admin/registry', { method: 'POST', body: newRecord });
      setNewRecord({
        rollNumber: '',
        name: '',
        email: '',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        recordType: 'student',
      });
      await loadRegistry();
      setToast('Added student/alumnus record to College Registry.');
    } catch (err) {
      setRegistryError(err.message);
    }
  }

  async function handleImportCsv(e) {
    e.preventDefault();
    setRegistryError('');
    try {
      const res = await apiFetch('/admin/registry', {
        method: 'POST',
        body: { csvText: csvBulkText },
      });
      setCsvBulkText('');
      await loadRegistry();
      setToast(`Imported ${res.imported} record(s) into College Registry.`);
    } catch (err) {
      setRegistryError(err.message);
    }
  }

  async function handleDeleteRegistry(id) {
    setRegistryError('');
    try {
      await apiFetch(`/admin/registry/${id}`, { method: 'DELETE' });
      await loadRegistry();
    } catch (err) {
      setRegistryError(err.message);
    }
  }

  async function handleVerify(userId, verificationStatus, name) {
    await apiFetch(`/admin/users/${userId}/verify`, {
      method: 'PATCH',
      body: { verificationStatus },
    });
    setToast(`${name} marked as ${verificationStatus}.`);
    await loadOverview();
  }

  async function downloadCsv(type) {
    const csv = await apiFetch(`/admin/export/csv?type=${type}`);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aluminiconnect-${type}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!overview) {
    return <div className="text-sm text-slate-500 p-8">Loading Institute Admin overview...</div>;
  }

  const { stats, pendingQueue, departmentBreakdown, predictiveSummary, recentJobs } = overview;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-navy-900 via-indigo-900 to-sky-900 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <h2 className="text-2xl font-bold">Institute Admin Command Center</h2>
          <p className="text-sm text-slate-300 mt-1">
            Approve authentic alumni profiles, moderate postings, and review ML engagement predictions across D1–D7.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setAdminsOpen(true);
              loadAdminTeam('');
            }}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Manage Admins
          </button>
          <button
            onClick={() => {
              setRegistryOpen(true);
              loadRegistry();
            }}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            College Registry
          </button>
          <button
            onClick={() => downloadCsv('users')}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Users CSV
          </button>
          <Link
            to="/analytics"
            className="px-4 py-2 rounded-xl bg-white text-navy-900 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            ML Predictive Analytics
          </Link>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-600 to-indigo-700 text-white">
          <div className="flex items-center justify-between text-xs text-indigo-100">
            <span>Verified Alumni</span>
            <Users className="w-4 h-4" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{stats.verifiedAlumni}</div>
          <div className="text-[11px] text-indigo-200 mt-1">{stats.totalStudents} active students</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-amber-500 to-orange-600 text-white">
          <div className="flex items-center justify-between text-xs text-amber-100">
            <span>Pending Approvals</span>
            <ShieldAlert className="w-4 h-4" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{stats.pendingApprovals}</div>
          <div className="text-[11px] text-amber-100 mt-1">Awaiting verification</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-sky-600 to-blue-700 text-white">
          <div className="flex items-center justify-between text-xs text-sky-100">
            <span>Open Jobs &amp; Apps</span>
            <Briefcase className="w-4 h-4" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{stats.openJobs}</div>
          <div className="text-[11px] text-sky-100 mt-1">{stats.totalApplications} student applications</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-600 to-teal-700 text-white">
          <div className="flex items-center justify-between text-xs text-emerald-100">
            <span>Endowment Raised</span>
            <HeartHandshake className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-2">
            ₹{Number(stats.totalDonationsAmount || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-emerald-100 mt-1">{stats.totalDonationsCount} contributions</div>
        </div>
      </div>

      {/* Pending Verification Queue & ML Predictive Summary */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900">College ID &amp; Verification Queue</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Email &amp; password signups verify automatically; review College ID Card &amp; unmatched requests here.
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
              {pendingQueue.length} pending
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingQueue.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">All verification requests are cleared!</p>
            ) : (
              pendingQueue.map((u) => (
                <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                      <span>{u.name}</span>
                      <span className="text-xs font-medium text-slate-500 capitalize">({u.role})</span>
                      {u.rollNumber && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                          Roll: {u.rollNumber}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {u.jobTitle ? `${u.jobTitle} @ ` : ''}{u.company || u.department} • Batch {u.graduationYear} • {u.email || 'No email linked'}
                    </div>
                    {u.verificationHint && (
                      <div className="text-[11px] text-amber-700 mt-1">{u.verificationHint}</div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {u.idProofImage && (
                      <button
                        type="button"
                        onClick={() => setProofPreviewUser(u)}
                        className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View ID Proof
                      </button>
                    )}
                    <button
                      onClick={() => handleVerify(u.id, 'verified', u.name)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleVerify(u.id, 'rejected', u.name)}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Predictive ML Engagement</h3>
              <p className="text-xs text-slate-500">Logistic propensity overview</p>
            </div>
            <span className="text-lg font-extrabold text-sky-700">
              {predictiveSummary?.avg_engagement_score || 0}% Avg
            </span>
          </div>

          <div className="space-y-3">
            {Object.entries(predictiveSummary?.tier_counts || {}).map(([tier, count]) => {
              const total = Math.max(1, predictiveSummary?.total_alumni || 1);
              const pct = Math.round((count / total) * 100);
              return (
                <div key={tier}>
                  <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
                    <span>{tier}</span>
                    <span>{count} alumni ({pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-navy-900 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50">
              <div className="font-bold text-slate-900">{predictiveSummary?.likely_event_responders || 0}</div>
              <div className="text-[10px] text-slate-500">Likely Event RSVPs</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50">
              <div className="font-bold text-slate-900">{predictiveSummary?.likely_mentors || 0}</div>
              <div className="text-[10px] text-slate-500">Likely Mentors</div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50">
              <div className="font-bold text-slate-900">{predictiveSummary?.likely_donors || 0}</div>
              <div className="text-[10px] text-slate-500">Likely Donors</div>
            </div>
          </div>
        </div>
      </div>

      {/* Department Breakdown + Job Moderation */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
          <h3 className="font-bold text-slate-900">Department Distribution</h3>
          {departmentBreakdown.map((d) => (
            <div key={d.department} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
              <span className="text-slate-700 font-medium">{d.department}</span>
              <span className="font-bold text-navy-900">{d.count} members</span>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Recent Job Postings Moderation</h3>
            <Link to="/jobs" className="text-xs font-semibold text-sky-600">Manage All</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentJobs.slice(0, 4).map((j) => (
              <div key={j.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{j.title}</div>
                  <div className="text-xs text-slate-500">{j.company} • Posted by {j.postedBy?.name}</div>
                </div>
                <StatusPill status={j.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ID Proof Preview Modal */}
      <Modal
        open={Boolean(proofPreviewUser)}
        onClose={() => setProofPreviewUser(null)}
        title={`ID / Verification Proof: ${proofPreviewUser?.name || ''}`}
        subtitle={`Roll No: ${proofPreviewUser?.rollNumber || 'N/A'} • Batch ${proofPreviewUser?.graduationYear || ''}`}
        maxWidth="max-w-lg"
      >
        {proofPreviewUser?.idProofImage && (
          <div className="space-y-4">
            <img
              src={proofPreviewUser.idProofImage}
              alt="Submitted ID proof"
              className="w-full max-h-[360px] object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = proofPreviewUser;
                  setProofPreviewUser(null);
                  handleVerify(target.id, 'rejected', target.name);
                }}
                className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = proofPreviewUser;
                  setProofPreviewUser(null);
                  handleVerify(target.id, 'verified', target.name);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
              >
                Approve Account
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* College Registry Management Modal */}
      <Modal
        open={registryOpen}
        onClose={() => setRegistryOpen(false)}
        title="College Student & Alumni Registry"
        subtitle="Email & password signups verify automatically; College ID Card & changed-email requests go to Admin approval"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-5">
          {registryError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {registryError}
            </div>
          )}

          {/* Add Single Record */}
          <form onSubmit={handleAddRegistryRecord} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800">Add Official Record</div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input
                required
                placeholder="Roll Number (e.g. 22CSE1100)"
                value={newRecord.rollNumber}
                onChange={(e) => setNewRecord({ ...newRecord, rollNumber: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs uppercase"
              />
              <input
                required
                placeholder="Full Name"
                value={newRecord.name}
                onChange={(e) => setNewRecord({ ...newRecord, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                placeholder="College or Personal Email"
                value={newRecord.email}
                onChange={(e) => setNewRecord({ ...newRecord, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="grid sm:grid-cols-4 gap-2.5">
              <input
                placeholder="Department"
                value={newRecord.department}
                onChange={(e) => setNewRecord({ ...newRecord, department: e.target.value })}
                className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="number"
                required
                value={newRecord.graduationYear}
                onChange={(e) => setNewRecord({ ...newRecord, graduationYear: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Record
              </button>
            </div>
          </form>

          {/* Bulk CSV Import */}
          <form onSubmit={handleImportCsv} className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Bulk Import CSV (`rollNumber,name,email,department,graduationYear,role`)
            </label>
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={csvBulkText}
                onChange={(e) => setCsvBulkText(e.target.value)}
                placeholder="19CSE0201,Aarav Mehta,aarav@gmail.com,Computer Science & Engineering,2019,alumni"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
              <button
                type="submit"
                disabled={!csvBulkText.trim()}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-40 self-end"
              >
                Import CSV
              </button>
            </div>
          </form>

          {/* Search & List */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                value={registrySearch}
                onChange={(e) => setRegistrySearch(e.target.value)}
                placeholder="Search Roll No, name, or email..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => loadRegistry(registrySearch)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                Search
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {registryRecords.map((r) => (
                <div key={r.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      <span className="font-mono text-navy-900">{r.rollNumber}</span> • {r.name} (Batch {r.graduationYear})
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.email || 'No email on file'} • {r.department}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {r.claimedBy ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                        Claimed
                      </span>
                    ) : (
                      <>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          Unclaimed
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteRegistry(r.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete unclaimed record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Admin Team & Role Governance Modal */}
      <Modal
        open={adminsOpen}
        onClose={() => setAdminsOpen(false)}
        title="Admin Team & Role Governance"
        subtitle="Only existing Institute Admins can create new Admins or promote verified users"
        maxWidth="max-w-3xl"
      >
        <div className="space-y-5">
          {adminError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {adminError}
            </div>
          )}

          {/* Provision New Admin */}
          <form onSubmit={handleCreateAdmin} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-navy-900" />
              Create New Institute Admin
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input
                required
                placeholder="Full Name"
                value={newAdmin.name}
                onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="email"
                required
                placeholder="Admin Email"
                value={newAdmin.email}
                onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Temporary Password (min 6)"
                value={newAdmin.password}
                onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
              <input
                placeholder="Job Title"
                value={newAdmin.jobTitle}
                onChange={(e) => setNewAdmin({ ...newAdmin, jobTitle: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                placeholder="Department / Office"
                value={newAdmin.department}
                onChange={(e) => setNewAdmin({ ...newAdmin, department: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Admin
              </button>
            </div>
          </form>

          {/* Current Admins */}
          <div>
            <div className="text-xs font-bold text-slate-800 mb-2">Current Institute Admins ({adminUsers.length})</div>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-44 overflow-y-auto">
              {adminUsers.map((adm) => {
                const isSelf = adm.id === currentUser?.id;
                return (
                  <div key={adm.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 flex items-center gap-2">
                        <span>{adm.name}</span>
                        {isSelf && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {adm.email} • {adm.jobTitle || adm.department}
                      </div>
                    </div>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => handleChangeRole(adm.id, 'alumni', adm.name)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-[11px] font-semibold text-slate-700"
                      >
                        Demote to Alumni
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Promote Verified Users */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800">Promote Verified User to Admin</div>
            <div className="flex gap-2">
              <input
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search verified alumni or staff by name or email..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="button"
                onClick={() => loadAdminTeam(memberSearch)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold hover:bg-slate-50"
              >
                Search
              </button>
            </div>
            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 max-h-48 overflow-y-auto">
              {verifiedUsers.slice(0, 20).map((u) => (
                <div key={u.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {u.name} <span className="text-[11px] font-normal text-slate-500 capitalize">({u.role})</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {u.email || u.rollNumber || 'No email'} • {u.department}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleChangeRole(u.id, 'admin', u.name)}
                    className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-semibold shrink-0"
                  >
                    Promote to Admin
                  </button>
                </div>
              ))}
              {verifiedUsers.length === 0 && (
                <div className="p-4 text-center text-xs text-slate-400">No matching verified members found.</div>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
