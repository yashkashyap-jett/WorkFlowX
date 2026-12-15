export default function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500" role="status">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-700" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

