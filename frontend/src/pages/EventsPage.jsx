import { CalendarDays, CheckCircle2, MapPin, Plus, Settings2, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

export function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: 'Tech Talk',
    description: '',
    eventDate: '2027-01-18',
    eventTime: '6:00 PM IST',
    location: 'Main Auditorium / Zoom',
    mode: 'Hybrid',
    capacity: 150,
  });

  const [manageEvent, setManageEvent] = useState(null);
  const [manageForm, setManageForm] = useState({
    status: 'upcoming',
    capacity: 150,
    eventDate: '',
    eventTime: '',
    location: '',
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canCreate = ['admin', 'alumni'].includes(user?.role);

  async function loadEvents() {
    const params = new URLSearchParams({ category });
    const data = await apiFetch(`/events?${params.toString()}`);
    setEvents(data.events || []);
  }

  useEffect(() => {
    loadEvents();
  }, [category]);

  async function handleRsvp(eventId, status) {
    setErrorMsg('');
    try {
      await apiFetch(`/events/${eventId}/rsvp`, {
        method: 'POST',
        body: { status },
      });
      setToast(status === 'cancel' ? 'RSVP cancelled.' : `RSVP updated to "${status}"!`);
      await loadEvents();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleCreateEvent(e) {
    e.preventDefault();
    setErrorMsg('');
    try {
      await apiFetch('/events', { method: 'POST', body: form });
      setToast(`Created event "${form.title}"!`);
      setCreateOpen(false);
      setForm({ ...form, title: '', description: '' });
      await loadEvents();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveManage(e) {
    e.preventDefault();
    if (!manageEvent) return;
    setErrorMsg('');
    try {
      await apiFetch(`/events/${manageEvent.id}`, {
        method: 'PATCH',
        body: {
          status: manageForm.status,
          capacity: Number(manageForm.capacity),
          eventDate: manageForm.eventDate,
          eventTime: manageForm.eventTime,
          location: manageForm.location,
        },
      });
      setToast(`Updated "${manageEvent.title}".`);
      setManageEvent(null);
      await loadEvents();
    } catch (err) {
      setErrorMsg(err.message);
    }
  }

  async function confirmDeleteEvent() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      await apiFetch(`/events/${deleteTarget.id}`, { method: 'DELETE' });
      setToast(`Removed "${deleteTarget.title}".`);
      setDeleteTarget(null);
      setManageEvent(null);
      await loadEvents();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Institutional Events &amp; Alumni Workshops</h2>
          <p className="text-xs text-slate-500">
            RSVP to reunions, career fairs, and live alumni technical masterclasses.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
          >
            <option value="all">All Categories</option>
            <option value="Alumni Reunion">Alumni Reunion</option>
            <option value="Workshop">Workshop</option>
            <option value="Career Fair">Career Fair</option>
            <option value="Tech Talk">Tech Talk</option>
            <option value="Networking">Networking</option>
          </select>

          {canCreate && (
            <button
              onClick={() => setCreateOpen(true)}
              className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Create Event
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button onClick={() => setToast('')} className="text-emerald-700 font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-rose-700 font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
          No events found in this category.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((ev) => {
            const pct = Math.min(100, Math.round((ev.rsvpCount / Math.max(1, ev.capacity)) * 100));
            const isFull = ev.isFull ?? ev.rsvpCount >= ev.capacity;
            const isManager =
              user?.role === 'admin' ||
              (user?.role === 'alumni' && String(ev.createdBy?.id || '') === String(user?.id));

            return (
              <div key={ev.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                      {ev.category}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isFull && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                          Full
                        </span>
                      )}
                      {ev.status !== 'upcoming' && <StatusPill status={ev.status} />}
                      {ev.myRsvpStatus && <StatusPill status={ev.myRsvpStatus} />}
                    </div>
                  </div>
                  <h3 className="font-bold text-slate-900 mt-3">{ev.title}</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{ev.description}</p>

                  <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <CalendarDays className="w-3.5 h-3.5 text-sky-600" />
                      <span>{ev.eventDate} • {ev.eventTime}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-sky-600" />
                      <span>{ev.location} ({ev.mode})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="w-3.5 h-3.5 text-sky-600" />
                      <span>{ev.rsvpCount} / {ev.capacity} registered</span>
                    </div>
                  </div>

                  <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isFull ? 'bg-rose-500' : 'bg-sky-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-2">
                    {ev.myRsvpStatus === 'going' ? (
                      <button
                        onClick={() => handleRsvp(ev.id, 'cancel')}
                        className="w-full py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        Cancel RSVP
                      </button>
                    ) : ev.status !== 'upcoming' ? (
                      <button
                        disabled
                        className="w-full py-2 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold cursor-not-allowed capitalize"
                      >
                        Event {ev.status}
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={isFull}
                          onClick={() => handleRsvp(ev.id, 'going')}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold ${
                            isFull
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-navy-900 hover:bg-navy-800 text-white'
                          }`}
                        >
                          {isFull ? 'Seats Full' : 'RSVP Going'}
                        </button>
                        <button
                          onClick={() => handleRsvp(ev.id, 'interested')}
                          className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                        >
                          Interested
                        </button>
                      </>
                    )}
                  </div>

                  {isManager && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setManageEvent(ev);
                          setManageForm({
                            status: ev.status || 'upcoming',
                            capacity: ev.capacity || 150,
                            eventDate: ev.eventDate || '',
                            eventTime: ev.eventTime || '',
                            location: ev.location || '',
                          });
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Settings2 className="w-3 h-3" />
                        Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        title={`Remove ${ev.title}`}
                        className="flex-1 py-1.5 px-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Event Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Institutional Event">
        <form onSubmit={handleCreateEvent} className="space-y-3.5">
          <input
            required
            placeholder="Event Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="Tech Talk">Tech Talk</option>
              <option value="Workshop">Workshop</option>
              <option value="Alumni Reunion">Alumni Reunion</option>
              <option value="Career Fair">Career Fair</option>
              <option value="Networking">Networking</option>
            </select>
            <select
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="Hybrid">Hybrid</option>
              <option value="Online">Online</option>
              <option value="In-Person">In-Person</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              required
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              required
              placeholder="Time (e.g. 6:00 PM IST)"
              value={form.eventTime}
              onChange={(e) => setForm({ ...form, eventTime: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Location / Venue"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              min={1}
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <textarea
            required
            rows={3}
            placeholder="Event description & agenda..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Publish Event
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Event Modal */}
      <Modal
        open={Boolean(manageEvent)}
        onClose={() => setManageEvent(null)}
        title={`Manage: ${manageEvent?.title || ''}`}
        subtitle={`${manageEvent?.category || ''} • ${manageEvent?.rsvpCount || 0} / ${manageEvent?.capacity || 0} registered`}
      >
        <form onSubmit={handleSaveManage} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={manageForm.status}
                onChange={(e) => setManageForm({ ...manageForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Seat Capacity</label>
              <input
                type="number"
                min={1}
                required
                value={manageForm.capacity}
                onChange={(e) => setManageForm({ ...manageForm, capacity: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={manageForm.eventDate}
                onChange={(e) => setManageForm({ ...manageForm, eventDate: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
              <input
                required
                value={manageForm.eventTime}
                onChange={(e) => setManageForm({ ...manageForm, eventTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
            <input
              required
              value={manageForm.location}
              onChange={(e) => setManageForm({ ...manageForm, location: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDeleteTarget(manageEvent)}
              className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Event
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setManageEvent(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Confirm Remove Event Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Remove Event / Workshop"
        subtitle={deleteTarget?.title || ''}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to remove <strong>{deleteTarget?.title}</strong> ({deleteTarget?.category},{' '}
            {deleteTarget?.rsvpCount || 0}/{deleteTarget?.capacity || 0} registered)? This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDeleteEvent}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {deleting ? 'Removing...' : 'Yes, Remove'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
