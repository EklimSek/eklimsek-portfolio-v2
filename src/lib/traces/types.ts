// Shape of one saved chat trace (a row of `chat_traces`, see supabase/chat-traces.sql).

/** One retrieved chunk, as recorded in a trace (no chunk text — that stays in `chunks`). */
export interface TraceChunk {
  /** The <doc id="…"> number the model saw in its prompt. */
  doc: number;
  /** Row id in the `chunks` table, used to look up the text later. */
  chunk_id: number;
  source: string;
  section: string;
  similarity: number;
  /** Whether the answer listed this doc in its [[sources: …]] line. */
  cited: boolean;
}

/** What the chat route hands over to be saved. */
export interface NewTrace {
  conversation_id: string;
  question: string;
  retrieval_query: string;
  chunks: TraceChunk[];
  answer: string | null;
  model: string | null;
  used_fallback: boolean;
  finish_reason: string | null;
  latency_ms: number;
  input_tokens: number | null;
  output_tokens: number | null;
  lang: 'en' | 'km';
  error: string | null;
}

/** A saved trace, as read back by the admin panel. */
export interface Trace extends NewTrace {
  id: number;
  created_at: string;
}
