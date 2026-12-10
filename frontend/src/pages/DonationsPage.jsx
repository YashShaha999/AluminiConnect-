import {
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  Lock,
  Plus,
  Receipt,
  Settings2,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Modal } from '../components/Modal';
import { StatusPill } from '../components/StatusPill';

export function DonationsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [campaigns, setCampaigns] = useState([]);
  const [recentDonations, setRecentDonations] = useState([]);
  const [myDonations, setMyDonations] = useState([]);
  const [ledgerDonations, setLedgerDonations] = useState([]);
  const [ledgerFilter, setLedgerFilter] = useState('all');

  const [donateCampaign, setDonateCampaign] = useState(null);
  const [amount, setAmount] = useState('5000');
  const [message, setMessage] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [paymentMode, setPaymentMode] = useState('instant');
  const [paymentReference, setPaymentReference] = useState('');
  const [contribError, setContribError] = useState('');
  const [receipt, setReceipt] = useState(null);

  const [newCampaignOpen, setNewCampaignOpen] = useState(false);
  const [campForm, setCampForm] = useState({
    title: '',
    category: 'Scholarships',
    description: '',
    goalAmount: 500000,
    allowOverflow: false,
    autoCloseOnGoal: true,
  });

  const [manageCamp, setManageCamp] = useState(null);
  const [manageForm, setManageForm] = useState({
    status: 'active',
    goalAmount: 500000,
    allowOverflow: false,
    autoCloseOnGoal: true,
  });
  const [manageError, setManageError] = useState('');
  const [deleteCampTarget, setDeleteCampTarget] = useState(null);
  const [deletingCamp, setDeletingCamp] = useState(false);
  const [adminToast, setAdminToast] = useState('');
  const [adminError, setAdminError] = useState('');

  async function loadAll(filterStatus = ledgerFilter) {
    const requests = [apiFetch('/donations/campaigns'), apiFetch('/donations/mine')];
    if (isAdmin) {
      requests.push(apiFetch(`/donations/ledger?paymentStatus=${filterStatus}`));
    }
    const [campRes, mineRes, ledgerRes] = await Promise.all(requests);
    setCampaigns(campRes.campaigns || []);
    setRecentDonations(campRes.recentDonations || []);
    setMyDonations(mineRes.donations || []);
    if (ledgerRes) {
      setLedgerDonations(ledgerRes.donations || []);
    }
  }

  useEffect(() => {
    loadAll();
  }, [ledgerFilter]);

  async function handleContribute(e) {
    e.preventDefault();
    setContribError('');
    try {
      const res = await apiFetch('/donations/contribute', {
        method: 'POST',
        body: {
          campaignId: donateCampaign.id,
          amount: Number(amount),
          message,
          isAnonymous,
          paymentMode,
          paymentReference,
        },
      });
      setDonateCampaign(null);
      setReceipt(res.donation);
      setMessage('');
      setPaymentReference('');
      setPaymentMode('instant');
      await loadAll();
    } catch (err) {
      setContribError(err.message);
    }
  }

  async function handleCreateCampaign(e) {
    e.preventDefault();
    setAdminError('');
    try {
      await apiFetch('/donations/campaigns', { method: 'POST', body: campForm });
      setNewCampaignOpen(false);
      setCampForm({
        title: '',
        category: 'Scholarships',
        description: '',
        goalAmount: 500000,
        allowOverflow: false,
        autoCloseOnGoal: true,
      });
      setAdminToast('Campaign launched successfully.');
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    }
  }

  async function confirmDeleteCampaign() {
    if (!deleteCampTarget || deletingCamp) return;
    setDeletingCamp(true);
    setAdminError('');
    setAdminToast('');
    try {
      await apiFetch(`/donations/campaigns/${deleteCampTarget.id}`, { method: 'DELETE' });
      setAdminToast(`Removed fund "${deleteCampTarget.title}".`);
      setDeleteCampTarget(null);
      setManageCamp(null);
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setDeletingCamp(false);
    }
  }

  async function handleQuickToggleStatus(camp) {
    setAdminError('');
    setAdminToast('');
    const nextStatus = camp.status === 'active' ? 'closed' : 'active';
    try {
      await apiFetch(`/donations/campaigns/${camp.id}`, {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      setAdminToast(`"${camp.title}" marked ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    }
  }

  async function confirmDeleteCampaign() {
    if (!deleteCampTarget || deletingCamp) return;
    setDeletingCamp(true);
    setAdminError('');
    setAdminToast('');
    try {
      await apiFetch(`/donations/campaigns/${deleteCampTarget.id}`, { method: 'DELETE' });
      setAdminToast(`Removed fund "${deleteCampTarget.title}".`);
      setDeleteCampTarget(null);
      setManageCamp(null);
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setDeletingCamp(false);
    }
  }

  async function handleSaveManage(e) {
    e.preventDefault();
    if (!manageCamp) return;
    setManageError('');
    try {
      await apiFetch(`/donations/campaigns/${manageCamp.id}`, {
        method: 'PATCH',
        body: {
          status: manageForm.status,
          goalAmount: Number(manageForm.goalAmount),
          allowOverflow: manageForm.allowOverflow,
          autoCloseOnGoal: manageForm.autoCloseOnGoal,
        },
      });
      setAdminToast(`Updated settings for "${manageCamp.title}".`);
      setManageCamp(null);
      await loadAll();
    } catch (err) {
      setManageError(err.message);
    }
  }

  async function handlePaymentDecision(donationId, paymentStatus, adminNotes = '') {
    setAdminError('');
    setAdminToast('');
    try {
      await apiFetch(`/donations/${donationId}/payment`, {
        method: 'PATCH',
        body: { paymentStatus, adminNotes },
      });
      setAdminToast(`Donation payment status updated to "${paymentStatus}".`);
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    }
  }

  async function confirmDeleteCampaign() {
    if (!deleteCampTarget || deletingCamp) return;
    setDeletingCamp(true);
    setAdminError('');
    setAdminToast('');
    try {
      await apiFetch(`/donations/campaigns/${deleteCampTarget.id}`, { method: 'DELETE' });
      setAdminToast(`Removed fund "${deleteCampTarget.title}".`);
      setDeleteCampTarget(null);
      setManageCamp(null);
      await loadAll();
    } catch (err) {
      setAdminError(err.message);
    } finally {
      setDeletingCamp(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Institutional Giving &amp; Scholarship Funds</h2>
          <p className="text-xs text-slate-500">
            Support student scholarships, campus innovation labs, and emergency grants with instant receipts.
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setNewCampaignOpen(true)}
            className="px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Launch Campaign
          </button>
        )}
      </div>

      {adminToast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{adminToast}</span>
          </div>
          <button onClick={() => setAdminToast('')} className="text-emerald-700 font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {adminError && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{adminError}</span>
          </div>
          <button onClick={() => setAdminError('')} className="text-rose-700 font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {receipt && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between gap-4 ${
            receipt.paymentStatus === 'pending'
              ? 'bg-amber-50 border-amber-200'
              : 'bg-emerald-50 border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 ${
                receipt.paymentStatus === 'pending' ? 'text-amber-600' : 'text-emerald-600'
              }`}
            />
            <div className={`text-xs ${receipt.paymentStatus === 'pending' ? 'text-amber-900' : 'text-emerald-900'}`}>
              <div className="font-bold">
                {receipt.paymentStatus === 'pending'
                  ? 'Pledge recorded — awaiting payment verification!'
                  : 'Thank you for your contribution!'}
              </div>
              <div>
                Receipt <strong>{receipt.receiptCode}</strong> • ₹{Number(receipt.amount).toLocaleString('en-IN')} to{' '}
                {receipt.campaignId?.title}
              </div>
            </div>
          </div>
          <button onClick={() => setReceipt(null)} className="text-xs font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Campaigns */}
      {campaigns.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-400">
          No fundraising campaigns available right now.
        </div>
      ) : (
        <div className="grid md:grid-cols-3 gap-5">
          {campaigns.map((camp) => {
          const isActive = camp.status === 'active';
          return (
            <div key={camp.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                    {camp.category}
                  </span>
                  <StatusPill status={camp.status || 'active'} />
                </div>

                <h3 className="font-bold text-slate-900 mt-3">{camp.title}</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{camp.description}</p>

                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-900">₹{Number(camp.raisedAmount).toLocaleString('en-IN')} raised</span>
                    <span className="text-slate-500">Goal ₹{Number(camp.goalAmount).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${camp.overflowAmount > 0 ? 'bg-sky-600' : 'bg-emerald-600'}`}
                      style={{ width: `${camp.progressPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                    <span>
                      {camp.progressPct}% funded • {camp.donorCount} donor(s)
                    </span>
                    {camp.overflowAmount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 font-semibold">
                        +₹{Number(camp.overflowAmount).toLocaleString('en-IN')} overflow
                      </span>
                    )}
                    {camp.pendingCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                        {camp.pendingCount} pending (₹{Number(camp.pendingAmount).toLocaleString('en-IN')})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {isActive ? (
                  <button
                    onClick={() => {
                      setContribError('');
                      setDonateCampaign(camp);
                    }}
                    className="w-full py-2.5 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <HeartHandshake className="w-4 h-4" />
                    Contribute Now
                  </button>
                ) : (
                  <button
                    disabled
                    className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {camp.status === 'completed' ? 'Goal Completed' : 'Fund Closed'}
                  </button>
                )}

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleQuickToggleStatus(camp)}
                      className={`flex-1 py-1.5 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 ${
                        isActive
                          ? 'border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100'
                          : 'border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {isActive ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      {isActive ? 'Close' : 'Reopen'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManageError('');
                        setManageCamp(camp);
                        setManageForm({
                          status: camp.status || 'active',
                          goalAmount: camp.goalAmount,
                          allowOverflow: Boolean(camp.allowOverflow),
                          autoCloseOnGoal: camp.autoCloseOnGoal !== false,
                        });
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <Settings2 className="w-3 h-3" />
                      Manage
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCampTarget(camp)}
                      title={`Remove ${camp.title}`}
                      className="py-1.5 px-2.5 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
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

      {/* Donor Wall & My Contributions */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-bold text-slate-900">Recent Verified Supporters</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {recentDonations.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No verified contributions yet.</p>
            ) : (
              recentDonations.map((d) => (
                <div key={d.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{d.donorId?.name}</div>
                    <div className="text-xs text-slate-500">
                      {d.campaignId?.title} {d.message ? `• "${d.message}"` : ''}
                    </div>
                  </div>
                  <span className="font-bold text-sm text-emerald-700 shrink-0">
                    ₹{Number(d.amount).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="font-bold text-slate-900">My Contribution Receipts</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {myDonations.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">You have not made any donations yet.</p>
            ) : (
              myDonations.map((d) => (
                <div key={d.id} className="px-6 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Receipt className="w-4 h-4 text-sky-600 shrink-0" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">{d.receiptCode}</span>
                        <StatusPill status={d.paymentStatus || 'paid'} />
                      </div>
                      <div className="text-xs text-slate-500">{d.campaignId?.title}</div>
                      {d.adminNotes && <div className="text-[11px] text-rose-600 mt-0.5">{d.adminNotes}</div>}
                    </div>
                  </div>
                  <span className="font-bold text-xs text-slate-900 shrink-0">
                    ₹{Number(d.amount).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Admin Payment Reconciliation Ledger */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">Admin Payment Reconciliation Ledger</h3>
              <p className="text-xs text-slate-500">
                Verify pending pledges, mark unpaid/bounced payments as failed or cancelled (only paid donations count toward raised totals).
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['all', 'pending', 'paid', 'failed', 'cancelled'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setLedgerFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize border ${
                    ledgerFilter === st
                      ? 'bg-navy-900 text-white border-navy-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {ledgerDonations.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No contributions match this filter.</p>
            ) : (
              ledgerDonations.map((d) => {
                const status = d.paymentStatus || 'paid';
                return (
                  <div key={d.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{d.donorId?.name || 'Donor'}</span>
                        <span className="text-xs text-slate-500">({d.receiptCode})</span>
                        <StatusPill status={status} />
                      </div>
                      <div className="text-xs text-slate-600">
                        Campaign: <strong>{d.campaignId?.title}</strong> • Amount:{' '}
                        <strong>₹{Number(d.amount).toLocaleString('en-IN')}</strong>
                        {d.paymentReference ? ` • Ref: ${d.paymentReference}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => handlePaymentDecision(d.id, 'paid')}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Mark Paid
                        </button>
                      )}
                      {status !== 'failed' && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePaymentDecision(d.id, 'failed', 'Marked unpaid / payment not received by Admin')
                          }
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold"
                        >
                          Mark Unpaid
                        </button>
                      )}
                      {status !== 'cancelled' && status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => handlePaymentDecision(d.id, 'cancelled', 'Pledge cancelled by Admin')}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Contribute Modal */}
      <Modal
        open={Boolean(donateCampaign)}
        onClose={() => setDonateCampaign(null)}
        title={`Support: ${donateCampaign?.title || ''}`}
      >
        <form onSubmit={handleContribute} className="space-y-4">
          {contribError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {contribError}
            </div>
          )}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            {donateCampaign?.allowOverflow ? (
              <span>
                Stretch funding is enabled — contributions beyond the ₹
                {Number(donateCampaign.goalAmount).toLocaleString('en-IN')} goal support extra grants.
              </span>
            ) : (
              <span>
                Remaining to goal:{' '}
                <strong>
                  ₹{Number(donateCampaign?.remainingAmount || 0).toLocaleString('en-IN')}
                </strong>{' '}
                (Goal capped at ₹{Number(donateCampaign?.goalAmount || 0).toLocaleString('en-IN')})
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {[1000, 5000, 10000, 25000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  Number(amount) === preset ? 'bg-navy-900 text-white border-navy-900' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                ₹{preset.toLocaleString('en-IN')}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (INR)</label>
            <input
              type="number"
              min={1}
              max={!donateCampaign?.allowOverflow ? donateCampaign?.remainingAmount || undefined : undefined}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Option</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            >
              <option value="instant">Pay Now (Instant Verified Receipt)</option>
              <option value="pledge">Pledge / Pay Later (Pending Admin Verification)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Payment / UPI Reference (Optional)
            </label>
            <input
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. UPI-43219876"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dedication / Message (Optional)</label>
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Best wishes to the graduating batch!"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
            Keep my name anonymous on the public Donor Wall
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDonateCampaign(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
              {paymentMode === 'pledge' ? 'Record Pledge' : 'Confirm Contribution'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Manage Goal / Overflow Modal */}
      <Modal
        open={Boolean(manageCamp)}
        onClose={() => setManageCamp(null)}
        title={`Manage Fund: ${manageCamp?.title || ''}`}
        subtitle={`Currently raised: ₹${Number(manageCamp?.raisedAmount || 0).toLocaleString('en-IN')}`}
      >
        <form onSubmit={handleSaveManage} className="space-y-4">
          {manageError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {manageError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fund Status</label>
              <select
                value={manageForm.status}
                onChange={(e) => setManageForm({ ...manageForm, status: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="active">Active (Accepting Donations)</option>
                <option value="closed">Closed (Paused by Admin)</option>
                <option value="completed">Completed (Goal Reached)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Goal Amount (INR)</label>
              <input
                type="number"
                min={1}
                required
                value={manageForm.goalAmount}
                onChange={(e) => setManageForm({ ...manageForm, goalAmount: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={manageForm.allowOverflow}
              onChange={(e) => setManageForm({ ...manageForm, allowOverflow: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              <strong>Allow Overflow Beyond Goal</strong> — keep accepting contributions even after raised amount hits
              100% of goal.
            </span>
          </label>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={manageForm.autoCloseOnGoal}
              onChange={(e) => setManageForm({ ...manageForm, autoCloseOnGoal: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              <strong>Auto-Complete at 100%</strong> — automatically mark campaign completed once goal is met (when
              overflow is disabled).
            </span>
          </label>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDeleteCampTarget(manageCamp)}
              className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove Fund
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setManageCamp(null)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
                Save Fund Settings
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Admin Delete Campaign Confirmation Modal */}
      <Modal
        open={Boolean(deleteCampTarget)}
        onClose={() => !deletingCamp && setDeleteCampTarget(null)}
        title="Remove Fund Completely"
        subtitle={deleteCampTarget?.title || ''}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to permanently remove <strong>{deleteCampTarget?.title}</strong> and its{' '}
            {deleteCampTarget?.donorCount || 0} recorded contribution(s) from `/donations`? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={deletingCamp}
              onClick={() => setDeleteCampTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingCamp}
              onClick={confirmDeleteCampaign}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {deletingCamp ? 'Removing...' : 'Yes, Remove Fund'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Admin Launch Campaign Modal */}
      <Modal open={newCampaignOpen} onClose={() => setNewCampaignOpen(false)} title="Launch Fundraising Campaign">
        <form onSubmit={handleCreateCampaign} className="space-y-3.5">
          <input
            required
            placeholder="Campaign Title"
            value={campForm.title}
            onChange={(e) => setCampForm({ ...campForm, title: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Category"
              value={campForm.category}
              onChange={(e) => setCampForm({ ...campForm, category: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              min={1}
              required
              value={campForm.goalAmount}
              onChange={(e) => setCampForm({ ...campForm, goalAmount: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <textarea
            required
            rows={3}
            placeholder="Campaign impact & purpose..."
            value={campForm.description}
            onChange={(e) => setCampForm({ ...campForm, description: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={campForm.allowOverflow}
              onChange={(e) => setCampForm({ ...campForm, allowOverflow: e.target.checked })}
            />
            Allow stretch contributions beyond goal amount
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNewCampaignOpen(false)} className="px-4 py-2 rounded-xl border text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold">
              Create Campaign
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
