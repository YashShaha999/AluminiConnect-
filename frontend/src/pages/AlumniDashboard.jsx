import { ArrowRight, Briefcase, CheckCircle2, FileText, MessageSquare, Plus, Sparkles, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

export function AlumniDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [myJobs, setMyJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [mentorships, setMentorships] = useState([]);
  const [reviewApp, setReviewApp] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('shortlisted');
  const [reviewNotes, setReviewNotes] = useState('');
  const [respondMentorship, setRespondMentorship] = useState(null);
  const [mentorDecision, setMentorDecision] = useState('accepted');
  const [mentorNotes, setMentorNotes] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [postOpen, setPostOpen] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    company: user?.company || '',
    location: 'Bengaluru / Hybrid',
    workMode: 'Hybrid',
    jobType: 'Referral',
    compensation: '₹15 - 20 LPA',
    requiredSkills: 'React, Node.js, AWS',
    description: '',
  });
  const [toast, setToast] = useState('');

  async function loadAll() {
    const [jobsRes, appsRes, mentRes] = await Promise.all([
      apiFetch('/jobs?mine=true&status=all'),
      apiFetch('/jobs/applications/received'),
      apiFetch('/mentorship'),
    ]);
    setMyJobs(jobsRes.jobs || []);
    setApps(appsRes.applications || []);
    setMentorships(mentRes.mentorships || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleReviewSubmit(e) {
    e.preventDefault();
    await apiFetch(`/jobs/applications/${reviewApp.id}`, {
      method: 'PATCH',
      body: { status: reviewStatus, reviewerNotes: reviewNotes },
    });
    setToast(`Updated ${reviewApp.applicantId?.name}'s application to ${reviewStatus}.`);
    setReviewApp(null);
    await loadAll();
  }

  async function handleMentorshipSubmit(e) {
    e.preventDefault();
    try {
      await apiFetch(`/mentorship/${respondMentorship.id}`, {
        method: 'PATCH',
        body: { status: mentorDecision, mentorNotes, meetingLink },
      });
      setToast(`Mentorship request marked ${mentorDecision}.`);
      setRespondMentorship(null);
      await loadAll();
    } catch (err) {
      setToast(err.message);
    }
  }

  async function handleCreateJob(e) {
    e.preventDefault();
    await apiFetch('/jobs', { method: 'POST', body: newJob });
    setToast(`Published "${newJob.title}" to the Job & Referral Board!`);
    setPostOpen(false);
    setNewJob({ ...newJob, title: '', description: '' });
    await loadAll();
  }

  const pendingMentorships = mentorships.filter((m) => m.status === 'pending');
  const activeMentorships = mentorships.filter((m) => ['accepted', 'active'].includes(m.status));

  return (
    <div className="space-y-6">
      {/* Welcome Banner matching Page 9 Alumni Dashboard */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-700 via-teal-700 to-sky-700 text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
        <div>
          <h2 className="text-2xl font-bold">Welcome back, {user?.name}!</h2>
          <p className="text-sm text-emerald-100 mt-1">
            {user?.jobTitle || 'Verified Alumnus'} {user?.company ? `at ${user.company}` : ''} • Batch {user?.graduationYear}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setPostOpen(true)}
            className="px-4 py-2 rounded-xl bg-white text-teal-800 hover:bg-emerald-50 text-xs font-semibold inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" />
            Post a Job
          </button>
          <Link
            to="/mentorship"
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold transition"
          >
            Mentorship Hub
          </Link>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-600 to-indigo-700 text-white">
          <div className="flex items-center justify-between text-xs text-indigo-100 font-medium">
            <span>My Job Posts</span>
            <Briefcase className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{myJobs.length}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-blue-600 to-sky-600 text-white">
          <div className="flex items-center justify-between text-xs text-blue-100 font-medium">
            <span>Applications Received</span>
            <FileText className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{apps.length}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-600 to-teal-600 text-white">
          <div className="flex items-center justify-between text-xs text-emerald-100 font-medium">
            <span>Pending Mentorships</span>
            <Sparkles className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{pendingMentorships.length}</div>
        </div>
        <div className="rounded-2xl p-5 bg-gradient-to-br from-orange-500 to-amber-500 text-white">
          <div className="flex items-center justify-between text-xs text-orange-100 font-medium">
            <span>Active Mentorships</span>
            <Users className="w-4 h-4 opacity-80" />
          </div>
          <div className="text-3xl font-extrabold mt-2">{activeMentorships.length}</div>
        </div>
      </div>

      {/* Candidate Applications & Mentorship Requests */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Recent Candidate Applications</h3>
              <p className="text-xs text-slate-500">Students applying to your postings (AI ranked)</p>
            </div>
            <Link to="/jobs" className="text-xs font-semibold text-sky-600 inline-flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {apps.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No applications received yet.</p>
            ) : (
              apps.slice(0, 5).map((app) => (
                <div key={app.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-800 text-xs font-bold flex items-center justify-center shrink-0">
                      {app.applicantId?.avatarInitials || 'ST'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {app.applicantId?.name}{' '}
                        <span className="text-[11px] font-bold text-emerald-700">({app.aiFitScore}% Fit)</span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">For: {app.jobId?.title}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusPill status={app.status} />
                    <button
                      onClick={() => {
                        setReviewApp(app);
                        setReviewStatus(app.status);
                        setReviewNotes(app.reviewerNotes || '');
                      }}
                      className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900">Mentorship Requests</h3>
              <p className="text-xs text-slate-500">Incoming student guidance inquiries</p>
            </div>
            <Link to="/mentorship" className="text-xs font-semibold text-sky-600 inline-flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {mentorships.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No mentorship requests yet.</p>
            ) : (
              mentorships.slice(0, 5).map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                      {m.studentId?.avatarInitials || 'ST'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {m.studentId?.name}{' '}
                        <span className="text-[11px] font-bold text-sky-700">({m.aiMatchScore}% Match)</span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">{m.topic}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusPill status={m.status} />
                    {['accepted', 'active'].includes(m.status) && m.studentId?.id && (
                      <button
                        onClick={() => navigate(`/messages?peer=${m.studentId.id}`)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1"
                        title={`Message ${m.studentId.name}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Chat
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setRespondMentorship(m);
                        setMentorDecision(m.status === 'pending' ? 'accepted' : m.status);
                        setMentorNotes(m.mentorNotes || '');
                        setMeetingLink(m.meetingLink || '');
                      }}
                      className="px-3 py-1 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
                    >
                      Respond
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* My Posted Positions */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900">My Posted Positions</h3>
            <p className="text-xs text-slate-500">Opportunities you&apos;ve created on the platform</p>
          </div>
          <Link to="/jobs" className="text-xs font-semibold text-sky-600 inline-flex items-center gap-1">
            Manage All Jobs <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {myJobs.map((job) => (
            <div key={job.id} className="px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">{job.title}</div>
                <div className="text-xs text-slate-500">
                  {job.company} • {job.location} • {job.jobType} • {job.applicationCount} applicant(s)
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusPill status={job.status} />
                <Link
                  to="/jobs"
                  className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-medium hover:bg-slate-50"
                >
                  Manage
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Review Candidate Modal */}
      <Modal
        open={Boolean(reviewApp)}
        onClose={() => setReviewApp(null)}
        title={`Review Candidate: ${reviewApp?.applicantId?.name || ''}`}
        subtitle={`${reviewApp?.jobId?.title || ''} • ${reviewApp?.aiFitScore || 0}% AI Fit`}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div><strong>Department:</strong> {reviewApp?.applicantId?.department}</div>
            <div><strong>CGPA:</strong> {reviewApp?.applicantId?.cgpa || 'N/A'}</div>
            <div><strong>Skills:</strong> {(reviewApp?.applicantId?.skills || []).join(', ')}</div>
            <div><strong>Cover Note:</strong> {reviewApp?.coverNote || '—'}</div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Application Decision</label>
            <select
              value={reviewStatus}
              onChange={(e) => setReviewStatus(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="under_review">Under Review</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="interview">Interview Scheduled</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reviewer Notes</label>
            <textarea
              rows={3}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewApp(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Save Decision
            </button>
          </div>
        </form>
      </Modal>

      {/* Respond Mentorship Modal */}
      <Modal
        open={Boolean(respondMentorship)}
        onClose={() => setRespondMentorship(null)}
        title={`Mentorship Request: ${respondMentorship?.studentId?.name || ''}`}
        subtitle={`Topic: ${respondMentorship?.topic || ''}`}
      >
        <form onSubmit={handleMentorshipSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <div><strong>Goal:</strong> {respondMentorship?.goalDescription}</div>
            <div><strong>Preferred Slot:</strong> {respondMentorship?.preferredSlot}</div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Response</label>
            <select
              value={mentorDecision}
              onChange={(e) => setMentorDecision(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="accepted">Accept Request</option>
              <option value="active">Mark Active</option>
              <option value="completed">Mark Completed</option>
              <option value="declined">Decline</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Link (Optional)</label>
            <input
              type="url"
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mentor Notes &amp; Guidance</label>
            <textarea
              rows={3}
              value={mentorNotes}
              onChange={(e) => setMentorNotes(e.target.value)}
              placeholder="Share session agenda, resume feedback, or next steps..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRespondMentorship(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Confirm Response
            </button>
          </div>
        </form>
      </Modal>

      {/* Post Job Modal */}
      <Modal open={postOpen} onClose={() => setPostOpen(false)} title="Post a Job or Referral">
        <form onSubmit={handleCreateJob} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Role Title</label>
            <input
              required
              value={newJob.title}
              onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
              placeholder="e.g. Cloud Engineering Intern"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
              <input
                required
                value={newJob.company}
                onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Compensation</label>
              <input
                required
                value={newJob.compensation}
                onChange={(e) => setNewJob({ ...newJob, compensation: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              value={newJob.location}
              onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
              placeholder="Location"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <select
              value={newJob.jobType}
              onChange={(e) => setNewJob({ ...newJob, jobType: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="Full-Time">Full-Time</option>
              <option value="Internship">Internship</option>
              <option value="Referral">Referral</option>
            </select>
            <select
              value={newJob.workMode}
              onChange={(e) => setNewJob({ ...newJob, workMode: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="Hybrid">Hybrid</option>
              <option value="Remote">Remote</option>
              <option value="On-site">On-site</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Required Skills</label>
            <input
              value={newJob.requiredSkills}
              onChange={(e) => setNewJob({ ...newJob, requiredSkills: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              required
              rows={3}
              value={newJob.description}
              onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPostOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Publish Opportunity
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
