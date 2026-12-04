-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- It creates the vector table and the similarity-search function used by the chatbot.

-- 1. Enable pgvector (adds the `vector` column type and distance operators).
create extension if not exists vector;

-- 2. One row per chunk of your content.
--    768 dimensions must match config.embedding.dimensions in src/lib/config.ts.
create table if not exists chunks (
  id            bigserial primary key,
  source        text        not null,           -- file the chunk came from, e.g. "projects/chatbot.md"
  section       text        not null,           -- heading path, e.g. "Projects > Portfolio Chatbot"
  content       text        not null,           -- the text the LLM will read
  content_hash  text        not null unique,    -- lets ingest skip unchanged chunks
  lang          text        not null default 'en', -- ready for Khmer ('km') later
  embedding     vector(768) not null,
  created_at    timestamptz not null default now()
);

-- 3. Approximate-nearest-neighbour index for fast cosine search.
create index if not exists chunks_embedding_idx
  on chunks using hnsw (embedding vector_cosine_ops);

-- 4. Lock the table down: RLS on with NO policies means the public (anon) key
--    can read nothing. Only the server-side secret key (which bypasses RLS) can.
alter table chunks enable row level security;

-- 5. Similarity search. `<=>` is cosine distance, so similarity = 1 - distance.
create or replace function match_chunks(
  query_embedding vector(768),
  match_count     int   default 5,
  min_similarity  float default 0.3
)
returns table (id bigint, source text, section text, content text, similarity float)
language sql stable
set search_path = public, extensions
as $$
  select c.id, c.source, c.section, c.content,
         1 - (c.embedding <=> query_embedding) as similarity
  from chunks c
  where 1 - (c.embedding <=> query_embedding) >= min_similarity
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- 6. Privileges. Newer Supabase projects don't auto-grant SQL-created tables to the API roles.
--    The server's secret key acts as `service_role`; the public roles get nothing.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.chunks to service_role;
grant usage, select on sequence public.chunks_id_seq to service_role;
grant execute on function public.match_chunks(vector, int, float) to service_role;

revoke all on table public.chunks from anon, authenticated;
revoke execute on function public.match_chunks(vector, int, float) from anon, authenticated, public;
