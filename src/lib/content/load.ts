// Reads content/**/*.md: the single source of truth for both the chatbot and the page.
//
// Each file may start with YAML frontmatter (between two "---" lines) holding FACTS: names,
// links, stacks, skill lists… The Markdown below it is what the chatbot reads, and it can
// reference facts with {{placeholders}}, so every fact is written exactly once.
//
//   - Files in a collection folder (projects/, experience/) describe one item each. Their facts
//     are available as {{stack}} in the same file and as {{projects.<file-id>.stack}} elsewhere.
//   - Other files (about.md, skills.md, education.md…) share their top-level keys with all files,
//     e.g. {{links.email}} or {{education.school}}. A key may be defined by only one file.
//   - Lists render as "a, b, c"; {en, km} pairs render their English text (the chatbot's content
//     is English). A placeholder with no value stops the build with an error, never a blank.
//
// Server/build-time only (reads the file system). Used by scripts/ingest.mts and
// scripts/build-profile.mts.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';
import { COLLECTIONS, collectionOf } from './collections';

export const CONTENT_DIR = 'content';

type Facts = Record<string, unknown>;

export interface ContentDocument {
  /** Path relative to content/, with forward slashes, e.g. "projects/e-commerce-platform.md". */
  source: string;
  /** Markdown with frontmatter removed and placeholders filled in: what gets chunked. */
  markdown: string;
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const PLACEHOLDER = /\{\{\s*([\w.-]+)\s*\}\}/g;

function listMarkdown(dir: string): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return listMarkdown(path);
      return name.endsWith('.md') ? [path] : [];
    });
}

/** Split a file into its frontmatter facts and its Markdown body. */
export function splitFrontmatter(raw: string, source: string): { data: Facts; body: string } {
  const match = raw.match(FRONTMATTER);
  if (!match) return { data: {}, body: raw };
  let data: unknown;
  try {
    data = parse(match[1]) ?? {};
  } catch (error) {
    throw new Error(`${source}: invalid frontmatter: ${error instanceof Error ? error.message : error}`);
  }
  if (typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${source}: frontmatter must be a list of "key: value" lines.`);
  }
  return { data: data as Facts, body: raw.slice(match[0].length) };
}

function lookup(scope: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (value && typeof value === 'object' ? (value as Facts)[key] : undefined), scope);
}

function asText(value: unknown, where: string): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value) && value.every((v) => typeof v === 'string' || typeof v === 'number')) {
    return value.join(', ');
  }
  if (value && typeof value === 'object' && typeof (value as Facts).en === 'string') {
    return (value as Facts).en as string;
  }
  throw new Error(`${where} is not text, a number, a list or an {en, km} pair.`);
}

/** Replace every {{key}} in `body`, looking in the file's own facts first, then the shared ones. */
export function renderPlaceholders(body: string, own: Facts, shared: Facts, source: string): string {
  return body.replace(PLACEHOLDER, (_, key: string) => {
    const where = `${source}: {{${key}}}`;
    const value = lookup(own, key) ?? lookup(shared, key);
    if (value === undefined || value === null) throw new Error(`${where} has no value in any frontmatter.`);
    return asText(value, where);
  });
}

/** Every content file, parsed. `facts` = all frontmatter, combined as described at the top. */
export function loadContent(dir = CONTENT_DIR): { facts: Facts; documents: ContentDocument[] } {
  const files = listMarkdown(dir).map((path) => {
    const source = relative(dir, path).split(sep).join('/');
    return { source, ...splitFrontmatter(readFileSync(path, 'utf8'), source) };
  });

  const facts: Facts = Object.fromEntries(COLLECTIONS.map((c) => [c, {}]));
  const definedIn = new Map<string, string>(COLLECTIONS.map((c) => [c, '(reserved for the folder)']));

  for (const file of files) {
    const collection = collectionOf(file.source);
    if (collection) {
      (facts[collection.name] as Facts)[collection.id] = file.data;
      continue;
    }
    for (const [key, value] of Object.entries(file.data)) {
      const other = definedIn.get(key);
      if (other) throw new Error(`${file.source}: frontmatter key "${key}" is already defined in ${other}.`);
      definedIn.set(key, file.source);
      facts[key] = value;
    }
  }

  const documents = files.map((file) => ({
    source: file.source,
    markdown: renderPlaceholders(file.body, file.data, facts, file.source),
  }));
  return { facts, documents };
}
