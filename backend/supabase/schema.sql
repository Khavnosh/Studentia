-- Studentia schema for Supabase PostgreSQL + pgvector.
-- Run in the Supabase SQL editor (or `psql`) once per project.

create extension if not exists vector;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  email text not null unique,
  -- Unused when Supabase Auth is enabled (passwords live in auth.users).
  -- Kept for the local in-memory/password fallback path.
  password_hash text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  title text not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_id_idx on notes (user_id);

-- 768 dims matches Gemini text-embedding-004 (see backend/src/lib/gemini.ts).
create table if not exists note_embeddings (
  note_id uuid primary key references notes (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  embedding vector(768) not null,
  updated_at timestamptz not null default now()
);

create index if not exists note_embeddings_user_id_idx on note_embeddings (user_id);
create index if not exists note_embeddings_ivfflat
  on note_embeddings using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- Similarity search for the chat RAG pipeline (diagram: "Similarity Search PGVector").
create or replace function match_notes(
  p_user_id uuid,
  query_embedding vector(768),
  match_count int default 3,
  match_threshold float default 0.0
)
returns table (note_id uuid, similarity float)
language sql
stable
as $$
  select
    ne.note_id,
    1 - (ne.embedding <=> query_embedding) as similarity
  from note_embeddings ne
  where ne.user_id = p_user_id
    and 1 - (ne.embedding <=> query_embedding) >= match_threshold
  order by ne.embedding <=> query_embedding
  limit match_count;
$$;
