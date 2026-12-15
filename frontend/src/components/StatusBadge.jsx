const BADGE_STYLES = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
  admin: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  manager: 'bg-blue-50 text-blue-800 border-blue-200',
  employee: 'bg-slate-100 text-slate-700 border-slate-200',
  annual: 'bg-sky-50 text-sky-800 border-sky-200',
  sick: 'bg-purple-50 text-purple-800 border-purple-200',
  casual: 'bg-teal-50 text-teal-800 border-teal-200',
};

export default function StatusBadge({ value }) {
  const key = String(value || '').toLowerCase();
  const style = BADGE_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = key ? key.charAt(0).toUpperCase() + key.slice(1) : '—';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}
    >
      {label}
    </span>
  );
}

