import { Building2, CheckCircle2, GraduationCap, MessageSquare, Search, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';

export function DirectoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [role, setRole] = useState('alumni');
  const [search, setSearch] = useState('');
  const [onlyMentors, setOnlyMentors] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  async function loadDirectory() {
    const params = new URLSearchParams({
      role,
      search,
      availableForMentorship: onlyMentors ? 'true' : '',
    });
    const data = await apiFetch(`/users/directory?${params.toString()}`);
    setUsers(data.users || []);
  }

  useEffect(() => {
    loadDirectory();
  }, [role, onlyMentors]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Centralized Alumni &amp; Network Directory</h2>
        <p className="text-xs text-slate-500">
          Verified directory replacing fragmented spreadsheets — search by company, batch, department, or skill.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadDirectory();
        }}
        className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center gap-3"
      >
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, Google, Stripe, Cloud, React..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
        >
          <option value="alumni">Verified Alumni</option>
          <option value="student">Students</option>
          <option value="all">All Verified Members</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 px-2">
          <input
            type="checkbox"
            checked={onlyMentors}
            onChange={(e) => setOnlyMentors(e.target.checked)}
            className="rounded border-slate-300"
          />
          Mentorship Available
        </label>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
        >
          Filter
        </button>
      </form>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {users.map((member) => (
          <div
            key={member.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-navy-900 text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {member.avatarInitials}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      {member.name}
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    </h3>
                    <p className="text-xs text-slate-500 capitalize">
                      {member.role} • Batch {member.graduationYear}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-600">
                {member.company && (
                  <div className="flex items-center gap-1.5 font-medium text-slate-800">
                    <Building2 className="w-3.5 h-3.5 text-sky-600" />
                    <span>
                      {member.jobTitle} @ {member.company}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                  <span>{member.department}</span>
                </div>
              </div>

              <p className="text-xs text-slate-500 mt-2.5 line-clamp-2">{member.bio}</p>

              <div className="flex flex-wrap gap-1.5 mt-3">
                {(member.skills || []).slice(0, 5).map((sk) => (
                  <span
                    key={sk}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                onClick={() => setSelectedUser(member)}
                className="text-xs font-semibold text-slate-700 hover:text-navy-900"
              >
                View Profile
              </button>
              <div className="flex items-center gap-2">
                {member.id !== user?.id && (
                  <button
                    onClick={() => navigate(`/messages?peer=${member.id}`)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Message
                  </button>
                )}
                {user?.role === 'student' && member.role === 'alumni' && member.isAvailableForMentorship && (
                  <button
                    onClick={() => navigate('/mentorship')}
                    className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Mentor
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.name || ''}
        subtitle={`${selectedUser?.jobTitle || selectedUser?.role || ''} ${selectedUser?.company ? `@ ${selectedUser.company}` : ''}`}
      >
        {selectedUser && (
          <div className="space-y-4 text-xs text-slate-700">
            <p className="leading-relaxed text-sm text-slate-600">{selectedUser.bio || 'Verified member of AluminiConnect.'}</p>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div><strong>Department:</strong> {selectedUser.department}</div>
              <div><strong>Batch:</strong> {selectedUser.graduationYear}</div>
              <div><strong>Location:</strong> {selectedUser.location || 'India'}</div>
              <div><strong>Industry:</strong> {selectedUser.industry || 'Technology'}</div>
            </div>
            <div>
              <strong className="block mb-1.5">Skills &amp; Expertise</strong>
              <div className="flex flex-wrap gap-1.5">
                {(selectedUser.skills || []).map((sk) => (
                  <span key={sk} className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-medium">
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
