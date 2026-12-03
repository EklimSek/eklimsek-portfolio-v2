// Read-side of chat traces, for the /admin panel only.
// Every exported function checks the admin session itself (not just the page),
// so the data can't be reached without a valid login.

import { requireAdmin } from '../auth/admin-session';
import { config } from '../config';
import { getSupabase } from '../supabase';
import type { Trace } from './types';

/** Problems worth a second look, derived from a trace. */
export interface TraceFlags {
  error: boolean;
  noChunks: boolean;
  lowScore: boolean;
  fallback: boolean;
  uncited: boolean; // answered, but cited none of the retrieved chunks
}

export function traceFlags(t: Pick<Trace, 'error' | 'chunks' | 'used_fallback' | 'answer'>): TraceFlags {
  const top = Math.max(0, ...t.chunks.map((c) => c.similarity));
  return {
    error: t.error !== null,
    noChunks: t.error === null && t.chunks.length === 0,
    lowScore: t.chunks.length > 0 && top < config.traces.lowSimilarity,
    fallback: t.used_fallback,
    uncited: t.answer !== null && t.chunks.length > 0 && !t.chunks.some((c) => c.cited),
  };
}

export interface ConversationSummary {
  id: string;
  startedAt: string;
  lastAt: string;
  turns: number;
  firstQuestion: string;
  lang: Trace['lang'];
  flags: TraceFlags; // a flag is on if ANY turn has it
}

const LIST_COLUMNS = 'id, conversation_id, created_at, question, chunks, answer, used_fallback, error, lang';

/** Recent conversations, newest activity first. */
export async function listConversations(): Promise<ConversationSummary[]> {
  await requireAdmin();
  const { data, error } = await getSupabase()
    .from('chat_traces')
    .select(LIST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(config.traces.adminListLimit);
  if (error) throw new Error(`Could not load traces: ${error.message}`);

  const groups = new Map<string, ConversationSummary>();
  // Rows are newest-first, so the last row seen per conversation is its first question.
  for (const row of (data ?? []) as Trace[]) {
    const flags = traceFlags(row);
    const g = groups.get(row.conversation_id);
    if (!g) {
      groups.set(row.conversation_id, {
        id: row.conversation_id,
        startedAt: row.created_at,
        lastAt: row.created_at,
        turns: 1,
        firstQuestion: row.question,
        lang: row.lang,
        flags,
      });
      continue;
    }
    g.turns++;
    g.startedAt = row.created_at;
    g.firstQuestion = row.question;
    for (const key of Object.keys(flags) as (keyof TraceFlags)[]) g.flags[key] ||= flags[key];
  }
  return [...groups.values()];
}

export interface ConversationDetail {
  id: string;
  turns: Trace[];
  /**
   * Current text of every chunk the conversation retrieved, by chunk id.
   * Missing ids = the chunk was edited or removed since (ingest replaces changed chunks).
   */
  chunkText: Map<number, string>;
}

/** One conversation, oldest turn first, plus the live text of its chunks. */
export async function getConversation(id: string): Promise<ConversationDetail | null> {
  await requireAdmin();
  const db = getSupabase();

  const { data, error } = await db
    .from('chat_traces')
    .select('*')
    .eq('conversation_id', id)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Could not load conversation: ${error.message}`);
  const turns = (data ?? []) as Trace[];
  if (turns.length === 0) return null;

  const ids = [...new Set(turns.flatMap((t) => t.chunks.map((c) => c.chunk_id)))];
  const chunkText = new Map<number, string>();
  if (ids.length > 0) {
    const { data: rows, error: chunkError } = await db
      .from('chunks')
      .select('id, content')
      .in('id', ids);
    if (chunkError) throw new Error(`Could not load chunk text: ${chunkError.message}`);
    for (const r of rows ?? []) chunkText.set(Number(r.id), r.content as string);
  }

  return { id, turns, chunkText };
}
