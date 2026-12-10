import { ArrowRight, Briefcase, CheckCircle2, FileText, Sparkles, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

export function StudentDashboard() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [mentorships, setMentorships] = useState([]);
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [feedback, setFeedback] = useState('');

  async function loadAll() {
    const [jobsRes, appsRes, recRes, mRes] = await Promise.all([
      apiFetch('/jobs?status=open'),
      apiFetch('/jobs/applications/mine'),
      apiFetch('/mentorship/recommendations'),
      apiFetch('/mentorship'),
    ]);
    setJobs(jobsRes.jobs || []);
    setApps(appsRes.applications || []);
    setMentors(recRes.recommendations || []);
    setMentorships(mRes.mentorships || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function submitApplication(e) {
    e.preventDefault();
    if (!applyModalJob) return;
    try {
      await apiFetch(`/jobs/${applyModalJob.id}/apply`, {
        method: 'POST',
        body: { coverNote },
      });
      setFeedback(`Applied to ${applyModalJob.title} at ${applyModalJob.company}!`);
      setApplyModalJob(null);
      setCoverNote('');
      await loadAll();
    } catch (err) {
      setFeedback(err.message);
    }
  }

  const pendingMentorships = mentorships.filter((m) => m.status === 'pending').length;
  const activeMentorships = mentorships.filter((m) => ['accepted', 'active'].includes(m.status)).length;

  return (
    <div className="space-y-6">
      {/* Welcome Gradient Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-teal-700 via-cyan-700 to-sky-700 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <h2 className="text-2xl font-bold">Welcome back, {user?.name}!</h2>
          <p className="text-sm text-cyan-100 mt-1">
            Discover AI-matched jobs, connect with verified alumni mentors, and fast-track your career.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/jobs"
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold transition"
          >
            Browse Jobs
          </Link>
          <Link
            to="/mentorship"
            className="px-4 py-2 rounded-xl bg-white text-teal-800 hover:bg-cyan-50 text-xs font-semibold transition"
          >
            AI Mentors
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* 4 KPI Cards matching Page 9 wireframe */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-600 to-indigo-700 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs text-indigo-100 font-medium">
            <span>Available Jobs</span>
            <Briefcase className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{jobs.length}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-blue-600 to-sky-600 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs text-blue-100 font-medium">
            <span>My Applications</span>
            <FileText className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{apps.length}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs text-emerald-100 font-medium">
            <span>Mentorship Requests</span>
            <Sparkles className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{pendingMentorships}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm">
          <div className="flex items-center justify-between text-xs text-orange-100 font-medium">
            <span>Active Mentorships</span>
            <Users className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{activeMentorships}</div>
        </div>
      </div>

      {/* Two-Column Featured Jobs & Alumni Mentors */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Featured Job Opportunities</h3>
              <p className="text-xs text-slate-500">Positions posted directly by alumni &amp; campus partners</p>
            </div>
            <Link to="/jobs" className="text-xs font-semibold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {jobs.slice(0, 4).map((job) => (
              <div key={job.id} className="p-5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{job.title}</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                      {job.jobType}
                    </span>
                    {job.aiFitScore && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                        {job.aiFitScore}% AI Fit
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {job.company} • {job.location} • {job.compensation}
                  </p>
                </div>
                {job.myApplication ? (
                  <StatusPill status={job.myApplication.status} />
                ) : (
                  <button
                    onClick={() => setApplyModalJob(job)}
                    className="px-3.5 py-1.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shrink-0 transition"
                  >
                    Apply
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Alumni Mentors</h3>
              <p className="text-xs text-slate-500">Top AI-matched verified alumni</p>
            </div>
            <Link to="/mentorship" className="text-xs font-semibold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {mentors.slice(0, 4).map((mentor) => (
              <div key={mentor.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0">
                    {mentor.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{mentor.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {mentor.jobTitle} @ {mentor.company}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[11px] font-bold shrink-0">
                  {mentor.matchScore}% Match
                </span>
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-slate-100">
            <Link
              to="/mentorship"
              className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              Connect with Mentors
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Applications */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900">Recent Applications</h3>
            <p className="text-xs text-slate-500">Your recent job submissions</p>
          </div>
          <Link to="/jobs" className="text-xs font-semibold text-sky-600 hover:text-sky-700 inline-flex items-center gap-1">
            Manage Applications <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {apps.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">No applications submitted yet.</p>
          ) : (
            apps.map((app) => (
              <div key={app.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{app.jobId?.title}</div>
                  <div className="text-xs text-slate-500">
                    {app.jobId?.company} • Applied {new Date(app.createdAt).toLocaleDateString()} • {app.aiFitScore}% AI Fit
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill status={app.status} />
                  <Link
                    to="/jobs"
                    className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <Modal
        open={Boolean(applyModalJob)}
        onClose={() => setApplyModalJob(null)}
        title={`Apply: ${applyModalJob?.title || ''}`}
        subtitle={`${applyModalJob?.company || ''} • ${applyModalJob?.compensation || ''}`}
      >
        <form onSubmit={submitApplication} className="space-y-4">
          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
            <strong>AI Fit Score: {applyModalJob?.aiFitScore || 80}%</strong> — Matched skills:{' '}
            {(applyModalJob?.matchedSkills || []).join(', ') || 'Profile aligned'}
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cover Note / Why You Fit This Role
            </label>
            <textarea
              required
              rows={4}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Highlight relevant projects, coursework, or internships..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setApplyModalJob(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
            >
              Submit Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
