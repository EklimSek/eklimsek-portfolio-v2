import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/auth/admin-session";
import { logout } from "./actions";

// Every admin page reads the session cookie, so the segment always renders at request time
// (cookies() and connection() make it dynamic). `instant = false` only opts /admin out of
// Next.js's instant-navigation checks, which don't apply to a page that must wait for the server.
export const instant = false;

// Non-admins get a 404 rendered inside this layout, so it must not reveal anything
// (no "admin" title or header) unless the visitor is logged in.
export async function generateMetadata(): Promise<Metadata> {
  const robots = { index: false, follow: false };
  return (await isAdmin()) ? { title: "Chat traces", robots } : { robots };
}

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const loggedIn = await isAdmin();

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 font-sans text-fg">
      {loggedIn && (
        <header className="mb-8 flex items-center gap-4 border-b-2 border-line pb-4">
          <Link href="/admin" className="font-display text-xl text-fg">
            chat-traces
          </Link>
          <form action={logout} className="ml-auto">
            <button className="pixel-btn border-2 border-line px-3 py-1 font-mono text-xs text-muted hover:text-fg">
              Log out
            </button>
          </form>
        </header>
      )}
      {children}
    </div>
  );
}
