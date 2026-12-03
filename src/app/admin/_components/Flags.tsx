import type { TraceFlags } from "@/lib/traces/queries";

const LABELS: Record<keyof TraceFlags, { text: string; title: string; tone: string }> = {
  error: { text: "error", title: "Retrieval or generation failed", tone: "border-red-500 text-red-500" },
  noChunks: { text: "no chunks", title: "Search found nothing above the similarity cutoff", tone: "border-amber-500 text-amber-600" },
  lowScore: { text: "low score", title: "The best chunk scored below the 'low similarity' threshold", tone: "border-amber-500 text-amber-600" },
  uncited: { text: "uncited", title: "Answered without citing any retrieved chunk", tone: "border-amber-500 text-amber-600" },
  fallback: { text: "fallback", title: "The primary model failed; the fallback model answered", tone: "border-line text-muted" },
};

/** Small badges for the flags that are on. Renders nothing if all are off. */
export default function Flags({ flags }: { flags: TraceFlags }) {
  const on = (Object.keys(LABELS) as (keyof TraceFlags)[]).filter((k) => flags[k]);
  if (on.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {on.map((k) => (
        <span key={k} title={LABELS[k].title} className={`border px-1.5 font-mono text-[11px] ${LABELS[k].tone}`}>
          {LABELS[k].text}
        </span>
      ))}
    </span>
  );
}
