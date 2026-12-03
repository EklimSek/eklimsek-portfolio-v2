import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin-session";
import { getConversation } from "@/lib/traces/queries";
import TraceTurn from "../../_components/TraceTurn";

// Checks the session and queries the DB before rendering, so it blocks on the server.
// The layout's `instant = false` doesn't cover navigations within /admin.
export const instant = false;

export default async function ConversationPage({ params }: PageProps<"/admin/conversations/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const conversation = await getConversation(id);
  if (!conversation) notFound();

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <Link href="/admin" className="font-mono text-sm text-link hover:underline">
          ← all conversations
        </Link>
        <span className="font-mono text-xs text-muted">
          {conversation.turns.length} turns · id {conversation.id}
        </span>
      </div>

      {conversation.turns.map((turn, i) => (
        <TraceTurn key={turn.id} turn={turn} index={i} chunkText={conversation.chunkText} />
      ))}
    </main>
  );
}
