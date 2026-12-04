/**
 * Build the page's data from the frontmatter in content/ → src/data/profile.generated.ts.
 * Run with:  npm run profile
 *
 * You rarely need to run it yourself: `npm run dev`, `build`, `test`, `typecheck` and `ingest`
 * run it first (the "pre…" scripts in package.json). While `npm run dev` is running, run it
 * again after editing content/ to update the page.
 *
 * The output is a plain TypeScript module, so the page needs no file access at runtime and
 * stays fully prerendered. It is git-ignored: content/ is the only copy that is edited.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { loadContent } from '../src/lib/content/load';
import { toProfile } from '../src/lib/content/profile-schema';

const OUT = 'src/data/profile.generated.ts';

const profile = toProfile(loadContent().facts);

const code = `// GENERATED from the frontmatter in content/ by scripts/build-profile.mts. Do not edit:
// change content/ instead, then run \`npm run profile\` (dev, build and test run it for you).

import type { Profile } from '@/lib/content/profile-schema';

export const profile: Profile = ${JSON.stringify(profile, null, 2)};
`;

// Write only when something changed, so the dev server doesn't reload for nothing.
if (existsSync(OUT) && readFileSync(OUT, 'utf8') === code) {
  console.log(`${OUT} is up to date.`);
} else {
  writeFileSync(OUT, code);
  console.log(`Wrote ${OUT} (${profile.projects.length} projects, ${profile.experience.length} jobs).`);
}
