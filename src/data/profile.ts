// The data shown on the page. It is NOT written here: it comes from the frontmatter in content/,
// the single source of truth that the chatbot reads too. scripts/build-profile.mts generates
// ./profile.generated.ts from it before dev, build and test.
//
// To change a project, a skill, a link…: edit content/, then `npm run profile` and `npm run ingest`.

export { profile } from "./profile.generated";
export type { Job, Profile, Project } from "@/lib/content/profile-schema";
