import type { ReactNode } from "react";
import { config } from "@/lib/config";
import { traceFlags } from "@/lib/traces/queries";
import type { Trace } from "@/lib/traces/types";
import Flags from "./Flags";
import { formatMs, formatTime } from "./format";

/** One question → retrieval → answer, as recorded in a trace. */
export default function TraceTurn({
  turn,
  index,
  chunkText,
}: {
  turn: Trace;
  index: number;
  chunkText: Map<number, string>;
}) {
  const stats = [
    formatTime(turn.created_at),
    turn.model ?? "no model",
    formatMs(turn.latency_ms),
    turn.input_tokens !== null ? `${turn.input_tokens} in / ${turn.output_tokens ?? "?"} out tokens` : null,
    turn.finish_reason ? `finish: ${turn.finish_reason}` : null,
  ].filter(Boolean);

  return (
    <article className="border-2 border-line bg-panel">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b-2 border-line px-4 py-2">
        <span className="font-display text-sm text-accent">turn {index + 1}</span>
        <span className="font-mono text-xs text-muted">{stats.join(" · ")}</span>
        <span className="ml-auto">
          <Flags flags={traceFlags(turn)} />
        </span>
      </header>

      <div className="space-y-5 px-4 py-4">
        <Section label="Question">
          <p className="whitespace-pre-wrap">{turn.question}</p>
        </Section>

        {turn.retrieval_query !== turn.question && (
          <Section label="Search query (includes previous question)">
            <p className="whitespace-pre-wrap font-mono text-sm text-muted">{turn.retrieval_query}</p>
          </Section>
        )}

        <Section label={`Retrieved chunks (${turn.chunks.length})`}>
          {turn.chunks.length === 0 ? (
            <p className="text-sm text-muted">Nothing scored above the similarity cutoff.</p>
          ) : (
            <ol className="space-y-2">
              {turn.chunks.map((c) => {
                const text = chunkText.get(c.chunk_id);
                return (
                  <li key={c.doc} className="border border-line bg-bg">
                    <details>
                      <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                        <span className="font-mono text-xs text-muted">#{c.doc}</span>
                        <Score value={c.similarity} />
                        <span className="min-w-0 flex-1">
                          {c.section}
                          <span className="ml-2 font-mono text-xs text-muted">{c.source}</span>
                        </span>
                        <span className={`font-mono text-xs ${c.cited ? "text-green-600" : "text-muted"}`}>
                          {c.cited ? "✓ cited" : "not cited"}
                        </span>
                      </summary>
                      <div className="border-t border-line px-3 py-2 text-sm">
                        {text ? (
                          <p className="whitespace-pre-wrap text-fg/90">{text}</p>
                        ) : (
                          <p className="text-muted">
                            Chunk #{c.chunk_id} no longer exists – its content was edited or removed and
                            re-ingested since this answer.
                          </p>
                        )}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          )}
        </Section>

        <Section label="Answer">
          {turn.answer !== null ? (
            <p className="whitespace-pre-wrap">{turn.answer}</p>
          ) : (
            <p className="text-sm text-muted">No answer was generated.</p>
          )}
        </Section>

        {turn.error && (
          <p className="border-l-2 border-red-500 pl-3 font-mono text-sm text-red-500">{turn.error}</p>
        )}
      </div>
    </article>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 font-mono text-xs uppercase tracking-wide text-muted">{label}</h3>
      {children}
    </section>
  );
}

/** Similarity as a number plus a small bar; amber when below the "low" threshold. */
function Score({ value }: { value: number }) {
  const low = value < config.traces.lowSimilarity;
  return (
    <span className="flex items-center gap-2" title={`cosine similarity ${value}`}>
      <span className="h-1.5 w-16 bg-line">
        <span
          className={`block h-full ${low ? "bg-amber-500" : "bg-accent"}`}
          style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }}
        />
      </span>
      <span className={`font-mono text-xs ${low ? "text-amber-600" : "text-fg"}`}>{value.toFixed(2)}</span>
    </span>
  );
}
