import {
  ArrowLeft,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';

const QUICK_STARTERS = [
  'Hi! Thanks for connecting on AluminiConnect.',
  'Could we schedule a quick 15-minute chat this week?',
  'I would appreciate your feedback on my profile.',
];

function formatShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatDateLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function ConnectionBadge({ reason }) {
  if (!reason) return null;
  const isMentor = reason.includes('Mentor') || reason.includes('Mentee');
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
        isMentor
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-sky-50 text-sky-700 border-sky-200'
      }`}
    >
      {reason}
    </span>
  );
}

export function MessagesPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [activePeer, setActivePeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [filterText, setFilterText] = useState('');
  const [sidebarTab, setSidebarTab] = useState('chats');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const messagesEndRef = useRef(null);

  async function refreshThreadsOnly() {
    const data = await apiFetch('/messages/conversations');
    setConversations(data.conversations || []);
    setContacts(data.contacts || []);
    return data;
  }

  async function selectPeer(peer, { switchToChats = false } = {}) {
    if (!peer?.id) return;
    setError('');
    setActivePeer(peer);
    if (switchToChats) setSidebarTab('chats');
    try {
      const res = await apiFetch(`/messages/${peer.id}`);
      setActivePeer((prev) => ({ ...peer, ...res.peer, connectionReason: peer.connectionReason || prev?.connectionReason }));
      setMessages(res.messages || []);
      await refreshThreadsOnly();
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadInitial() {
    try {
      const data = await refreshThreadsOnly();
      const requestedPeerId = searchParams.get('peer');
      if (requestedPeerId) {
        const known =
          (data.conversations || []).find((c) => c.peerId === requestedPeerId)?.peer ||
          (data.contacts || []).find((c) => c.id === requestedPeerId);
        if (known) {
          await selectPeer(known, { switchToChats: true });
        } else {
          const res = await apiFetch(`/messages/${requestedPeerId}`);
          setActivePeer(res.peer);
          setMessages(res.messages || []);
        }
        return;
      }
      if (!activePeer && data.conversations?.length > 0) {
        await selectPeer(data.conversations[0].peer);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activePeer?.id]);

  useEffect(() => {
    if (!activePeer?.id) return;
    const timer = setInterval(async () => {
      try {
        const res = await apiFetch(`/messages/${activePeer.id}`);
        setMessages(res.messages || []);
        await refreshThreadsOnly();
      } catch {
        // ignore background poll errors
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [activePeer?.id]);

  async function handleManualRefresh() {
    setRefreshing(true);
    try {
      if (activePeer?.id) {
        const res = await apiFetch(`/messages/${activePeer.id}`);
        setMessages(res.messages || []);
      }
      await refreshThreadsOnly();
    } finally {
      setRefreshing(false);
    }
  }

  async function sendMessage(e, overrideText = null) {
    if (e) e.preventDefault();
    const content = (overrideText ?? draft).trim();
    if (!content || !activePeer || sending) return;
    setSending(true);
    setError('');
    try {
      await apiFetch(`/messages/${activePeer.id}`, {
        method: 'POST',
        body: { content },
      });
      if (!overrideText) setDraft('');
      await selectPeer(activePeer, { switchToChats: true });
      if (searchParams.get('peer')) {
        setSearchParams({}, { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  async function confirmDeleteConversation() {
    if (!deleteTarget?.peerId || deleting) return;
    const targetPeerId = String(deleteTarget.peerId);
    setDeleting(true);
    setDeleteError('');
    setError('');
    try {
      await apiFetch(`/messages/${targetPeerId}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => String(c.peerId) !== targetPeerId));
      if (String(activePeer?.id) === targetPeerId) {
        setActivePeer(null);
        setMessages([]);
      }
      setDeleteTarget(null);
      await refreshThreadsOnly();
    } catch (err) {
      setDeleteError(err.message);
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  const totalUnread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const query = filterText.trim().toLowerCase();

  const visibleConversations = conversations.filter((c) => {
    if (!query) return true;
    return (
      c.peer?.name?.toLowerCase().includes(query) ||
      c.peer?.company?.toLowerCase().includes(query) ||
      c.lastMessage?.toLowerCase().includes(query)
    );
  });

  const threadPeerIds = new Set(conversations.map((c) => c.peerId));
  const availableConnections = contacts.filter((c) => {
    if (!query) return true;
    return (
      c.name?.toLowerCase().includes(query) ||
      c.company?.toLowerCase().includes(query) ||
      c.connectionReason?.toLowerCase().includes(query)
    );
  });
  const unstartedConnectionsCount = contacts.filter((c) => !threadPeerIds.has(c.id)).length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900">Direct Messages</h2>
            {totalUnread > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-xs font-bold">
                {totalUnread} unread
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            1-on-1 conversations with your active mentorship partners and job connections.
          </p>
        </div>
        <button
          type="button"
          onClick={handleManualRefresh}
          className="self-start sm:self-auto px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-sky-600' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Two-Pane Messenger */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid md:grid-cols-12 h-[calc(100vh-12.5rem)] min-h-[520px] max-h-[700px]">
        {/* Left Sidebar */}
        <div
          className={`md:col-span-4 border-r border-slate-200 flex flex-col min-h-0 bg-white ${
            activePeer ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Tabs + Search */}
          <div className="p-3.5 border-b border-slate-100 space-y-3">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSidebarTab('chats')}
                className={`py-1.5 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 transition ${
                  sidebarTab === 'chats' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Chats ({conversations.length})
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('connections')}
                className={`py-1.5 px-2.5 rounded-lg inline-flex items-center justify-center gap-1.5 transition ${
                  sidebarTab === 'connections' ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Connections ({availableConnections.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder={sidebarTab === 'chats' ? 'Search active chats...' : 'Search connected contacts...'}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* List Content */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {sidebarTab === 'chats' ? (
              visibleConversations.length === 0 ? (
                <div className="p-6 text-center space-y-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    {query
                      ? 'No conversations match your search.'
                      : 'No messages yet. Open Connections to chat with your active mentors or job contacts.'}
                  </p>
                  {unstartedConnectionsCount > 0 && !query && (
                    <button
                      type="button"
                      onClick={() => setSidebarTab('connections')}
                      className="px-3.5 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                    >
                      View Connections ({unstartedConnectionsCount})
                    </button>
                  )}
                </div>
              ) : (
                visibleConversations.map((conv) => {
                  const selected = activePeer?.id === conv.peerId;
                  return (
                    <div
                      key={conv.peerId}
                      className={`flex items-start gap-2 px-4 py-3.5 transition ${
                        selected ? 'bg-sky-50/90 border-l-4 border-l-sky-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectPeer(conv.peer)}
                        className="flex-1 min-w-0 text-left flex items-start justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {conv.peer.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">{conv.peer.name}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {conv.peer.company ? `${conv.peer.jobTitle || conv.peer.role} @ ${conv.peer.company}` : conv.peer.role}
                            </div>
                            <div className={`text-[11px] truncate mt-1 ${conv.unreadCount > 0 ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>
                              {conv.lastMessage}
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <span className="text-[10px] text-slate-400">{formatShortTime(conv.lastMessageAt)}</span>
                          {conv.unreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-sky-600 text-white text-[10px] font-bold flex items-center justify-center">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteTarget(conv);
                        }}
                        title={`Delete conversation with ${conv.peer.name}`}
                        aria-label={`Delete conversation with ${conv.peer.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 mt-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )
            ) : availableConnections.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <UserCheck className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Only your active mentorship partners and job connections appear here so your inbox stays focused.
                </p>
                <div className="flex justify-center gap-2">
                  <Link
                    to="/mentorship"
                    className="px-3 py-1.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
                  >
                    AI Mentorship
                  </Link>
                  <Link
                    to="/jobs"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    Job Board
                  </Link>
                </div>
              </div>
            ) : (
              availableConnections.map((c) => {
                const selected = activePeer?.id === c.id;
                const hasExistingChat = threadPeerIds.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectPeer(c, { switchToChats: hasExistingChat })}
                    className={`w-full text-left px-4 py-3.5 transition flex items-center justify-between gap-2 ${
                      selected ? 'bg-sky-50/90 border-l-4 border-l-sky-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {c.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{c.name}</div>
                        <div className="text-[11px] text-slate-500 capitalize truncate">
                          {c.jobTitle || c.role} {c.company ? `@ ${c.company}` : ''}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <ConnectionBadge reason={c.connectionReason} />
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Window */}
        <div
          className={`md:col-span-8 flex flex-col min-h-0 bg-slate-50/60 ${
            activePeer ? 'flex' : 'hidden md:flex'
          }`}
        >
          {activePeer ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActivePeer(null)}
                    className="md:hidden p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="w-10 h-10 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {activePeer.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">{activePeer.name}</span>
                      <ConnectionBadge reason={activePeer.connectionReason} />
                    </div>
                    <div className="text-xs text-slate-500 capitalize truncate">
                      {activePeer.jobTitle || activePeer.role}{' '}
                      {activePeer.company ? `@ ${activePeer.company}` : ''}
                      {activePeer.department ? ` • ${activePeer.department}` : ''}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto min-h-0">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4 py-8">
                    <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 font-bold">
                      {activePeer.avatarInitials}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">Start chatting with {activePeer.name}</div>
                      <p className="text-xs text-slate-500 mt-1">
                        Send a quick greeting or pick one of the starters below.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {QUICK_STARTERS.map((starter) => (
                        <button
                          key={starter}
                          type="button"
                          onClick={() => sendMessage(null, starter)}
                          className="text-[11px] px-3 py-1.5 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-sky-400 hover:text-sky-700 transition shadow-sm"
                        >
                          {starter}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const mine = String(m.senderId) === String(user?.id);
                    const dateLabel = formatDateLabel(m.createdAt);
                    const prevDateLabel = idx > 0 ? formatDateLabel(messages[idx - 1].createdAt) : null;
                    const showDateDivider = dateLabel !== prevDateLabel;

                    return (
                      <div key={m.id}>
                        {showDateDivider && (
                          <div className="flex justify-center my-3">
                            <span className="px-3 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-500">
                              {dateLabel}
                            </span>
                          </div>
                        )}
                        <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                          <div
                            className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                              mine
                                ? 'bg-navy-900 text-white rounded-br-sm shadow-sm'
                                : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                          <span className="text-[10px] text-slate-400 mt-1 px-1">
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              <form onSubmit={sendMessage} className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5 shrink-0">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${activePeer.name}...`}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="px-4 py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 transition"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div className="text-sm font-semibold text-slate-800">Select a conversation</div>
              <p className="text-xs text-slate-500 max-w-xs">
                Choose an active chat on the left or switch to <strong>Connections</strong> to message an active mentor or job contact.
              </p>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) {
            setDeleteError('');
            setDeleteTarget(null);
          }
        }}
        title="Delete Conversation"
        subtitle={deleteTarget?.peer?.name ? `Chat with ${deleteTarget.peer.name}` : ''}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          {deleteError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {deleteError}
            </div>
          )}
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to delete all messages in your conversation with{' '}
            <strong>{deleteTarget?.peer?.name}</strong>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                setDeleteError('');
                setDeleteTarget(null);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={confirmDeleteConversation}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete Chat'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
