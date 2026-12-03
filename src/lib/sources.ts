import { profile } from "@/data/profile";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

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

/** Where on the page a chunk's information lives, or null if it has no section. */
export function sourceHref(source: string, section: string): string | null {
  const heading = sourceLabel(section);
  const headingSlug = slugify(heading);

  if (source.startsWith("projects/")) {
    const project = profile.projects.find((p) => headingSlug.startsWith(p.id));
    return project ? `#project-${project.id}` : "#projects";
  }
  if (source === "experience.md") {
    const job = profile.experience.find((e) => heading.includes(e.match));
    return job ? `#job-${job.id}` : "#experience";
  }
  if (source === "education.md") return "#education";
  if (source === "skills.md") return "#skills";
  if (source === "about.md") return heading === "Contact" ? "#contact" : "#top";
  return null; // e.g. FAQ – no matching section on the page
}
