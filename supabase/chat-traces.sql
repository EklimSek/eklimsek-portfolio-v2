-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run. Creates the table the chatbot writes one "trace" to per answer,
-- so the /admin panel can show how each answer was retrieved and generated.
-- Chunk TEXT is not stored here: the panel looks it up live in `chunks` by id.

-- 1. One row per chatbot answer.
create table if not exists chat_traces (
  id               bigserial   primary key,
  conversation_id  text        not null,             -- sha256(IP + browser chat id), 32 hex chars (groups turns; raw id and IP are not stored)
  created_at       timestamptz not null default now(),
  question         text        not null,             -- the visitor's latest message
  retrieval_query  text        not null,             -- the text actually embedded for search
  chunks           jsonb       not null default '[]', -- [{doc, chunk_id, source, section, similarity, cited}]
  answer           text,                             -- final answer (sources marker removed)
  model            text,                             -- model that actually answered
  used_fallback    boolean     not null default false,
  finish_reason    text,
  latency_ms       integer,
  input_tokens     integer,
  output_tokens    integer,
  lang             text,                             -- 'en' | 'km'
  error            text                              -- set only when something failed
);

create index if not exists chat_traces_created_at_idx
  on chat_traces (created_at desc);
create index if not exists chat_traces_conversation_idx
  on chat_traces (conversation_id, created_at);

-- 2. Lock it down exactly like `chunks`: RLS on, no policies, server secret key only.
alter table chat_traces enable row level security;

grant select, insert, delete on table public.chat_traces to service_role;
grant usage, select on sequence public.chat_traces_id_seq to service_role;
revoke all on table public.chat_traces from anon, authenticated;

-- Retention: the app deletes traces older than 90 days (config.traces.retentionDays)
-- when it saves a new one, at most once an hour per server instance (config.traces.pruneEveryMs),
-- so no scheduled job is needed.
