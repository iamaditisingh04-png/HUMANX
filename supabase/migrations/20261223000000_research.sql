-- HUMANX Phase 11: the Research Lab's personal library (saved papers, private notes, collections,
-- bookmarked passages, reading and search history). Run after the three earlier migrations.
--
-- One row per student, readable and writable only by that student. The document is checked by
-- the app (features/research/library.ts) before it is stored; the database bounds its size.
-- No research content is stored here beyond the bibliographic fields the student saved.

create table public.research_library (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 524288),
  updated_at timestamptz not null default now()
);

alter table public.research_library enable row level security;

create policy "own research library: read" on public.research_library
  for select to authenticated using (user_id = auth.uid());
create policy "own research library: create" on public.research_library
  for insert to authenticated with check (user_id = auth.uid());
create policy "own research library: change" on public.research_library
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own research library: delete" on public.research_library
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.research_library from anon;

create trigger research_library_touch before update on public.research_library
  for each row execute function public.touch_updated_at();
