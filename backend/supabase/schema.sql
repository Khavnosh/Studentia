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
-- Runs as the caller. The backend uses service_role (bypasses RLS); if a
-- non-service role calls this, RLS on note_embeddings still scopes to the caller.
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

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Defense in depth: the Next.js backend talks to PostgREST with the
-- service_role key (which bypasses RLS), but any other role — anon,
-- authenticated, or a leaked restricted key — can only touch its own rows.
-- `auth.uid()` is the GoTrue user id, which equals users.id / notes.user_id.
-- ---------------------------------------------------------------------------

alter table users enable row level security;
alter table notes enable row level security;
alter table note_embeddings enable row level security;

-- users -------------------------------------------------------------------
drop policy if exists users_select_own on users;
create policy users_select_own on users
  for select to authenticated
  using (auth.uid() = id);

drop policy if exists users_insert_own on users;
create policy users_insert_own on users
  for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists users_update_own on users;
create policy users_update_own on users
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists users_delete_own on users;
create policy users_delete_own on users
  for delete to authenticated
  using (auth.uid() = id);

-- notes -------------------------------------------------------------------
drop policy if exists notes_select_own on notes;
create policy notes_select_own on notes
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists notes_insert_own on notes;
create policy notes_insert_own on notes
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists notes_update_own on notes;
create policy notes_update_own on notes
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists notes_delete_own on notes;
create policy notes_delete_own on notes
  for delete to authenticated
  using (auth.uid() = user_id);

-- note_embeddings ---------------------------------------------------------
drop policy if exists note_embeddings_select_own on note_embeddings;
create policy note_embeddings_select_own on note_embeddings
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists note_embeddings_insert_own on note_embeddings;
create policy note_embeddings_insert_own on note_embeddings
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists note_embeddings_update_own on note_embeddings;
create policy note_embeddings_update_own on note_embeddings
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists note_embeddings_delete_own on note_embeddings;
create policy note_embeddings_delete_own on note_embeddings
  for delete to authenticated
  using (auth.uid() = user_id);

-- Privileges ----------------------------------------------------------------
-- Table grants are separate from RLS. Without these, PostgREST returns
-- 42501 permission denied even for service_role on freshly created tables.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on users to service_role;
grant select, insert, update, delete on notes to service_role;
grant select, insert, update, delete on note_embeddings to service_role;

grant select, insert, update, delete on users to authenticated;
grant select, insert, update, delete on notes to authenticated;
grant select, insert, update, delete on note_embeddings to authenticated;

grant execute on function match_notes(uuid, vector, int, float) to authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant execute on functions to authenticated, service_role;
