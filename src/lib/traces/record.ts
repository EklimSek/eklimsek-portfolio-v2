import { config } from '../config';
import type { RetrievedChunk } from '../rag/retrieve';
import { getSupabase } from '../supabase';
import type { NewTrace, TraceChunk } from './types';

/** How a streamed generation ended, captured from streamText's callbacks. */
export type GenerationOutcome =
  | {
      ok: true;
      text: string;
      model: string;
      finishReason: string;
      inputTokens: number | null;
      outputTokens: number | null;
    }
  | { ok: false; error: string };

/** Wait for generation to end, but give up after `ms` (e.g. the visitor closed the tab). */
export function waitForOutcome(
  outcome: Promise<GenerationOutcome>,
  ms: number,
): Promise<GenerationOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<GenerationOutcome>((resolve) => {
    timer = setTimeout(
      () => resolve({ ok: false, error: 'no result (timed out or client disconnected)' }),
      ms,
    );
  });
  return Promise.race([outcome, timeout]).finally(() => clearTimeout(timer));
}

/** Retrieved chunks → trace entries (metadata + scores only, no chunk text). */
export function toTraceChunks(chunks: RetrievedChunk[], citedDocIds: number[]): TraceChunk[] {
  return chunks.map((c, i) => ({
    doc: i + 1, // same numbering as <doc id="…"> in the prompt
    chunk_id: c.id,
    source: c.source,
    section: c.section,
    similarity: Number(c.similarity.toFixed(4)),
    cited: citedDocIds.includes(i + 1),
  }));
}

/** When this server instance last deleted old traces (0 = not yet). */
let lastPrunedAt = 0;

/**
 * Save one trace and prune traces past the retention window.
 * Pruning runs at most once per `config.traces.pruneEveryMs` per instance: retention is
 * measured in days, so deleting on every single message was wasted database work.
 * Never throws: tracing must not break the chat, so failures are only logged.
 */
export async function recordTrace(trace: NewTrace): Promise<void> {
  try {
    const db = getSupabase();
    const { error } = await db.from('chat_traces').insert(trace);
    if (error) throw new Error(error.message);

    if (Date.now() - lastPrunedAt < config.traces.pruneEveryMs) return;
    lastPrunedAt = Date.now();
    const cutoff = new Date(Date.now() - config.traces.retentionDays * 86_400_000);
    const { error: pruneError } = await db
      .from('chat_traces')
      .delete()
      .lt('created_at', cutoff.toISOString());
    if (pruneError) throw new Error(`prune failed: ${pruneError.message}`);
  } catch (error) {
    console.error('[traces] could not save trace:', error instanceof Error ? error.message : error);
  }
}
