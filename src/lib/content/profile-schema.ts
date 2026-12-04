// The shape of the page's data, and how it is built from the frontmatter in content/.
// Validated with Zod so a typo in content/ fails the build with a clear message instead of
// rendering an empty section.

import { z } from 'zod';

/** Text in both page languages. */
const bilingual = z.object({ en: z.string().min(1), km: z.string().min(1) });
const url = z.string().min(1);

const projectSchema = z.object({
  order: z.number(), // position on the page, smallest first
  year: z.union([z.string(), z.number()]).transform(String).nullable().default(null),
  name: bilingual,
  summary: bilingual, // the short text on the page; the chatbot reads the Markdown body instead
  stack: z.array(z.string()).min(1),
  status: z.string().optional(), // e.g. "live", "in progress" (used by the chatbot text)
  code: url.nullable().default(null),
  demo: url.nullable().default(null),
});

const jobSchema = z.object({
  order: z.number(),
  org: z.string().min(1),
  role: bilingual,
  period: bilingual,
  points: z.object({ en: z.array(z.string()), km: z.array(z.string()) }),
});

const sharedSchema = z.object({
  name: z.string().min(1),
  handle: z.string().min(1),
  links: z.object({ email: z.string().min(3), github: url, linkedin: url, cv: url }),
  tagline: bilingual,
  location: bilingual,
  status: bilingual,
  languages: bilingual.nullable().default(null), // null hides "Languages I speak"
  skills: z.record(z.string(), z.array(z.string()).min(1)),
  education: z.object({
    degree: bilingual,
    school: bilingual,
    shortName: z.string().min(1),
    graduationYear: z.number().int(),
    coursework: z.array(z.string()),
  }),
});

export type Project = z.infer<typeof projectSchema> & { id: string };
export type Job = z.infer<typeof jobSchema> & { id: string };
export type Profile = z.infer<typeof sharedSchema> & { projects: Project[]; experience: Job[] };

function check<T>(schema: z.ZodType<T>, value: unknown, where: string): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error(`${where}: invalid frontmatter\n${z.prettifyError(result.error)}`);
  return result.data;
}

function collection<T extends { order: number }>(
  items: unknown,
  folder: string,
  schema: z.ZodType<T>,
): (T & { id: string })[] {
  return Object.entries((items ?? {}) as Record<string, unknown>)
    .map(([id, data]) => ({ id, ...check(schema, data, `content/${folder}/${id}.md`) }))
    .sort((a, b) => a.order - b.order);
}

/** The page's data, from `loadContent().facts`. Throws a readable error if anything is missing. */
export function toProfile(facts: Record<string, unknown>): Profile {
  const { projects, experience, ...shared } = facts;
  return {
    ...check(sharedSchema, shared, 'content/about.md, skills.md or education.md'),
    projects: collection(projects, 'projects', projectSchema),
    experience: collection(experience, 'experience', jobSchema),
  };
}
