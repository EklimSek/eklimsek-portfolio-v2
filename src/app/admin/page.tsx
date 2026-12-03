import Link from "next/link";
import { requireAdmin } from "@/lib/auth/admin-session";
import { config } from "@/lib/config";
import { listConversations } from "@/lib/traces/queries";
import Flags from "./_components/Flags";
import { formatTime } from "./_components/format";

// Checks the session and queries the DB before rendering, so it blocks on the server.
// The layout's `instant = false` doesn't cover navigations within /admin.
export const instant = false;

export default async function AdminHome() {
  await requireAdmin();
  const conversations = await listConversations();

  return (
    <main>
      <p className="mb-6 font-mono text-xs text-muted">
        {conversations.length} conversations · newest first · traces older than{" "}
        {config.traces.retentionDays} days are deleted automatically
      </p>

      {conversations.length === 0 ? (
        <p className="text-muted">No chats recorded yet. Ask the chatbot something, then refresh.</p>
      ) : (
        <ul className="divide-y-2 divide-line border-2 border-line bg-panel">
          {conversations.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/conversations/${c.id}`}
                className="flex flex-col gap-1.5 px-4 py-3 hover:bg-line/40 sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="shrink-0 font-mono text-xs text-muted sm:w-36">{formatTime(c.lastAt)}</span>
                <span className="min-w-0 flex-1 truncate">{c.firstQuestion}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <Flags flags={c.flags} />
                  <span className="font-mono text-xs text-muted">
                    {c.turns} {c.turns === 1 ? "turn" : "turns"} · {c.lang}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
