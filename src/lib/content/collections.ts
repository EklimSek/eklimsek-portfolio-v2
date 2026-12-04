// Which content files are "collections": one file per item, named by the item's id.
// Pure (no Node APIs), so the browser can use it to turn a chunk's source file into a page link.

export const COLLECTIONS = ['projects', 'experience'] as const;
export type Collection = (typeof COLLECTIONS)[number];

/** Ids become page anchors (#project-<id>), so keep them to lowercase letters, digits and dashes. */
const ID = /^[a-z0-9-]+$/;

/**
 * For "projects/e-commerce-platform.md" → { name: 'projects', id: 'e-commerce-platform' }.
 * Null for files outside a collection folder (e.g. "about.md").
 */
export function collectionOf(source: string): { name: Collection; id: string } | null {
  const [folder, file, ...rest] = source.split('/');
  if (!COLLECTIONS.includes(folder as Collection) || file === undefined) return null;
  const id = file.replace(/\.md$/, '');
  if (rest.length > 0 || !ID.test(id)) {
    throw new Error(
      `${source}: files in ${folder}/ must sit directly in that folder and be named like "my-item.md" (lowercase, digits, dashes).`,
    );
  }
  return { name: folder as Collection, id };
}
