/**
 * Ingest: content/**\/*.md → fill in {{placeholders}} from the frontmatter → chunks → embeddings → Supabase.
 * Run with:  npm run ingest
 * Preview the chunks without calling Gemini or Supabase:  npm run ingest -- --dry-run
 *
 * Incremental: chunks whose text hasn't changed (same hash) are skipped,
 * and chunks that no longer exist in content/ are deleted.
 */
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const dryRun = process.argv.includes('--dry-run');

const { loadContent } = await import('../src/lib/content/load');
const { chunkMarkdown } = await import('../src/lib/rag/chunk');

const { documents } = loadContent();
const chunks = documents.flatMap((d) => chunkMarkdown(d.source, d.markdown));
console.log(`Found ${documents.length} files → ${chunks.length} chunks`);

if (dryRun) {
  for (const c of chunks) console.log(`\n----- ${c.source} | ${c.section}\n${c.content}`);
  console.log('\nDry run: nothing was embedded or saved.');
  process.exit(0);
}

const { embedDocuments } = await import('../src/lib/rag/embed');
const { getSupabase } = await import('../src/lib/supabase');

const db = getSupabase();
const { data: existing, error: readError } = await db
  .from('chunks')
  .select('content_hash, source, section');
if (readError) throw new Error(`Could not read chunks table: ${readError.message}`);

const existingByHash = new Map(existing.map((r) => [r.content_hash as string, r]));
const currentHashes = new Set(chunks.map((c) => c.hash));

// New chunks, once each: two identical sections would otherwise break the unique content_hash.
const fresh = [...new Map(chunks.map((c) => [c.hash, c])).values()].filter(
  (c) => !existingByHash.has(c.hash),
);
const stale = [...existingByHash.keys()].filter((h) => !currentHashes.has(h));

// 1. Embed and insert new chunks FIRST. If embedding fails part-way, the old chunks are
//    still there, so search keeps working until ingest is re-run.
if (fresh.length) {
  const embeddings = await embedDocuments(fresh.map((c) => c.content));
  const rows = fresh.map((c, i) => ({
    source: c.source,
    section: c.section,
    content: c.content,
    content_hash: c.hash,
    embedding: embeddings[i],
  }));
  const { error } = await db.from('chunks').insert(rows);
  if (error) throw new Error(`Insert failed: ${error.message}`);
}

// 2. Same text but moved to another file (e.g. a project got its own file): update the
//    file name, which drives the source link, without paying to re-embed the text.
let moved = 0;
for (const c of chunks) {
  const row = existingByHash.get(c.hash);
  if (!row || (row.source === c.source && row.section === c.section)) continue;
  const { error } = await db
    .from('chunks')
    .update({ source: c.source, section: c.section })
    .eq('content_hash', c.hash);
  if (error) throw new Error(`Update failed: ${error.message}`);
  row.source = c.source;
  row.section = c.section;
  moved++;
}

// 3. Only then remove chunks that were edited or deleted.
if (stale.length) {
  const { error } = await db.from('chunks').delete().in('content_hash', stale);
  if (error) throw new Error(`Delete failed: ${error.message}`);
}

console.log(
  `Done. added ${fresh.length}, removed ${stale.length}, moved ${moved}, ` +
    `unchanged ${currentHashes.size - fresh.length - moved}`,
);
