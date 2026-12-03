import { createHash } from 'node:crypto';
import { config } from '../config';

export interface Chunk {
  source: string; // relative file path
  section: string; // "Doc Title > Heading"
  content: string; // text sent to the embedder and the LLM
  hash: string;
}

/**
 * Simple v1 chunking: split a Markdown file at "## " headings.
 * Each chunk is prefixed with the owner's name + document title + heading so it
 * still makes sense on its own (e.g. "Eklim Sek's resume – Projects > Portfolio Chatbot").
 * The name matters: without it, chunks that never mention the person (like a job's
 * bullet points) rank below generic "About me" chunks for questions such as
 * "How does Eklim's e-commerce platform handle payments?".
 * TODO(later): token-aware sizes, overlap, splitting very long sections.
 */
export function chunkMarkdown(source: string, markdown: string): Chunk[] {
  const text = markdown
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '') // strip HTML comments (author notes)
    .trim();
  const titleMatch = text.match(/^#\s+(.+)$/m);
  const title = titleMatch?.[1].trim() ?? source;

  const parts = text.split(/^(?=##\s+)/m);
  const chunks: Chunk[] = [];

  for (const part of parts) {
    const headingMatch = part.match(/^##\s+(.+)$/m);
    const heading = headingMatch?.[1].trim();
    const body = part
      .replace(/^#\s+.+$/m, '') // drop the H1 title (it's in `section`)
      .replace(/^##\s+.+$/m, '')
      .trim();
    if (!body) continue;

    const section = heading ? `${title} > ${heading}` : title;
    const content = `${config.owner.name}'s resume – ${section}\n\n${body}`;
    chunks.push({ source, section, content, hash: sha256(content) });
  }
  return chunks;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
