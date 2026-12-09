-- Studentia RLS + grants (safe to re-run on an existing database).
-- Requires schema.sql to have been applied first.
-- Run in the Supabase SQL editor as postgres.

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

-- Verification (optional — run after the statements above):
--   select tablename, policyname, roles, cmd
--   from pg_policies
--   where schemaname = 'public'
--   order by tablename, policyname;
--   select relname, relrowsecurity from pg_class
--   where relname in ('users', 'notes', 'note_embeddings');
