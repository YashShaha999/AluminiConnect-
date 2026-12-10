const STYLE_MAP = {
  submitted: 'bg-slate-100 text-slate-700 border-slate-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  shortlisted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  interview: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  accepted: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  paid: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  declined: 'bg-rose-50 text-rose-700 border-rose-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  active: 'bg-sky-50 text-sky-700 border-sky-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  open: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-200',
  flagged: 'bg-rose-50 text-rose-700 border-rose-200',
  going: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  interested: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Champion: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  'High Potential': 'bg-sky-100 text-sky-800 border-sky-200',
  Moderate: 'bg-amber-50 text-amber-700 border-amber-200',
  'Needs Re-engagement': 'bg-rose-50 text-rose-700 border-rose-200',
};

export function StatusPill({ status, className = '' }) {
  const label = String(status || '').replace(/_/g, ' ');
  const style = STYLE_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${style} ${className}`}
    >
      {label}
    </span>
  );
}
