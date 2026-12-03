// Shown instantly while an admin page checks the session and loads traces.
// Next.js wraps every /admin page in a Suspense boundary with this as the fallback,
// so navigating between admin pages never blocks on the cookie read.
export default function AdminLoading() {
  return <p className="font-mono text-sm text-muted">Loading…</p>;
}
