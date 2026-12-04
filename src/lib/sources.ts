import { collectionOf } from "@/lib/content/collections";

// Matches a full marker anywhere, e.g. "[[sources: 1, 3]]" or "[[sources: none]]".
const MARKER = /\[\[\s*sources?\s*:([^\]]*)\]\]/gi;
// Matches an unfinished marker at the very end while the answer is still streaming.
const PARTIAL_TAIL = /\[(\[[^\]]*)?\]?$/;

/** Split model output into visible text + the doc ids it cited. */
export function parseCitations(text: string): { clean: string; ids: number[] } {
  const ids = new Set<number>();
  for (const match of text.matchAll(MARKER)) {
    for (const n of match[1].match(/\d+/g) ?? []) ids.add(Number(n));
  }
  const clean = text.replace(MARKER, "").replace(PARTIAL_TAIL, "").trimEnd();
  return { clean, ids: [...ids] };
}

/** Short human label: the heading part of "Doc Title > Heading". */
export function sourceLabel(section: string): string {
  return section.split(" > ").at(-1) ?? section;
}

/**
 * Where on the page a chunk's information lives, or null if it has no section.
 * Projects and jobs are one file each, and the file name is the page anchor's id
 * (content/projects/e-commerce-platform.md → #project-e-commerce-platform), so no lookup is needed.
 */
export function sourceHref(source: string, section: string): string | null {
  let item: ReturnType<typeof collectionOf> = null;
  try {
    item = collectionOf(source);
  } catch {
    // A badly named file can't be linked; ingest would have rejected it anyway.
  }
  if (item) return item.name === "projects" ? `#project-${item.id}` : `#job-${item.id}`;
  if (source === "education.md") return "#education";
  if (source === "skills.md") return "#skills";
  if (source === "about.md") return sourceLabel(section) === "Contact" ? "#contact" : "#top";
  return null; // e.g. FAQ – no matching section on the page
}
