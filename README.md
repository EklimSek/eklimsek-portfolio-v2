# Eklim Sek – Portfolio with a RAG chatbot

A bilingual (English / Khmer) portfolio website with an AI assistant that answers visitors'
questions about Eklim **only from Eklim's own resume notes**, and links the sources it used.

- **Architecture, requirements and design decisions:** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **Security review and hardening:** [SECURITY.md](SECURITY.md)

## How it works

1. Resume content is written as Markdown in `content/`, the **single source of truth** for both
   the page and the chatbot. Facts (names, links, stacks, skills, education) sit in each file's
   frontmatter; the chatbot text below refers to them with `{{placeholders}}`. Each project is one
   file in `content/projects/`, and its file name is its id.
2. `npm run ingest` splits it into one chunk per `##` heading, embeds each chunk with Gemini
   (768 dimensions) and stores it in Supabase Postgres with pgvector. Unchanged chunks are skipped.
3. For each question, `/api/chat` rate-limits and validates the request, finds the 5 most similar
   chunks, and streams an answer from an LLM that may use only those chunks.
4. Each answer is saved as a trace, which the owner can review in the hidden `/admin` dashboard.

## Stack

Next.js 16 (App Router) · TypeScript · Vercel AI SDK · Google Gemini (embeddings + chat) ·
Groq (fallback chat) · Supabase Postgres + pgvector · Upstash Redis (rate limiting) · Tailwind CSS 4

## Getting started

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the keys (see the comments in that file).
3. In the Supabase SQL editor, run `supabase/schema.sql`, then `supabase/chat-traces.sql`.
4. `npm run ingest` to load `content/` into the database.
5. `npm run dev` and open <http://localhost:3000> (Khmer version at `/km`).

After editing anything in `content/`, run `npm run ingest` again (updates the chatbot) and, if
`npm run dev` is running, `npm run profile` (updates the page; dev and build also do it on start).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run ingest` | Sync `content/*.md` into the vector database (`-- --dry-run` to preview the chunks only) |
| `npm run profile` | Rebuild the page data from the frontmatter in `content/` |
| `npm test` | Unit tests (no network or API keys needed) |
| `npm run typecheck` / `npm run lint` | Type check / lint |
| `npm run redteam` | Send known jailbreak prompts to a running server and flag suspicious answers |

## Project layout

| Path | Contents |
| --- | --- |
| `content/` | All profile facts and the chatbot's knowledge (Markdown + frontmatter) |
| `src/app/` | Pages (`/`, `/km`, `/admin`) and the chat API (`api/chat/route.ts`) |
| `src/components/` | Portfolio page and the chat terminal |
| `src/data/profile.ts` | Page data, generated from `content/` (don't edit; `profile.generated.ts` is git-ignored) |
| `src/lib/content/` | Reads `content/`, fills placeholders, validates the page data |
| `src/lib/` | Retrieval, prompting, models, validation, rate limiting, auth, traces |
| `src/lib/config.ts` | Every tunable number (limits, top-K, tokens, retention…) |
| `scripts/` | `ingest.mts`, `build-profile.mts` and `redteam.mts` |
| `supabase/` | Database schema |
