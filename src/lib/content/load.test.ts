import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { localNumber } from '../../i18n';
import { sourceHref } from '../sources';
import { collectionOf } from './collections';
import { loadContent, splitFrontmatter } from './load';
import { toProfile } from './profile-schema';

const dirs: string[] = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** A throwaway content/ folder with the given files. */
function contentDir(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'content-test-'));
  dirs.push(dir);
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

const ABOUT = `---
name: Test Person
links: { email: a@b.c }
location: { en: Phnom Penh, km: ភ្នំពេញ }
---
# About

## Contact

Email {{links.email}} in {{location}}.
`;

const PROJECT = `---
order: 1
stack: [React, Node.js]
code: https://example.com/code
---
# Projects

## Shop

- Stack: {{stack}}.
- Code: {{code}}
`;

describe('loadContent', () => {
  it('fills placeholders: shared facts, own facts, lists and {en, km} pairs', () => {
    const { documents } = loadContent(contentDir({ 'about.md': ABOUT, 'projects/shop.md': PROJECT }));
    const about = documents.find((d) => d.source === 'about.md')!;
    const shop = documents.find((d) => d.source === 'projects/shop.md')!;
    assert.match(about.markdown, /Email a@b\.c in Phnom Penh\./);
    assert.match(shop.markdown, /- Stack: React, Node\.js\.\n- Code: https:\/\/example\.com\/code/);
    assert.ok(!about.markdown.includes('---'), 'frontmatter is removed');
  });

  it("other files can use a project's facts by its file name", () => {
    const { documents } = loadContent(
      contentDir({ 'projects/shop.md': PROJECT, 'faq.md': '# FAQ\n\n## Built\n\n{{projects.shop.stack}}\n' }),
    );
    assert.match(documents.find((d) => d.source === 'faq.md')!.markdown, /React, Node\.js/);
  });

  it('fails loudly on a placeholder with no value, instead of leaving a blank', () => {
    const dir = contentDir({ 'about.md': '# About\n\n## X\n\n{{links.phone}}\n' });
    assert.throws(() => loadContent(dir), /about\.md: \{\{links\.phone\}\} has no value/);
  });

  it('refuses the same fact defined in two files', () => {
    const dir = contentDir({ 'a.md': '---\nname: A\n---\n# A\n', 'b.md': '---\nname: B\n---\n# B\n' });
    assert.throws(() => loadContent(dir), /b\.md: frontmatter key "name" is already defined in a\.md/);
  });

  it('refuses a top-level key that would hide a collection folder', () => {
    const dir = contentDir({ 'a.md': '---\nprojects: []\n---\n# A\n' });
    assert.throws(() => loadContent(dir), /"projects" is already defined/);
  });

  it('refuses an object that is not an {en, km} pair', () => {
    const dir = contentDir({ 'about.md': '---\nlinks: { email: x }\n---\n# A\n\n## B\n\n{{links}}\n' });
    assert.throws(() => loadContent(dir), /is not text, a number, a list or an \{en, km\} pair/);
  });
});

describe('splitFrontmatter', () => {
  it('leaves a file without frontmatter untouched', () => {
    assert.deepEqual(splitFrontmatter('# Title\n\nText', 'x.md'), { data: {}, body: '# Title\n\nText' });
  });

  it('reports invalid YAML with the file name', () => {
    assert.throws(() => splitFrontmatter('---\nkey: [unclosed\n---\n# T', 'bad.md'), /bad\.md: invalid frontmatter/);
  });
});

describe('collectionOf', () => {
  it('reads the id from the file name', () => {
    assert.deepEqual(collectionOf('projects/e-commerce-platform.md'), { name: 'projects', id: 'e-commerce-platform' });
    assert.equal(collectionOf('about.md'), null);
  });

  it('rejects names that cannot be page anchors', () => {
    assert.throws(() => collectionOf('projects/My Project.md'), /lowercase, digits, dashes/);
  });
});

describe('sourceHref', () => {
  it('links projects and jobs by file name, other files by section', () => {
    assert.equal(sourceHref('projects/e-commerce-platform.md', 'Projects > Shop'), '#project-e-commerce-platform');
    assert.equal(sourceHref('experience/acme.md', 'Experience > Acme'), '#job-acme');
    assert.equal(sourceHref('about.md', 'About Me > Contact'), '#contact');
    assert.equal(sourceHref('about.md', 'About Me > Summary'), '#top');
    assert.equal(sourceHref('faq.md', 'FAQ > Anything'), null);
  });

  it('never throws for a badly named file, it just has no link', () => {
    assert.equal(sourceHref('projects/Bad Name.md', 'Projects > X'), null);
  });
});

describe('toProfile', () => {
  it('names the file when a project is missing a required fact', () => {
    assert.throws(
      () => toProfile({ projects: { shop: { order: 1 } }, experience: {} }),
      /content\/(about\.md|projects\/shop\.md)/,
    );
  });

  it('builds the real content/ without errors and sorts projects by order', () => {
    const profile = toProfile(loadContent().facts);
    const orders = profile.projects.map((p) => p.order);
    assert.deepEqual(orders, [...orders].sort((a, b) => a - b));
    assert.ok(profile.projects.length > 0);
  });
});

describe('localNumber', () => {
  it('writes Khmer digits for Khmer', () => {
    assert.equal(localNumber(2028, 'km'), '២០២៨');
    assert.equal(localNumber(2028, 'en'), '2028');
  });
});
