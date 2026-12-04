// Central place for every tunable number. Change behaviour here, not deep in code.

import { profile } from '../data/profile';

export const config = {
  // Whose portfolio this is – used in chunks (for better search) and in the prompt.
  // Comes from content/about.md, so the name and email are written in one place only.
  owner: {
    name: profile.name,
    contact: `email at ${profile.links.email}`,
  },
  embedding: {
    model: 'gemini-embedding-001', // multilingual (incl. Khmer) – keep this stable!
    dimensions: 768, // must match vector(768) in supabase/schema.sql
  },
  retrieval: {
    topK: 5, // chunks handed to the LLM
    minSimilarity: 0.3, // ignore weakly related chunks
  },
  chat: {
    maxOutputTokens: 600, // caps cost + stops rambling
    temperature: 0.3, // low = factual, less creative
    timeoutMs: 30_000,
    historyMessages: 6, // how much conversation the model sees
  },
  input: {
    maxMessageChars: 1000, // every visitor message, not just the newest
    maxAssistantChars: 4000, // a past answer (600 tokens ≈ 2,400 chars, plus headroom)
    maxMessages: 10, // the browser only sends the last `chat.historyMessages`; small margin
    maxBodyBytes: 64 * 1024, // whole request body; anything bigger is rejected unread
  },
  traces: {
    retentionDays: 90, // older chat traces are deleted automatically
    adminListLimit: 300, // most recent traces loaded into the /admin list
    lowSimilarity: 0.5, // /admin flags answers whose best chunk scored below this
    pruneEveryMs: 60 * 60_000, // delete old traces at most once an hour (per server instance)
  },
  admin: {
    sessionDays: 7, // how long an /admin login lasts
    minPasswordLength: 12, // shorter ADMIN_PASSWORD → /admin stays disabled
  },
  rateLimit: {
    perMinute: 8, // per visitor IP
    perDay: 60, // per visitor IP
    globalPerDay: 800, // whole site – protects the free-tier quota
    loginPerMinute: 5, // /admin password attempts per IP (separate from the chat's budget)
    loginPerDay: 20,
  },
} as const;

/** Read a required env var or fail loudly with a helpful message. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}. See .env.example.`);
  }
  return value;
}
