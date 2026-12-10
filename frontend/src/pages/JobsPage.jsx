import {
  Briefcase,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

const CLOSED_RETENTION_MS = 24 * 60 * 60 * 1000;

function formatRemainingCloseTime(closedAt) {
  if (!closedAt) return 'Removes in 24h';
  const remainingMs = new Date(closedAt).getTime() + CLOSED_RETENTION_MS - Date.now();
  if (remainingMs <= 0) return 'Removing soon';
  const totalMins = Math.ceil(remainingMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return hours > 0 ? `Removes in ${hours}h ${mins}m` : `Removes in ${mins}m`;
}

export function JobsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('board');
  const [jobs, setJobs] = useState([]);
  const [myApps, setMyApps] = useState([]);
  const [search, setSearch] = useState('');
  const [jobType, setJobType] = useState('all');
  const [workMode, setWorkMode] = useState('all');

  const [applyJob, setApplyJob] = useState(null);
  const [coverNote, setCoverNote] = useState('');
  const [resumeUrl, setResumeUrl] = useState('https://aluminiconnect.edu/resumes/portfolio.pdf');

  const [postOpen, setPostOpen] = useState(false);
  const [newJob, setNewJob] = useState({
    title: '',
    company: user?.company || '',
    location: 'Bengaluru / Hybrid',
    workMode: 'Hybrid',
    jobType: 'Full-Time',
    compensation: '₹12 - 18 LPA',
    requiredSkills: 'React, Node.js, MongoDB',
    description: '',
    isReferral: true,
  });

  const [applicantsModal, setApplicantsModal] = useState(null);
  const [toast, setToast] = useState('');

  const canPost = ['alumni', 'admin'].includes(user?.role);

  async function loadJobs() {
    const params = new URLSearchParams({ status: 'all', jobType, workMode, search });
    const data = await apiFetch(`/jobs?${params.toString()}`);
    setJobs(data.jobs || []);
    if (user?.role === 'student') {
      const appData = await apiFetch('/jobs/applications/mine');
      setMyApps(appData.applications || []);
    }
  }

  useEffect(() => {
    loadJobs();
  }, [jobType, workMode]);

  async function handleApply(e) {
    e.preventDefault();
    try {
      await apiFetch(`/jobs/${applyJob.id}/apply`, {
        method: 'POST',
        body: { coverNote, resumeUrl },
      });
      setToast(`Successfully applied to ${applyJob.title}!`);
      setApplyJob(null);
      setCoverNote('');
      await loadJobs();
    } catch (err) {
      setToast(err.message);
    }
  }

  async function handleCreateJob(e) {
    e.preventDefault();
    await apiFetch('/jobs', { method: 'POST', body: newJob });
    setToast(`Published "${newJob.title}" at ${newJob.company}!`);
    setPostOpen(false);
    setNewJob({ ...newJob, title: '', description: '' });
    await loadJobs();
  }

  async function openApplicants(job) {
    const data = await apiFetch(`/jobs/${job.id}/applications`);
    setApplicantsModal({ job, applications: data.applications || [], aiEngine: data.aiEngine });
  }

  async function updateApplicantStatus(appId, status) {
    await apiFetch(`/jobs/applications/${appId}`, {
      method: 'PATCH',
      body: { status },
    });
    if (applicantsModal) {
      await openApplicants(applicantsModal.job);
    }
    setToast(`Candidate status updated to ${status}.`);
  }

  async function toggleJobStatus(job) {
    const next = job.status === 'open' ? 'closed' : 'open';
    try {
      await apiFetch(`/jobs/${job.id}`, {
        method: 'PATCH',
        body: { status: next },
      });
      setToast(
        next === 'closed'
          ? `Job "${job.title}" closed. It will be removed from the board in 24 hours unless reopened.`
          : `Job "${job.title}" reopened.`
      );
      await loadJobs();
    } catch (err) {
      setToast(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Smart Job &amp; Referral Board</h2>
          <p className="text-xs text-slate-500">
            Verified opportunities posted by alumni with AI skill-fit ranking.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'student' && (
            <div className="flex rounded-xl bg-white border border-slate-200 p-1 text-xs font-semibold">
              <button
                onClick={() => setTab('board')}
                className={`px-3 py-1.5 rounded-lg ${tab === 'board' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
              >
                All Jobs ({jobs.filter((j) => j.status === 'open').length})
              </button>
              <button
                onClick={() => setTab('mine')}
                className={`px-3 py-1.5 rounded-lg ${tab === 'mine' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
              >
                My Applications ({myApps.length})
              </button>
            </div>
          )}

          {canPost && (
            <button
              onClick={() => setPostOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Post Opportunity
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {tab === 'board' ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadJobs();
            }}
            className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center gap-3"
          >
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, company, or skill (e.g. React, Google, Cloud)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <select
              value={jobType}
              onChange={(e) => setJobType(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="all">All Types</option>
              <option value="Full-Time">Full-Time</option>
              <option value="Internship">Internship</option>
              <option value="Referral">Referral</option>
            </select>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="all">All Work Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="On-site">On-site</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
            >
              Search
            </button>
          </form>

          <div className="grid md:grid-cols-2 gap-5">
            {jobs.map((job) => {
              const isOwner = user?.role === 'admin' || job.postedBy?.id === user?.id;
              return (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-900">{job.title}</h3>
                          <StatusPill status={job.status} />
                          {job.status === 'closed' && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                              {formatRemainingCloseTime(job.closedAt || job.updatedAt)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-slate-600 mt-1">
                          {job.company} • {job.jobType} • {job.compensation}
                        </p>
                      </div>
                      {job.aiFitScore && (
                        <div className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold inline-flex items-center gap-1 shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                          {job.aiFitScore}% Fit
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {job.location} ({job.workMode})
                      </span>
                      <span>•</span>
                      <span>Posted by {job.postedBy?.name}</span>
                    </div>

                    <p className="text-xs text-slate-600 mt-3 leading-relaxed line-clamp-3">
                      {job.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {(job.requiredSkills || []).map((skill) => {
                        const matched = (job.matchedSkills || []).includes(skill);
                        return (
                          <span
                            key={skill}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                              matched
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {skill}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {job.applicationCount} applicant(s)
                    </span>

                    <div className="flex items-center gap-2">
                      {user?.role === 'student' && job.status === 'open' && (
                        job.myApplication ? (
                          <StatusPill status={job.myApplication.status} />
                        ) : (
                          <button
                            onClick={() => setApplyJob(job)}
                            className="px-4 py-1.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
                          >
                            Apply Now
                          </button>
                        )
                      )}

                      {isOwner && (
                        <>
                          <button
                            onClick={() => openApplicants(job)}
                            className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold hover:bg-sky-100"
                          >
                            AI Rank Applicants ({job.applicationCount})
                          </button>
                          <button
                            onClick={() => toggleJobStatus(job)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {job.status === 'open' ? 'Close' : 'Reopen'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {myApps.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">You have not applied to any positions yet.</p>
          ) : (
            myApps.map((app) => (
              <div key={app.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-slate-400" />
                    <span className="font-bold text-sm text-slate-900">{app.jobId?.title}</span>
                    <span className="text-xs text-slate-500">@ {app.jobId?.company}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    AI Fit Score: <strong>{app.aiFitScore}%</strong> • Applied {new Date(app.createdAt).toLocaleDateString()}
                  </p>
                  {app.reviewerNotes && (
                    <p className="text-xs text-sky-700 bg-sky-50 px-3 py-1.5 rounded-lg mt-2 inline-block">
                      Reviewer Note: {app.reviewerNotes}
                    </p>
                  )}
                </div>
                <StatusPill status={app.status} />
              </div>
            ))
          )}
        </div>
      )}

      {/* Apply Modal */}
      <Modal
        open={Boolean(applyJob)}
        onClose={() => setApplyJob(null)}
        title={`Apply to ${applyJob?.title || ''}`}
        subtitle={`${applyJob?.company || ''} • ${applyJob?.compensation || ''}`}
      >
        <form onSubmit={handleApply} className="space-y-4">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <strong>{applyJob?.aiFitScore || 80}% AI Fit Score</strong> ({applyJob?.fitLabel || 'Good Fit'})
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Resume / Portfolio Link</label>
            <input
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Cover Note</label>
            <textarea
              required
              rows={4}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Explain why your background matches this role..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setApplyJob(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Submit Application
            </button>
          </div>
        </form>
      </Modal>

      {/* Post Job Modal */}
      <Modal open={postOpen} onClose={() => setPostOpen(false)} title="Post Job or Referral Opportunity">
        <form onSubmit={handleCreateJob} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
            <input
              required
              value={newJob.title}
              onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Company"
              value={newJob.company}
              onChange={(e) => setNewJob({ ...newJob, company: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              required
              placeholder="Compensation"
              value={newJob.compensation}
              onChange={(e) => setNewJob({ ...newJob, compensation: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              placeholder="Location"
              value={newJob.location}
              onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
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
          <input
            value={newJob.requiredSkills}
            onChange={(e) => setNewJob({ ...newJob, requiredSkills: e.target.value })}
            placeholder="Required Skills (comma separated)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <textarea
            required
            rows={3}
            value={newJob.description}
            onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
            placeholder="Role responsibilities and candidate expectations..."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPostOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Publish Job
            </button>
          </div>
        </form>
      </Modal>

      {/* AI-Ranked Applicants Modal */}
      <Modal
        open={Boolean(applicantsModal)}
        onClose={() => setApplicantsModal(null)}
        title={`AI-Ranked Applicants: ${applicantsModal?.job?.title || ''}`}
        subtitle={`Engine: ${applicantsModal?.aiEngine || 'ML Fit Scorer'}`}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-3">
          {applicantsModal?.applications?.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No candidates have applied yet.</p>
          ) : (
            applicantsModal?.applications?.map((app) => (
              <div key={app.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {app.applicantId?.name}{' '}
                      <span className="text-xs font-bold text-emerald-700">({app.aiFitScore}% AI Fit)</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {app.applicantId?.department} • Batch {app.applicantId?.graduationYear} • CGPA {app.applicantId?.cgpa || '—'}
                    </div>
                  </div>
                  <StatusPill status={app.status} />
                </div>
                <p className="text-xs text-slate-600">{app.coverNote}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(app.matchedSkills || []).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                      ✓ {sk}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  {['under_review', 'shortlisted', 'interview', 'accepted', 'rejected'].map((st) => (
                    <button
                      key={st}
                      onClick={() => updateApplicantStatus(app.id, st)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize border ${
                        app.status === st
                          ? 'bg-navy-900 text-white border-navy-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
