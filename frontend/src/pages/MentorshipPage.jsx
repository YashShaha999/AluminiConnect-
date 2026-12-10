import { CheckCircle2, ExternalLink, MessageSquare, Pencil, Sparkles, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

function isSafeHttpUrl(url) {
  return /^https?:\/\//i.test(String(url || '').trim());
}

function isActiveMentorship(status) {
  return ['accepted', 'active'].includes(status);
}

export function MentorshipPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(user?.role === 'student' ? 'discover' : 'requests');
  const [recommendations, setRecommendations] = useState([]);
  const [aiEngine, setAiEngine] = useState('');
  const [mentorships, setMentorships] = useState([]);
  const [requestMentor, setRequestMentor] = useState(null);
  const [topic, setTopic] = useState('');
  const [goalDescription, setGoalDescription] = useState('');
  const [preferredSlot, setPreferredSlot] = useState('Saturdays, 5:00 PM IST');
  const [editNotesItem, setEditNotesItem] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [meetingLinkDraft, setMeetingLinkDraft] = useState('');
  const [toast, setToast] = useState('');

  async function loadAll() {
    const [recRes, listRes] = await Promise.all([
      apiFetch('/mentorship/recommendations'),
      apiFetch('/mentorship'),
    ]);
    setRecommendations(recRes.recommendations || []);
    setAiEngine(recRes.aiEngine || '');
    setMentorships(listRes.mentorships || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function submitMentorshipRequest(e) {
    e.preventDefault();
    try {
      await apiFetch('/mentorship', {
        method: 'POST',
        body: {
          mentorId: requestMentor.id,
          topic,
          goalDescription,
          preferredSlot,
        },
      });
      setToast(`Mentorship request sent to ${requestMentor.name}!`);
      setRequestMentor(null);
      setTopic('');
      setGoalDescription('');
      await loadAll();
    } catch (err) {
      setToast(err.message);
    }
  }

  async function updateMentorship(id, payload) {
    try {
      await apiFetch(`/mentorship/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      setToast('Mentorship updated successfully.');
      await loadAll();
      return true;
    } catch (err) {
      setToast(err.message);
      return false;
    }
  }

  async function saveNotesAndLink(e) {
    e.preventDefault();
    if (!editNotesItem) return;
    const ok = await updateMentorship(editNotesItem.id, {
      mentorNotes: notesDraft,
      meetingLink: meetingLinkDraft,
    });
    if (ok) {
      setEditNotesItem(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">AI Mentorship Matching &amp; Lifecycle</h2>
          <p className="text-xs text-slate-500">
            Powered by Hybrid Rule-Based + TF-IDF Cosine Similarity ({aiEngine || 'ML Engine'}).
          </p>
        </div>
        <div className="flex rounded-xl bg-white border border-slate-200 p-1 text-xs font-semibold">
          <button
            onClick={() => setTab('discover')}
            className={`px-3.5 py-1.5 rounded-lg ${tab === 'discover' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
          >
            AI Mentor Matches ({recommendations.length})
          </button>
          <button
            onClick={() => setTab('requests')}
            className={`px-3.5 py-1.5 rounded-lg ${tab === 'requests' ? 'bg-navy-900 text-white' : 'text-slate-600'}`}
          >
            My Mentorships ({mentorships.length})
          </button>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-3 bg-white rounded-2xl border border-slate-200 p-4 text-xs">
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-navy-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            1
          </span>
          <div>
            <div className="font-semibold text-slate-900">Request AI Match</div>
            <div className="text-slate-500">Pick a mentor, share your topic, goal &amp; preferred time slot.</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-sky-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <div>
            <div className="font-semibold text-slate-900">Mentor Accepts &amp; Guides</div>
            <div className="text-slate-500">Alumni share meeting links, action notes &amp; log sessions.</div>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            3
          </span>
          <div>
            <div className="font-semibold text-slate-900">Talk 1-on-1 in Messages</div>
            <div className="text-slate-500">Once accepted, click Message on your active mentorship to chat 1-on-1.</div>
          </div>
        </div>
      </div>

      {tab === 'discover' ? (
        <div className="grid md:grid-cols-2 gap-5">
          {recommendations.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-800 font-bold text-sm flex items-center justify-center">
                      {m.avatarInitials}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{m.name}</h3>
                      <p className="text-xs text-slate-500">
                        {m.jobTitle} @ {m.company} • Batch {m.graduationYear}
                      </p>
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold inline-flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" />
                    {m.matchScore}% Match
                  </div>
                </div>

                <p className="text-xs text-slate-600 mt-3 leading-relaxed">{m.bio}</p>

                <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Why AI Recommended {m.name.split(' ')[0]}
                  </div>
                  {(m.matchReasons || []).map((r, i) => (
                    <div key={i} className="text-xs text-slate-700">• {r}</div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  {(m.matchedSkills || []).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                      ✓ {sk}
                    </span>
                  ))}
                  {(m.growthSkills || []).map((sk) => (
                    <span key={sk} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]">
                      + {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">{m.experienceYears}+ yrs industry exp</span>
                <div className="flex items-center gap-2">
                  {user?.role === 'student' ? (
                    m.existingStatus ? (
                      <>
                        {isActiveMentorship(m.existingStatus) && m.id !== user?.id && (
                          <button
                            onClick={() => navigate(`/messages?peer=${m.id}`)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            Message
                          </button>
                        )}
                        <StatusPill status={m.existingStatus} />
                      </>
                    ) : (
                      <button
                        onClick={() => {
                          setRequestMentor(m);
                          setTopic(`Career Roadmap in ${m.industry || 'Software Engineering'}`);
                        }}
                        className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Request Mentorship
                      </button>
                    )
                  ) : (
                    <span className="text-xs text-slate-400">Verified Mentor</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {mentorships.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              No mentorship records found yet.
            </div>
          ) : (
            mentorships.map((m) => {
              const isMentorUser = String(m.mentorId?.id) === String(user?.id);
              const peer = isMentorUser ? m.studentId : m.mentorId;
              const canMessagePeer = isActiveMentorship(m.status) && peer?.id && String(peer.id) !== String(user?.id);
              const canManageNotes = isMentorUser;
              const hasFooterActions = canMessagePeer || (canManageNotes && m.status !== 'declined') || (canManageNotes && m.status === 'pending');

              return (
                <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900">{m.topic}</h3>
                        <span className="text-xs font-bold text-sky-700">({m.aiMatchScore}% AI Match)</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Student: <strong>{m.studentId?.name}</strong> • Mentor: <strong>{m.mentorId?.name}</strong> ({m.mentorId?.company})
                      </p>
                    </div>
                    <StatusPill status={m.status} />
                  </div>

                  <p className="text-xs text-slate-600">{m.goalDescription}</p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>
                      Preferred Slot: <strong>{m.preferredSlot}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Sessions Completed: <strong>{m.sessionsCompleted}</strong>
                    </span>
                    {isSafeHttpUrl(m.meetingLink) && (
                      <a
                        href={m.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold hover:bg-emerald-100 transition"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Join Session Link
                      </a>
                    )}
                  </div>
                  {m.mentorNotes && (
                    <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900">
                      <strong>Mentor Notes:</strong> {m.mentorNotes}
                    </div>
                  )}

                  {hasFooterActions && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                      {canMessagePeer && (
                        <button
                          onClick={() => navigate(`/messages?peer=${peer.id}`)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          {isMentorUser ? 'Message Student' : 'Message Mentor'}
                        </button>
                      )}

                      {canManageNotes && m.status === 'pending' && (
                        <>
                          <button
                            onClick={() => updateMentorship(m.id, { status: 'accepted' })}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Accept Request
                          </button>
                          <button
                            onClick={() => updateMentorship(m.id, { status: 'declined' })}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {canManageNotes && ['accepted', 'active'].includes(m.status) && (
                        <>
                          <button
                            onClick={() =>
                              updateMentorship(m.id, {
                                status: 'active',
                                sessionsCompleted: (m.sessionsCompleted || 0) + 1,
                              })
                            }
                            className="px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                          >
                            + Log Completed Session
                          </button>
                          <button
                            onClick={() => updateMentorship(m.id, { status: 'completed' })}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                          >
                            Mark Completed
                          </button>
                        </>
                      )}
                      {canManageNotes && m.status !== 'declined' && (
                        <button
                          onClick={() => {
                            setEditNotesItem(m);
                            setNotesDraft(m.mentorNotes || '');
                            setMeetingLinkDraft(m.meetingLink || '');
                          }}
                          className="px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100 text-sky-800 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3 h-3" />
                          {m.mentorNotes || m.meetingLink ? 'Edit Notes / Link' : 'Add Notes / Meeting Link'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      <Modal
        open={Boolean(requestMentor)}
        onClose={() => setRequestMentor(null)}
        title={`Request Mentorship: ${requestMentor?.name || ''}`}
        subtitle={`${requestMentor?.jobTitle || ''} @ ${requestMentor?.company || ''} • ${requestMentor?.matchScore || 0}% AI Match`}
      >
        <form onSubmit={submitMentorshipRequest} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mentorship Topic</label>
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Time Slot</label>
            <input
              value={preferredSlot}
              onChange={(e) => setPreferredSlot(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Goals &amp; Context</label>
            <textarea
              required
              rows={3}
              value={goalDescription}
              onChange={(e) => setGoalDescription(e.target.value)}
              placeholder="Share what guidance you're seeking (resume review, mock interview, architecture advice)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRequestMentor(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Send Request
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editNotesItem)}
        onClose={() => setEditNotesItem(null)}
        title={`Mentor Notes & Session Link`}
        subtitle={`${editNotesItem?.studentId?.name || ''} • ${editNotesItem?.topic || ''}`}
      >
        <form onSubmit={saveNotesAndLink} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Link (Google Meet / Zoom / Calendly)</label>
            <input
              type="url"
              value={meetingLinkDraft}
              onChange={(e) => setMeetingLinkDraft(e.target.value)}
              placeholder="https://meet.google.com/..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Mentor Notes &amp; Guidance</label>
            <textarea
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              placeholder="Share session feedback, resources, or next action items..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditNotesItem(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Save Notes &amp; Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
