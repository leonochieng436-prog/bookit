export default function AdminLoading() {
  return <div role="status" aria-live="polite" className="animate-pulse space-y-4">
    <div className="h-9 w-56 rounded bg-slate-200" />
    <div className="h-12 rounded-xl bg-slate-200" />
    <div className="h-72 rounded-xl bg-slate-200" />
    <span className="sr-only">Loading platform administration…</span>
  </div>;
}
