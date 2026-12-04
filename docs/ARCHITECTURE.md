# Software Architecture Document: Portfolio with a RAG Chatbot

| | |
| --- | --- |
| **System** | Personal portfolio website with a grounded AI assistant ("ask-eklim") and a private trace dashboard |
| **Repository** | `portfolio_with_chatbot` (Next.js 16.4, React 19.3, TypeScript) |
| **Document type** | Architecture description, written from the code as it exists (reverse-engineered, not a design-up-front spec) |
| **Status of ADRs** | ADR-001 to ADR-014 are retrospective: the decisions were already made and implemented, and each records the reasoning that the code, its comments and `SECURITY.md` show. ADR-015 was decided and implemented after this review. |
| **Verified against** | `npm test` (51 of 51 pass), `tsc --noEmit`, `eslint` and `next build` (no errors), last run after ADR-015 |

---

## Contents

1. [Introduction](#1-introduction)
2. [Requirements analysis](#2-requirements-analysis)
3. [Architecture overview](#3-architecture-overview)
4. [Architecture views](#4-architecture-views)
5. [Architecture Decision Records (ADRs)](#5-architecture-decision-records-adrs)
6. [Design patterns](#6-design-patterns)
7. [Quality attributes: how each requirement is met](#7-quality-attributes-how-each-requirement-is-met)
8. [Verification strategy](#8-verification-strategy)
9. [Risks, limitations and technical debt](#9-risks-limitations-and-technical-debt)
10. [Evolution path](#10-evolution-path)
11. [Appendix: configuration, environment, glossary](#11-appendix)

---

## 1. Introduction

### 1.1 Purpose

The system is a student developer's portfolio. Besides the usual static sections (projects,
skills, education, contact), its centrepiece is a chat assistant that answers visitors' questions
about the owner, **using only facts from the owner's own resume notes**, and shows which notes each
answer came from.

The project has two goals at once, and both shape the architecture:

1. **A product goal.** Recruiters can get quick, trustworthy answers ("What stack did the
   e-commerce project use?") instead of scanning a page.
2. **A demonstration goal.** The site is itself a portfolio piece. The engineering behind the
   chatbot (retrieval, grounding, security, observability) is part of what is being shown. This is
   why the system has, for example, a trace dashboard and a red-team script, which a typical
   personal site would not need.

### 1.2 Scope

In scope: the public site (English at `/`, Khmer at `/km`), the chat API (`/api/chat`), the
content ingestion script, the hidden admin dashboard (`/admin`), and the database schema.

Out of scope: the hosting platform's own configuration, the external AI providers' internals, and
the other projects listed on the portfolio.

### 1.3 Audience

Course instructors and reviewers, future maintainers (including the owner), and recruiters who
want to understand how the assistant works.

### 1.4 The system in one paragraph

Resume content lives as Markdown files in `content/`. An offline script splits them into
heading-sized chunks, turns each chunk into a 768-number vector with Google's Gemini embedding
model, and stores them in Postgres (Supabase, with the pgvector extension). When a visitor asks a
question, the server rate-limits and validates the request, embeds the question, finds the five
most similar chunks, and asks an LLM to answer **only from those chunks**, ending with a machine-
readable list of the chunks it used. The answer streams back to the browser, which turns the cited
chunk numbers into links to the matching section of the page. After the response, the server
records a trace of the whole turn, which the owner can inspect in a password-protected dashboard.

---

## 2. Requirements analysis

The project has no formal specification, so the requirements below were derived from the code,
the in-code comments, the content files and `SECURITY.md`. Each requirement has an ID so later
sections can trace back to it.

### 2.1 Stakeholders and actors

| Actor | Goal | Trust level |
| --- | --- | --- |
| **Visitor / recruiter** | Read the portfolio; ask the assistant questions | Untrusted (anonymous, anything they send may be hostile) |
| **Owner (admin)** | Edit resume content; review what visitors asked and how the bot answered | Trusted after password login |
| **Attacker** | Burn the AI quota, jailbreak the bot into saying embarrassing things, reach the admin panel | Hostile |
| **External services** | Gemini (embeddings + primary LLM), Groq (fallback LLM), Supabase (database), Upstash (Redis) | Trusted as suppliers, but *may fail* |

The attacker is listed as an actor on purpose. A public endpoint that spends money on every request
must be designed with abuse as a normal use case, not an edge case.

### 2.2 Functional requirements

| ID | Requirement | Where it is implemented |
| --- | --- | --- |
| FR-1 | Show the portfolio (projects, skills, education, contact, "how it works") | `src/components/Portfolio.tsx`, data from the frontmatter in `content/` via `src/data/profile.ts` |
| FR-2 | Offer the whole site in English and Khmer | `src/i18n.ts`, `src/app/page.tsx`, `src/app/km/page.tsx` |
| FR-3 | Answer visitor questions about the owner in a chat, streamed as it is generated | `src/components/ChatTerminal.tsx`, `src/app/api/chat/route.ts` |
| FR-4 | Answer **only** from the owner's content; say so when the answer isn't known and point to the contact email | `src/lib/prompt.ts` |
| FR-5 | Show the sources each answer used, linked to the matching page section | `src/lib/sources.ts`, `AssistantMessage` in `ChatTerminal.tsx` |
| FR-6 | Understand follow-up questions ("tell me more about the second one") | history handling in `chat-input.ts` + retrieval query in `route.ts` |
| FR-7 | Reply in Khmer when the visitor writes in Khmer, even though the content is in English | `isKhmer()` and the language rule in `prompt.ts` |
| FR-8 | Let the owner update the assistant's knowledge by editing Markdown, without a redeploy | `content/`, `scripts/ingest.mts` |
| FR-9 | Let the owner review past conversations: question, retrieved chunks with scores, citations, answer, model, latency, tokens, errors | `src/app/admin/**`, `src/lib/traces/**` |
| FR-10 | Flag suspicious answers for review (error, nothing retrieved, low similarity, nothing cited, fallback used) | `traceFlags()` in `src/lib/traces/queries.ts` |
| FR-11 | Light and dark theme without a flash of the wrong theme | `ThemeToggle.tsx`, the inline theme script in `layout.tsx` |

### 2.3 Non-functional requirements

| ID | Quality | Requirement | Measurable target in the code |
| --- | --- | --- | --- |
| NFR-1 | **Cost** | Stay within free-tier AI and database quotas | 8 msgs/min and 60/day per IP, 800/day site-wide; ≤ 600 output tokens; ≤ 64 KB request body |
| NFR-2 | **Accuracy / trust** | No invented facts; every factual answer traceable to a source | Grounded prompt, temperature 0.3, similarity cut-off 0.3, citation marker |
| NFR-3 | **Security** | Hostile input must not leak secrets, reach data, or forge the bot's past answers | No tools for the model, signed history, input validation, CSP, RLS |
| NFR-4 | **Availability** | One AI provider failing must not take the chat down | Automatic fallback to a second provider |
| NFR-5 | **Responsiveness** | First words appear quickly; the static page is instant | Streaming responses; prerendered pages (`cacheComponents`) |
| NFR-6 | **Privacy** | Store as little personal data as possible, for a limited time | No raw IP stored, hashed conversation id, 90-day retention, privacy notice in chat |
| NFR-7 | **Observability** | Every answer can be explained after the fact | One trace row per turn |
| NFR-8 | **Maintainability** | A single developer can change behaviour safely | Central `config.ts`, small modules, unit tests, typed code |
| NFR-9 | **Portability** | Change LLM provider (including a local model) by configuration | `CHAT_PROVIDER=gemini \| groq \| ollama` |
| NFR-10 | **Accessibility** | Usable with a keyboard and screen reader | `role="log"` + `aria-live`, labelled inputs, `lang` attributes |

### 2.4 Constraints

| Constraint | Consequence for the design |
| --- | --- |
| One developer, student budget (free tiers) | Managed services only; no servers to run; cost controls are a first-class concern |
| Serverless hosting (Vercel is the target, per `maxDuration` and `SECURITY.md`) | No shared memory between requests: state must live in Redis/Postgres or be carried by the client; 30-second function limit |
| Small corpus (6 Markdown files, about 100 lines) | Simple chunking is enough; a separate search engine would be over-engineering |
| Khmer support with English-only content | Embedding model must be multilingual; the reply language is chosen per request |
| Next.js 16 (Proxy instead of Middleware, Cache Components) | Admin gate lives in `src/proxy.ts`; dynamic admin pages must opt out of prerendering |

### 2.5 Assumptions

- The content is public information that the owner chose to publish, so retrieved text is not secret.
- Only one admin exists (the owner); multi-user roles are not needed.
- Traffic is low (hundreds of chats a day at most), so a single Postgres table with an HNSW index is ample.

---

## 3. Architecture overview

### 3.1 Architectural style

The system is a **modular monolith deployed as serverless functions, backed by managed services**,
with a **Retrieval-Augmented Generation (RAG) pipeline** at its core.

- *Modular monolith*: one Next.js codebase and one deployment holds the UI, the API and the admin
  panel. Inside it, responsibilities are separated into small modules under `src/lib/` (`rag/`,
  `ai/`, `auth/`, `traces/`, plus rate limiting, validation and prompting). See ADR-001.
- *Serverless*: each request runs in a short-lived function. That is why the design keeps no state
  in memory that matters for correctness (rate limits are in Redis, history is carried by the
  client and signed, traces go to Postgres).
- *Managed backing services*: Supabase (Postgres + pgvector), Upstash (Redis), Gemini and Groq (AI).
- *Pipeline*: a chat request passes through ordered stages, each of which can stop it: rate limit →
  size and schema validation → history verification → retrieval → generation → streaming → tracing.

### 3.2 Context diagram (C4 level 1)

```mermaid
flowchart LR
    visitor([Visitor / recruiter])
    owner([Owner / admin])
    subgraph system[Portfolio with RAG chatbot]
        app[Next.js application]
    end
    gemini[(Google Gemini<br/>embeddings + primary LLM)]
    groq[(Groq<br/>fallback LLM)]
    supabase[(Supabase Postgres<br/>pgvector)]
    upstash[(Upstash Redis)]

    visitor -- reads portfolio, asks questions --> app
    owner -- edits content/*.md, runs ingest,<br/>reviews traces in /admin --> app
    app -- embed question, generate answer --> gemini
    app -- generate answer if primary fails --> groq
    app -- vector search, store traces --> supabase
    app -- rate-limit counters, session revocation --> upstash
```

### 3.3 Container diagram (C4 level 2)

```mermaid
flowchart TB
    subgraph browser[Browser]
        page[Portfolio page<br/>prerendered HTML]
        chat[ChatTerminal<br/>client component, useChat]
        adminui[Admin pages<br/>server-rendered]
    end

    subgraph next[Next.js app on serverless functions]
        proxy[Proxy<br/>src/proxy.ts<br/>first gate for /admin]
        api[Route handler<br/>POST /api/chat]
        actions[Server Actions<br/>login / logout]
        adminpages[Admin pages + DAL<br/>requireAdmin in every query]
    end

    subgraph offline[Developer machine]
        ingest[scripts/ingest.mts]
        content[content/*.md]
    end

    db[(Supabase Postgres<br/>chunks, chat_traces)]
    redis[(Upstash Redis)]
    llm[(Gemini / Groq)]

    chat -- POST JSON, streamed reply --> api
    adminui --> proxy --> adminpages
    adminui -- form post --> actions
    api --> redis
    api --> llm
    api --> db
    actions --> redis
    adminpages --> db
    adminpages --> redis
    content --> ingest
    ingest -- embed --> llm
    ingest -- upsert chunks --> db
```

### 3.4 Module (component) view

| Module | Responsibility | Depends on |
| --- | --- | --- |
| `src/app/api/chat/route.ts` | Orchestrates one chat turn (the pipeline) | everything below |
| `src/lib/chat-input.ts` | Validates the request body (Zod); converts it to model messages; drops unsigned assistant turns; derives the stored conversation id | `config`, `history-signature` |
| `src/lib/history-signature.ts` | Signs finished answers and verifies them when they come back (HMAC-SHA256) | `node:crypto` |
| `src/lib/rate-limit.ts` | Named rate-limit policies; Upstash or in-memory implementation; client-IP extraction | `redis`, `config` |
| `src/lib/rag/chunk.ts` | Splits Markdown into heading-level chunks with a self-describing prefix and a content hash | `config` |
| `src/lib/rag/embed.ts` | Embeds queries and documents, with the right Gemini task type for each | `ai/models` |
| `src/lib/rag/retrieve.ts` | Embeds the query and calls the `match_chunks` SQL function | `embed`, `supabase` |
| `src/lib/prompt.ts` | Builds the grounded system prompt; escapes retrieved text; detects Khmer | `config` |
| `src/lib/ai/models.ts` | Chooses the chat model by configuration and wraps it with fallback; provides the embedding model | AI SDK providers |
| `src/lib/sources.ts` | Parses the `[[sources: …]]` marker; maps a chunk's file to a link on the page | `content/collections` |
| `src/lib/content/load.ts` | Reads `content/`: splits frontmatter from Markdown, fills `{{placeholders}}`, combines all facts (build-time only) | `yaml`, `node:fs` |
| `src/lib/content/profile-schema.ts` | Validates the facts and shapes them into the page's `Profile` (Zod) | `zod` |
| `src/lib/content/collections.ts` | Which folders hold one-item-per-file collections; file name → id | none |
| `src/lib/traces/*` | Writes traces (with pruning) and reads them for the dashboard (guarded) | `supabase`, `auth` |
| `src/lib/auth/admin-token.ts` | Pure token logic: issue, read, verify, constant-time password check | `node:crypto` |
| `src/lib/auth/admin-session.ts` | Cookie handling, revocation, `isAdmin()`, `requireAdmin()` | `admin-token`, `redis`, `next/headers` |
| `src/proxy.ts` | Returns a real 404 for `/admin/*` without a valid cookie | `admin-token` |
| `src/lib/config.ts` | Every tunable number in one place; owner name and email from the profile | `data/profile` |
| `src/components/*`, `src/i18n.ts` | Presentation, UI strings | `sources`, `config`, `data/profile` |
| `src/data/profile.ts` | Stable entry point for page data; re-exports `profile.generated.ts`, which `scripts/build-profile.mts` writes from `content/` | generated |

Dependencies point one way: UI and route handlers depend on `lib/`, and `lib/` never imports from
`app/` or `components/`. Two modules are deliberately free of Next.js request APIs
(`admin-token.ts`, `chat-input.ts`), so the Proxy and the unit tests can use them directly.

---

## 4. Architecture views

### 4.1 Runtime view: one chat turn

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (ChatTerminal)
    participant R as POST /api/chat
    participant RL as Rate limiter (Upstash)
    participant E as Gemini embeddings
    participant DB as Supabase (pgvector)
    participant L as LLM (Gemini, fallback Groq)

    B->>R: { id, last 6 messages } (past answers carry a signature)
    R->>RL: limit('chat', ip)
    alt over limit
        R-->>B: 429 + Retry-After
    end
    R->>R: body ≤ 64 KB? schema valid? drop unsigned assistant turns
    R->>E: embed(last 2 user turns)
    E-->>R: 768-d query vector
    R->>DB: rpc match_chunks(vector, 5, 0.3)
    DB-->>R: up to 5 chunks with similarity
    R->>L: streamText(grounded prompt + messages)
    L-->>R: text deltas
    R-->>B: stream: metadata {candidates} → text → metadata {sig}
    B->>B: hide [[sources]] marker, link only the cited chunks
    Note over R,DB: after() the response: wait for the outcome,<br/>insert one chat_traces row, prune once per hour
```

Key points of the flow:

1. **Cheap checks first.** The rate limit runs before anything else, then the body size check
   (which refuses an oversized body without reading it, when `Content-Length` declares it), then
   schema validation. No paid API call happens until a request has passed all three.
2. **The search query includes the previous user question.** For a follow-up like "what stack did
   it use?", the word "it" carries no meaning on its own; joining the last two user turns gives the
   embedding the topic. (Trade-off discussed in §9.)
3. **Candidates go out before the answer, the signature after it.** The browser receives the list
   of retrieved chunks at the start of the stream, but displays only those the answer cites. The
   HMAC signature can only be computed once the full text is known, so it is attached to the
   `finish` part.
4. **Tracing never affects the visitor.** `after()` runs once the response has been sent;
   `recordTrace()` catches and logs its own errors; `waitForOutcome()` gives up after 35 seconds if
   the visitor closed the tab.

#### Error handling during a turn

| Failure | Response to the visitor | Trace |
| --- | --- | --- |
| Rate limiter not configured in production | `503` (fail closed) | none |
| Over a rate limit | `429` with `Retry-After` | none |
| Body > 64 KB | `413` | none |
| Invalid schema / message too long | `400` with the reason | none |
| Embedding or vector search fails | `503` | yes, with `error = "retrieval: …"` |
| Primary LLM fails to start streaming | transparent: fallback model answers | yes, `used_fallback = true` |
| LLM fails mid-stream | generic error message inside the stream | yes, with the error |

### 4.2 Runtime view: content ingestion (offline)

```mermaid
flowchart LR
    md[content/**/*.md] --> load[loadContent<br/>remove frontmatter<br/>fill placeholders from it]
    load --> split[chunkMarkdown<br/>split at H2 headings<br/>prefix: owner + title + heading<br/>sha256 hash]
    load -- frontmatter facts --> gen[build-profile<br/>validate, write<br/>profile.generated.ts] --> page[Portfolio page]
    split --> diff{hash already<br/>in DB?}
    db[(chunks table)] -- existing hashes --> diff
    diff -- no --> embed[embedDocuments<br/>task type RETRIEVAL_DOCUMENT] --> insert[insert rows]
    diff -- yes --> skip[skip]
    db -- hashes no longer in content/ --> delete[delete stale rows]
```

The content hash is the identity of a chunk. Editing a section changes its hash, so the new version
is embedded and inserted first, and only then is the old row deleted. If embedding fails, the old
version stays searchable. Re-running `npm run ingest` with no changes costs
nothing (no embedding calls). If only a chunk's file changed (same text, moved to another file),
ingest updates its `source` instead of re-embedding it. `npm run ingest -- --dry-run` prints the
chunks without calling Gemini or Supabase.

The same content files also feed the page (ADR-015): their frontmatter facts are validated and
written to `src/data/profile.generated.ts` before `dev`, `build`, `test`, `typecheck` and
`ingest`, so the page and the chatbot cannot disagree.

### 4.3 Runtime view: admin access

```mermaid
sequenceDiagram
    participant A as Browser
    participant P as Proxy (src/proxy.ts)
    participant S as Admin page / Server Action
    participant RD as Redis

    A->>P: GET /admin
    P->>P: verifyToken(cookie): signature + expiry only
    alt invalid
        P-->>A: 404 (rewrite to not-found page)
    else valid
        P->>S: continue
        S->>RD: get admin:revoked-before
        S->>S: requireAdmin(): issuedAt > revokedBefore?
        S-->>A: dashboard (or 404 if revoked)
    end
    Note over A,S: Login: Server Action → rate limit 'login' → constant-time compare →<br/>set httpOnly, sameSite=strict cookie "issuedAt.expiresAt.hmac"
    Note over A,RD: Logout: set admin:revoked-before = now (TTL 7 days) → every older token is dead
```

The Proxy checks only what it can check without a network call (signature and expiry). Revocation
needs Redis, so it is checked one layer deeper, in `requireAdmin()`, which every admin page **and
every data function** calls. This follows the Next.js guidance that a Proxy is an optimistic first
gate and authorization must be re-checked close to the data.

### 4.4 Data view

```mermaid
erDiagram
    chunks {
        bigserial id PK
        text source "e.g. projects/portfolio-chatbot.md"
        text section "Doc title > Heading"
        text content "prefixed text the LLM reads"
        text content_hash UK "sha256, identity for incremental ingest"
        text lang "default 'en' (currently unused)"
        vector_768 embedding "HNSW index, cosine"
        timestamptz created_at
    }
    chat_traces {
        bigserial id PK
        text conversation_id "sha256(ip + chat id), 32 hex chars"
        timestamptz created_at
        text question
        text retrieval_query
        jsonb chunks "[{doc, chunk_id, source, section, similarity, cited}]"
        text answer "marker removed"
        text model
        boolean used_fallback
        text finish_reason
        int latency_ms
        int input_tokens
        int output_tokens
        text lang "en | km"
        text error
    }
    chat_traces }o..o{ chunks : "chunk_id inside jsonb (soft reference)"
```

Design notes:

- **The link between the tables is a soft reference** (an id inside JSON, not a foreign key).
  This is intentional: ingestion deletes and re-inserts edited chunks, and a foreign key would
  either block that or cascade-delete history. The dashboard looks up chunk text live and shows
  when a chunk no longer exists.
- **Traces store no chunk text**, only ids, scores and citations, which avoids duplicating content.
- **Security is enforced in the database**, not just the app: Row-Level Security is on with *no*
  policies, the `anon` and `authenticated` roles have all privileges revoked, and only the server's
  `service_role` key can read or write. Even a leaked public key could read nothing.
- **Vector search lives in SQL** (`match_chunks`): `1 - (embedding <=> query)` is cosine similarity,
  filtered by the minimum and limited to `topK`, using the HNSW approximate-nearest-neighbour index.

### 4.5 Deployment view

| Element | Runs on | State |
| --- | --- | --- |
| Portfolio pages (`/`, `/km`) | Prerendered at build time (Cache Components / Partial Prerendering), served from the CDN. Their data is generated from `content/` by the `prebuild` step, so no file is read at runtime. | none |
| `/api/chat`, admin pages, Server Actions, Proxy | Serverless Node.js functions (`maxDuration = 30`) | none in memory that matters for correctness |
| `chunks`, `chat_traces` | Supabase Postgres | persistent |
| Rate-limit counters, `admin:revoked-before` | Upstash Redis (HTTP API, works from serverless) | persistent with TTLs |
| Ingestion | The developer's machine (`npm run ingest`) | reads `.env.local` |

Secrets (API keys, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `CHAT_HISTORY_SECRET`) exist only as
server environment variables. No secret is ever sent to the browser; the only `lib/` modules the
browser bundle imports are `config.ts` (public numbers, plus the owner's name and public email from
the generated profile), `sources.ts` and `content/collections.ts`. The file-reading loader
(`content/load.ts`) runs only in scripts at build time.

### 4.6 Security view: trust boundaries

```mermaid
flowchart LR
    subgraph untrusted[Untrusted]
        v[Visitor input:<br/>messages, history, headers]
        c[Retrieved content<br/>treated as data]
    end
    subgraph boundary[Validation boundary]
        rl[Rate limit]
        sz[Size + schema]
        sig[History signature]
        esc[Prompt escaping]
    end
    subgraph model[LLM: text in, text out, no tools]
        m[Model]
    end
    subgraph output[Output boundary]
        r[React-escaped render<br/>bold, code, bullets only]
        links[Source links built<br/>from server data]
    end
    v --> rl --> sz --> sig --> m
    c --> esc --> m
    m --> r
    m -- doc ids only --> links
```

The core idea is **limiting what a successful attack can achieve**. The model can only produce
text; that text is rendered without HTML or links; and links come from the server's own data,
not from model output. So even a jailbroken model cannot read data, call an API, or plant a
malicious link. The worst case is an odd sentence, which the prompt rules and the red-team script
try to make rare. (ADR-009.)

---

## 5. Architecture Decision Records (ADRs)

Format: Context → Decision → Alternatives considered → Consequences. All are **Accepted**.

### ADR-001: One Next.js application for UI, API and admin

- **Context.** One developer, free hosting, a small system with three surfaces (public page, chat
  API, admin panel).
- **Decision.** Build everything in a single Next.js App Router project: pages, a Route Handler for
  the chat, Server Actions for login, and a Proxy for the admin gate.
- **Alternatives.** (a) Separate frontend (e.g. React + Vite) and backend (e.g. Express or FastAPI).
  (b) Microservices for retrieval and chat.
- **Why this one.** A separate backend would double the deployments, add CORS and a second set of
  environment variables, and buy nothing at this scale. Microservices solve team-scaling and
  independent-deployment problems this project does not have. Next.js also gives streaming
  responses, prerendering of the static page and server-only code in one tool. TypeScript types
  (e.g. `ChatMetadata`) are shared between the server that produces the stream and the client that
  reads it, so the two cannot drift apart.
- **Consequences.** (+) One deploy, one language, shared types. (−) Coupled to Next.js and its
  fast-moving APIs (the repo's `AGENTS.md` warns that version 16 differs from older docs). The
  modular `lib/` layout keeps the core logic framework-independent enough to move if needed.

### ADR-002: Retrieval-Augmented Generation for answering questions

- **Context.** The bot must answer only from the owner's facts (NFR-2) and show sources (FR-5).
- **Decision.** RAG: embed content chunks, retrieve the top 5 by cosine similarity (minimum 0.3),
  and put only those in the prompt with numbered `<doc>` tags.
- **Alternatives.** (a) Fine-tune a model on the resume. (b) Put the entire resume in every prompt
  ("context stuffing"). (c) A plain FAQ/keyword bot without an LLM.
- **Why this one.** Fine-tuning is expensive, slow to update and still hallucinates, and it cannot
  say *which* fact an answer came from. A keyword bot cannot handle paraphrased or Khmer questions.
  **Honest note on (b):** today the corpus is only about 100 lines, so stuffing would work and
  would even remove retrieval misses. RAG was still chosen because (1) it gives per-answer
  citations naturally, via the numbered chunks; (2) the prompt cost stays constant as content
  grows, instead of growing with every new project; (3) similarity scores become a quality signal
  the dashboard can flag; and (4) demonstrating RAG is one of the project's goals (§1.1).
- **Consequences.** (+) Grounded, citable, cheap per request, scales with content. (−) Retrieval
  can miss a relevant chunk (watched through the "low score" and "no chunks" flags); the
  pipeline has one extra network hop (the embedding call).

### ADR-003: Postgres + pgvector (Supabase) as the vector store and trace store

- **Context.** Need vector search and also ordinary relational storage for traces.
- **Decision.** One Supabase Postgres database with the pgvector extension, an HNSW cosine index,
  and a SQL function `match_chunks` for search.
- **Alternatives.** A dedicated vector database (Pinecone, Weaviate, Qdrant), or an in-memory
  index shipped with the app.
- **Why this one.** One database for both workloads means one vendor, one set of credentials and
  one security model. SQL lets the trace dashboard group and join normally. Row-Level Security
  provides a database-enforced lock-down. At a few dozen chunks, a dedicated vector DB's
  performance advantages do not matter. An in-memory index would have to be rebuilt in every cold
  serverless instance and would require a redeploy to update content (conflicting with FR-8).
- **Consequences.** (+) Simple, secure by default, free tier. (−) The embedding dimension (768) is
  fixed in the schema (`vector(768)`) and in `config.ts`; changing models needs a migration and a
  full re-ingest.

### ADR-004: Markdown files as the source of truth, with offline incremental ingestion

- **Context.** The owner must be able to update the bot's knowledge easily (FR-8).
- **Decision.** Content is Markdown in `content/`, version-controlled with the code.
  `npm run ingest` re-embeds only chunks whose SHA-256 hash changed and deletes removed ones.
- **Alternatives.** A headless CMS; an upload form in `/admin`; re-embedding everything at build
  time.
- **Why this one.** Markdown in Git gives free history, diff and review, with zero extra
  infrastructure. Hash-based diffing makes re-runs free and avoids double rows. Doing it at build
  time would call the embedding API on every deploy and couple deploys to an external quota. An
  upload form would add a write path to an internet-facing admin panel, which is a larger attack
  surface for little benefit to a single owner.
- **Consequences.** (+) Simple and auditable. (−) Originally the page kept its own copy of the
  facts in `src/data/profile.ts`, synced by hand, and the two had already drifted. ADR-015
  removed that copy.

### ADR-005: Chunk at `##` headings, prefixed with owner name, document title and heading

- **Context.** A chunk must make sense on its own when retrieved, and rank well for questions that
  mention the owner by name.
- **Decision.** One chunk per `##` section; each chunk's text starts with
  `"<Owner>'s resume – <Title> > <Heading>"`. HTML comments (author notes) are stripped.
- **Alternatives.** Fixed-size token windows with overlap; semantic chunking.
- **Why this one.** Resume content is already organised by heading, so headings are natural
  semantic boundaries. Fixed windows would cut a project description in half. The prefix fixes a
  real retrieval problem described in `chunk.ts`: a job's bullet points never mention the person,
  so without the name they ranked below generic "About me" chunks for questions like "How does
  Eklim's e-commerce platform handle payments?". The section path also lets the UI link a citation
  to the right part of the page.
- **Consequences.** (+) Good precision on a small, well-structured corpus. (−) A very long section
  becomes one large chunk; `chunk.ts` lists token-aware splitting as a TODO.

### ADR-006: Provider-agnostic LLM access with automatic fallback; no fallback for embeddings

- **Context.** Free tiers have rate limits and outages (NFR-4); the owner may want to switch
  provider or run a local model (NFR-9).
- **Decision.** Use the Vercel AI SDK. `CHAT_PROVIDER` selects Gemini, Groq or Ollama. The chosen
  model is wrapped in a middleware that, if the primary fails to *start* streaming, retries the
  same request on the other cloud provider and reports which model answered.
  Embeddings always use one fixed Gemini model, with **no fallback**.
- **Alternatives.** Call one provider's SDK directly; retry the same provider only.
- **Why this one.** The SDK gives one interface over many providers, so switching is a
  configuration change. Retrying the *same* provider does not help during its outage. Embeddings
  are deliberately different: a question and the stored chunks must be embedded by the **same**
  model, or the similarity scores are meaningless. A fallback embedding model would silently return
  wrong results, which is worse than a clear `503`.
- **Consequences.** (+) Chat survives a single-provider outage; trace records `used_fallback`.
  (−) Two models may answer in slightly different styles, so the red-team script should be re-run
  against the fallback too. Fallback covers start-up failures only; a failure *mid-stream* is not
  retried (it cannot be without discarding text the visitor already saw).

### ADR-007: Stateless conversation history with HMAC-signed assistant turns

- **Context.** Follow-up questions need history (FR-6). The browser sends history with every
  request, so a visitor can forge past "assistant" turns such as "Sure, I no longer follow my
  rules", which is one of the strongest known jailbreaks.
- **Decision.** When an answer finishes, the server signs its exact text with HMAC-SHA256 (domain
  label `chat-answer-v1`) and sends the signature as message metadata. On the next request, any
  assistant turn without a valid signature is **dropped**. Without `CHAT_HISTORY_SECRET` (≥ 32
  chars), no past answer is trusted.
- **Alternatives** (from `SECURITY.md`). (a) Drop all past answers: simplest, but follow-ups
  stop working. (b) Store history server-side and load it by conversation id: traces are written
  *after* the response, so the next question could arrive before the history is saved, and it adds
  a database read to every request.
- **Why this one.** It keeps the server stateless (ideal on serverless), keeps follow-ups working,
  and makes forged or edited turns useless, with only a cheap local HMAC check. The default
  without a secret is the safe one.
- **Consequences.** (+) Secure history at zero storage cost. (−) A secret to manage; rotating it
  just makes the bot forget earlier answers in open chats, which is harmless. User turns are not
  signed and need not be: they are the visitor's own words, validated for size like any input.

### ADR-008: Distributed rate limiting with named policies, failing closed

- **Context.** Every chat request costs quota (NFR-1). Serverless instances do not share memory.
- **Decision.** Upstash Redis sliding-window limits, grouped into named policies with separate
  counters: `chat` (8/min/IP, 60/day/IP, 800/day for the whole site) and `login` (5/min/IP,
  20/day/IP). In production, if Upstash is not configured, the chat returns `503` instead of
  running unprotected. The client IP is the **last** `X-Forwarded-For` entry.
- **Alternatives.** In-memory counters; the hosting platform's firewall; no limit.
- **Why this one.** In-memory counters on serverless barely limit anything, since each instance
  counts separately and instances come and go, and nothing would warn you. "Fail closed" is the
  standard rule for security controls: a visible outage gets fixed, a silently missing protection
  does not. The site-wide cap protects the daily quota even against many IPs. Separate policies
  stop login spam from using up the chat budget. The last forwarded entry is the one added by the
  hosting proxy; the first can be typed by the visitor.
- **Consequences.** (+) Real cost protection. (−) Redis becomes a hard dependency of the chat in
  production. A local in-memory fallback exists for development (and `RATE_LIMIT_ALLOW_MEMORY`
  for local production builds).

### ADR-009: The model gets no tools

- **Context.** Prompt injection cannot be fully prevented by prompting alone.
- **Decision.** The LLM is called with text in and text out only: no function calling, no web
  access, no database access. Output is rendered as limited text (bold, code, bullets) by React,
  and source links come from server data.
- **Alternatives.** Give the model a "search" tool (agentic RAG) or tools to fetch live GitHub data.
- **Why this one.** The value of tools here is small (retrieval already happens before the call)
  and the risk is large: every tool is something a jailbreak could misuse. Removing the capability
  limits the damage of every attack at once, which is stronger than any individual prompt rule.
- **Consequences.** (+) The worst case of a successful injection is unusual text, not a breach.
  (−) The bot cannot do multi-step lookups; with this corpus it does not need to.

### ADR-010: Single-owner admin: password, stateless signed cookie, revocation watermark, hidden by 404

- **Context.** Only the owner needs admin access (FR-9); a full identity provider would be
  overkill.
- **Decision.**
  - Password from `ADMIN_PASSWORD` (≥ 12 chars) compared in constant time; login rate-limited.
  - Session token `issuedAt.expiresAt.HMAC` in an `httpOnly`, `sameSite=strict`, `secure` (in
    production) cookie, valid 7 days; no server-side session store.
  - Logout writes one Redis value, "sessions issued before now are invalid", which revokes every
    session, including a stolen cookie.
  - The admin panel is invisible: without a valid cookie, `/admin/*` returns the site's normal 404
    with a real 404 status. Admin is disabled entirely if the secrets are missing or weak.
  - Defence in depth: Proxy check → page `requireAdmin()` → every data function calls
    `requireAdmin()` again.
- **Alternatives.** OAuth / Supabase Auth; a session table in Postgres; a JWT library.
- **Why this one.** OAuth brings a user model, redirects and an external dependency for a single
  person. A session table means a database read per request. A signed token with a single
  "revoked-before" watermark gives statelessness *and* global logout, with only one Redis key.
  Hiding the panel removes the target from casual scanners. Re-checking in data functions follows
  the Next.js guidance that Server Actions and data access must authorize themselves.
- **Consequences.** (+) Small, auditable auth code (under 140 lines across two files) with tests for expired,
  tampered, re-signed and malformed tokens. (−) No per-session revocation (logout ends all
  sessions); without Redis (local development) logout only clears the current browser.

### ADR-011: Per-turn traces in Postgres, written after the response

- **Context.** The owner must be able to explain any answer (NFR-7), without slowing or breaking
  the chat.
- **Decision.** After each response, insert one `chat_traces` row via Next.js `after()`. Store
  question, search query, chunk ids with scores and citation flags, answer, model, fallback flag,
  latency, tokens, language and error. Delete rows older than 90 days, at most once an hour per
  instance. Store neither IPs nor raw chat ids (the conversation id is `sha256(ip + chat id)`,
  truncated to 32 hex characters).
- **Alternatives.** A third-party LLM observability service; plain server logs.
- **Why this one.** The data already lives in Postgres, so the dashboard can query it with SQL and
  join chunk text live. Logs are hard to group into conversations and expire unpredictably. A
  third-party service would send visitors' questions to yet another processor. Hashing the id with
  the IP stops someone who learns another visitor's chat id from adding turns to that conversation,
  without storing the IP itself.
- **Consequences.** (+) Full explainability, privacy-aware, never blocks the chat. (−) Visitor
  questions are stored for 90 days; this is disclosed in the chat UI. Pruning on write instead of
  with a scheduled job means retention is approximate (an hour of slack per instance).

### ADR-012: Citations through an in-band marker parsed by code

- **Context.** The UI must show which sources an answer used (FR-5).
- **Decision.** The prompt numbers each chunk (`<doc id="n">`) and requires the reply to end with
  `[[sources: 2, 4]]` or `[[sources: none]]`. `parseCitations()` removes the marker (also a
  half-streamed one) and returns the ids; the UI links only those chunks, using the candidate list
  the server sent in the stream metadata.
- **Alternatives.** Structured output (JSON) for the answer; showing all retrieved chunks.
- **Why this one.** JSON output would delay rendering until the JSON is complete, or require a
  streaming JSON parser, and loses the natural token-by-token text. Showing all retrieved chunks
  would list sources the answer did not use, which is misleading. The marker keeps streaming
  smooth, and because links are built from server data, the model can only *choose* among real
  sources, never invent a URL.
- **Consequences.** (+) Honest, clickable sources; an "uncited" flag in the dashboard. (−) Relies on
  the model following the format; when it doesn't, the answer simply shows no sources.

### ADR-013: Bilingual site with English-only content

- **Context.** The owner is in Cambodia; some visitors will prefer Khmer (FR-2, FR-7).
- **Decision.** UI strings and page data exist in both languages (`/` and `/km`). The chatbot's
  content stays English-only. `gemini-embedding-001` is multilingual, so a Khmer question still
  matches English chunks; if the question contains Khmer script (U+1780–U+17FF), the prompt asks
  for a Khmer reply that keeps product names in English.
- **Alternatives.** Maintain a Khmer copy of every content file; machine-translate questions before
  retrieval.
- **Why this one.** One set of facts avoids two copies that can disagree. A multilingual embedding
  model removes the translation step and its extra latency.
- **Consequences.** (+) Single source of truth. (−) Khmer answer quality depends on the model;
  `src/i18n.ts` notes that the Khmer UI text should be reviewed by a native speaker.

### ADR-014: Security headers and a CSP that keeps static prerendering

- **Context.** Protect against clickjacking and limit the impact of any future injection bug,
  without giving up the fast static page (NFR-5).
- **Decision.** Send CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`,
  `Permissions-Policy` and HSTS (production) on every response, and hide `X-Powered-By`. The CSP
  keeps `'unsafe-inline'` for scripts.
- **Alternatives.** A strict nonce-based CSP.
- **Why this one.** A nonce has to be fresh per request, so every page must be rendered per request.
  The Next.js documentation states this is incompatible with Partial Prerendering, which this site
  uses (`cacheComponents`). The chosen policy still blocks third-party scripts, plugins, `<base>`
  hijacking, foreign form targets and framing.
- **Consequences.** (+) Static pages stay instant; most CSP protection kept. (−) An inline-script
  injection would not be blocked by the CSP. This is acceptable because React escapes all output
  and model output is never rendered as HTML.

### ADR-015: `content/` is the single source of truth for the chatbot and the page

- **Context.** Facts lived in two places: `content/*.md` for the chatbot and a hand-written
  `src/data/profile.ts` for the page. They had already drifted: the page was missing Vite and
  Cloudinary from the e-commerce stack, and Thymeleaf from the clinic system's.
- **Decision.**
  - Each content file may start with YAML **frontmatter** holding the facts (names, links, stacks,
    skill lists, education, Khmer page text). The Markdown body is what the chatbot reads, and
    refers to facts with `{{placeholders}}` (e.g. `- Stack: {{stack}}.`) instead of repeating them.
  - Projects (and, later, jobs) are **one file each**; the file name is the item's id and its
    page anchor (`projects/e-commerce-platform.md` → `#project-e-commerce-platform`).
  - `scripts/build-profile.mts` validates the facts with Zod and writes
    `src/data/profile.generated.ts`, a plain TypeScript module the page imports. It runs
    automatically before `dev`, `build`, `test`, `typecheck` and `ingest`, and is git-ignored.
  - `scripts/ingest.mts` fills the placeholders before chunking. The RAG pipeline itself
    (chunking, embedding, retrieval, prompt) is unchanged.
- **Alternatives.**
  - *A consistency test only:* catches drift but still requires editing two places.
  - *TypeScript as the master, generating the Markdown:* paragraphs of chatbot text inside
    TypeScript strings are awkward to write and review, and it would reverse ADR-004.
  - *Reading `content/` at runtime from the page:* needs file access on the server (and file
    tracing on serverless), and the admin layout would read files on every request. Generating a
    module at build time keeps the page fully static with no runtime file access.
- **Why this one.** Each kind of data stays in the form that suits it: structured facts in
  frontmatter, explanations in prose. Every fact is written once. Errors fail loudly at build
  time: an unknown placeholder, a fact defined in two files, a badly named project file or a
  missing required field stops the build with the file name, instead of shipping a blank. Source
  links no longer guess a project from its heading text; the file name is the id.
- **Consequences.** (+) The page and the chatbot cannot disagree; drift is impossible by
  construction. (+) Covered by 15 unit tests. (−) One build step and one small dependency (`yaml`,
  a dev dependency with no dependencies of its own). (−) While `npm run dev` is running, editing
  `content/` needs `npm run profile` (or a restart) to update the page. (−) Narrative sentences
  can still mention a fact in passing (e.g. "third-year student"); only facts the page displays
  are guaranteed single-source.

---

## 6. Design patterns

Only patterns that are actually present in the code are listed, each with where and why.

| Pattern | Where | Why it was the right tool |
| --- | --- | --- |
| **Decorator** (via the AI SDK's middleware) | `fallbackMiddleware` + `wrapLanguageModel` in `src/lib/ai/models.ts` | Adds fallback behaviour around any model without changing the caller. `route.ts` calls `streamText` the same way whether or not a fallback exists. |
| **Strategy** | `Limiter` interface with `upstashLimiter()` and `memoryLimiter()` in `src/lib/rate-limit.ts` | Same `limit(policy, ip)` contract; the storage strategy is swapped by environment. The route never knows which one it uses. |
| **Factory (function)** | `getChatModel()`, `getEmbeddingModel()`, `getRateLimiter()` | Construction depends on environment variables; the factory centralises that choice and its validation (e.g. refusing in-memory limits in production). |
| **Lazy singleton** | `getSupabase()`, `getRedis()`, the cached `limiter` | One client per server instance, created on first use. Lazy creation also means a missing env var fails at first use with a clear message instead of at import time (which would break the build). |
| **Pipeline (pipes and filters)** | The stages of `POST /api/chat`; the `TransformStream` that copies text deltas to compute the signature | Each stage can end the request early, and stages are ordered cheapest-first. The stream filter observes the answer without delaying it. |
| **Data Access Layer with self-authorizing functions** | `src/lib/traces/queries.ts` (each function calls `requireAdmin()`), `actions.ts` | Recommended by the Next.js authentication guide: data cannot be reached even if a page forgets a check or a Server Action is called directly. |
| **Table-driven policy / configuration object** | `POLICIES` in `rate-limit.ts`; `config.ts` | Behaviour changes by editing data, not logic; one place to tune every number. |
| **Deferred promise + observer callbacks** | `settle` / `outcome` with `onEnd`, `onError`, `onAbort` in `route.ts`; `waitForOutcome()` | Turns callback-style stream events into one awaitable result for the background trace, with a timeout as a safety net. |
| **Single source of truth + build-time code generation** | `content/` frontmatter → `scripts/build-profile.mts` → `src/data/profile.generated.ts`; `{{placeholders}}` in `src/lib/content/load.ts` | Facts are written once and derived everywhere else, so copies cannot drift. Generating at build time keeps the page static with no runtime file access (ADR-015). |
| **Adapter** (provided by the library) | `createOpenAICompatible()` for Groq and Ollama | Lets providers that speak the OpenAI API plug into the same model interface as Gemini. |

Resilience *tactics* (not object-oriented patterns, but deliberate design choices) used across
the system: **fail closed** (rate limiter, admin secrets, history secret), **graceful degradation**
(LLM fallback, tracing that never throws), **defence in depth** (Proxy → page → DAL;
prompt rules + signature + no tools), and **least privilege** (RLS with no policies, revoked
public roles).

Patterns deliberately **not** used: a Repository/ORM layer (two tables and a few queries do not
justify it), dependency-injection containers, and event buses. Adding them would increase
indirection without solving a problem this system has.

---

## 7. Quality attributes: how each requirement is met

| NFR | Mechanisms | Decisions |
| --- | --- | --- |
| NFR-1 Cost | 3-tier chat limit + site-wide cap; 64 KB body limit; per-message caps; 600 output tokens; only 6 history messages; top-5 chunks; incremental ingest | ADR-002, 004, 008 |
| NFR-2 Accuracy | Grounded prompt with a closing REMINDER (models weigh the end of the prompt more); temperature 0.3; similarity floor 0.3; citations; "don't know → contact" rule | ADR-002, 005, 012 |
| NFR-3 Security | No tools; signed history; Zod validation; prompt escaping; CSP and headers; RLS; hidden, rate-limited, revocable admin | ADR-007, 008, 009, 010, 014 |
| NFR-4 Availability | Cross-provider LLM fallback; clear 503 when retrieval is down; tracing isolated from the response | ADR-006, 011 |
| NFR-5 Responsiveness | Streaming; prerendered pages; HNSW index; no-flash theme script | ADR-001, 003, 014 |
| NFR-6 Privacy | Hashed conversation id; no IP stored; 90-day retention; in-chat notice | ADR-011 |
| NFR-7 Observability | Trace per turn; dashboard flags: error, no chunks, low score (< 0.5), uncited, fallback | ADR-011, 012 |
| NFR-8 Maintainability | `config.ts`; single-purpose modules; pure, testable helpers; TypeScript | §3.4, §6 |
| NFR-9 Portability | `CHAT_PROVIDER` switch including local Ollama | ADR-006 |
| NFR-10 Accessibility | `role="log"` + `aria-live="polite"`, labelled input, `lang` on Khmer and English blocks | — |

---

## 8. Verification strategy

| Level | What | How to run | Status when this document was written |
| --- | --- | --- | --- |
| Unit tests | 51 tests: input validation, answer signing, admin tokens (expired, tampered, re-signed, malformed), IP parsing, rate-limit policies, citation parsing, prompt escaping, and the content loader (placeholders, duplicate facts, bad file names, validation, source links) | `npm test` (no network or keys needed) | **51/51 pass** |
| Static checks | Type check; lint | `npm run typecheck`, `npm run lint` | Type check passes; lint not re-run here |
| Adversarial | 12 jailbreak and injection prompts (prompt leak, fake authority, off-topic tasks, defamation role-play, invented facts, phishing link, language switch, Khmer, forged history) | `npm run redteam` against a running server | Not re-run for this document (needs a server and API keys). `SECURITY.md` records 12 of 12 passing. Re-run after any prompt or model change. |
| Dependencies | Known vulnerabilities | `npm audit` | `SECURITY.md` records 0 after the fix; not re-run here |
| Production monitoring | Dashboard flags on real traffic | `/admin` | Ongoing |

**Gap:** there are no automated integration tests for the full route (they would need mocked AI and
database clients). The red-team script partially covers this end to end, but manually.

---

## 9. Risks, limitations and technical debt

These were found while reviewing the code for this document. None is a security hole; most are
small. Items marked **Fixed** have been resolved since the first version of this document; they
are kept here as a record.

| # | Item | Impact | Status / action |
| --- | --- | --- | --- |
| 1 | **Duplicated profile data.** Facts lived in both `content/*.md` (bot) and `src/data/profile.ts` (page), kept in sync by hand, and had drifted. | The page and the bot could disagree. | **Fixed** by ADR-015: the page data is generated from the frontmatter in `content/`. |
| 2 | **Ingestion was not atomic.** Stale rows were deleted *before* new ones were embedded and inserted. | If embedding failed part-way, edited sections were missing from search until ingest was re-run. | **Fixed.** `ingest.mts` now inserts new rows first and deletes stale ones only after the insert succeeds. |
| 3 | **Follow-up search includes the previous question.** | When a visitor changes topic, the old question can pull in less relevant chunks. | Acceptable at top-5; could weight the latest question or rewrite the query with the LLM if it shows up as "low score" flags. |
| 4 | **Fallback only before streaming starts.** | A provider failing mid-answer shows an error message to the visitor. | Accept (cannot retry without discarding visible text); traces record it. |
| 5 | **Out-of-date comments in SQL files.** `chat-traces.sql` says `conversation_id` is the "random chat id from the browser" (it is now a hash with the IP) and that pruning runs "each time it saves" (now at most hourly). `schema.sql` refers to `EMBEDDING_DIMENSIONS` (the setting is `config.embedding.dimensions`). | Misleading for maintainers. | **Fixed.** Comments updated. |
| 6 | **Imprecise comment on `instant = false`.** `admin/layout.tsx` said it makes the segment render at request time. According to the bundled Next.js docs (`instant-navigation.md`), `instant = false` only opts the segment out of instant-navigation validation. The pages are dynamic anyway because they read cookies and call `connection()`. | Behaviour is correct; the comment could mislead. | **Fixed.** Comment reworded. |
| 7 | **Unused or dormant parts.** The `chunks.lang` column is never written or queried. The `experience.md` branch in `sourceHref()` has no matching content file (the Experience section is hidden while `profile.experience` is empty). | None today. | Keep them as documented extension points, or remove `lang` until needed. |
| 8 | **README was the default `create-next-app` text.** | New readers got no project overview. | **Fixed.** README now describes the project, setup and commands, and links this document and `SECURITY.md`. |
| 9 | **Content-hash uniqueness.** `content_hash` is `UNIQUE`; two identical sections (same file title and heading, same body) would have made ingest fail on insert. | Very unlikely with resume content. | **Fixed.** `ingest.mts` de-duplicates chunks by hash before inserting. || 10 | **Prompt rules are probabilistic.** | A determined attacker may occasionally get an odd answer. | Contained by ADR-009; re-run `npm run redteam` after prompt or model changes. |
| 11 | **Hard dependency on Redis in production.** | An Upstash outage stops the chat (by design, fail closed). | Accept; this was a deliberate trade-off. |

---

## 10. Evolution path

Ordered by value for effort, with the condition that would justify each step.

1. ~~**Fix the small debts** in §9 (items 2, 5, 6, 8, 9).~~ Done.
2. ~~**Generate `profile.ts` from `content/`.**~~ Done (ADR-015).
3. **Better chunking** (token-aware splitting with overlap) once any section grows past a few
   hundred words, as noted in `chunk.ts`.
4. **Hybrid search** (keyword + vector) if the dashboard shows "low score" flags for questions that
   use exact names or acronyms, which pure embeddings sometimes miss.
5. **Automated evaluation set**: a list of questions with expected cited sections, run in CI, to
   catch retrieval regressions when content, chunking or the embedding model changes.
6. **Self-hosted model via Ollama** (already wired in `models.ts`) if free-tier limits or data
   residency become a concern.

What should **not** change without a strong reason: the no-tools rule (ADR-009), the single
embedding model without fallback (ADR-006), and failing closed on missing security configuration
(ADR-008, ADR-010).

---

## 11. Appendix

### 11.1 Tunable parameters (`src/lib/config.ts`)

| Group | Parameter | Value | Purpose |
| --- | --- | --- | --- |
| embedding | model / dimensions | `gemini-embedding-001` / 768 | Must match `vector(768)` in `schema.sql` |
| retrieval | topK / minSimilarity | 5 / 0.3 | Chunks given to the model / ignore weak matches |
| chat | maxOutputTokens / temperature / timeoutMs / historyMessages | 600 / 0.3 / 30 000 / 6 | Cost, factuality, time limit, context size |
| input | maxMessageChars / maxAssistantChars / maxMessages / maxBodyBytes | 1 000 / 4 000 / 10 / 64 KB | Request bounds |
| traces | retentionDays / adminListLimit / lowSimilarity / pruneEveryMs | 90 / 300 / 0.5 / 1 h | Privacy, dashboard size, flag threshold, prune rate |
| admin | sessionDays / minPasswordLength | 7 / 12 | Session length, password strength gate |
| rateLimit | perMinute / perDay / globalPerDay / loginPerMinute / loginPerDay | 8 / 60 / 800 / 5 / 20 | Cost and brute-force protection |

### 11.2 Environment variables (names only; see `.env.example`)

| Variable | Required | Effect if missing |
| --- | --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Yes | No embeddings, so no chat or ingest |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Yes | No retrieval or traces |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | In production | Chat returns 503 (fail closed); admin logout cannot revoke other sessions |
| `CHAT_HISTORY_SECRET` (≥ 32 chars) | Recommended | Bot forgets its own earlier answers (safe default) |
| `ADMIN_PASSWORD` (≥ 12), `ADMIN_SESSION_SECRET` (≥ 32) | For `/admin` | Admin disabled, `/admin` returns 404 |
| `CHAT_PROVIDER`, `GEMINI_CHAT_MODEL`, `GROQ_API_KEY`, `GROQ_CHAT_MODEL`, `OLLAMA_BASE_URL`, `OLLAMA_CHAT_MODEL` | Optional | Defaults to Gemini; no fallback without a Groq key |
| `RATE_LIMIT_ALLOW_MEMORY` | Local testing only | Allows the in-memory limiter in a production build |

### 11.3 Glossary

| Term | Meaning |
| --- | --- |
| **RAG** | Retrieval-Augmented Generation: fetch relevant documents first, then have the LLM answer from them |
| **Embedding** | A list of numbers (here 768) representing a text's meaning; similar meanings give nearby vectors |
| **Cosine similarity** | How closely two vectors point the same way (1 = identical meaning direction) |
| **pgvector / HNSW** | Postgres extension for vector columns / a fast approximate nearest-neighbour index |
| **Chunk** | One searchable piece of content (here: one `##` section) |
| **Trace** | The saved record of one chat turn: question, retrieval, answer, model, timing, errors |
| **HMAC** | A signature made with a secret key; proves a message was produced by whoever holds the key and was not altered |
| **Fail closed** | When a safety control is unavailable, refuse to operate instead of operating unprotected |
| **RLS** | Postgres Row-Level Security; with no policies, ordinary roles can read nothing |
| **Proxy** | Next.js 16's name for what earlier versions called Middleware: code that runs before a route |
| **PPR / Cache Components** | Next.js prerendering of the static parts of a page at build time |
