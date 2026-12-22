-- HUMANX Phase 8: student profiles and learning progress.
--
-- Principle: store what the student did (append-only events); XP, streaks, mastery, the revision
-- queue and achievements are computed from those events, so none of them can be inflated by hand.
-- Every table is private to its owner through Row Level Security. Nothing here is readable by
-- other students, and the anonymous role has no access at all.

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 32 and display_name !~ '[<>{}\\]'),
  avatar text not null default 'pulse' check (avatar in ('pulse', 'neuron', 'helix', 'lung', 'bone', 'cell')),
  level text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- learning events
create table public.learning_events (
  -- Made by the client, so a retried upload is never counted twice.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'explored',               -- a topic looked at long enough to count (3 s)
    'answered',               -- one question, right or wrong
    'quiz_completed',         -- a HUMANX Intelligence quiz (score = fraction right)
    'tour_completed',         -- a guided tour (Explorer or Immersive Mode)
    'simulation_completed',   -- every question of a Living Human lesson answered
    'guide_completed',        -- a guided dissection finished
    'investigation_completed',-- a Pathology Lab investigation finished (score = assessment)
    'pathology_tour_completed',
    'tutor_question',         -- a question asked to the AI tutor (activity, not assessment)
    'revision_completed'      -- a revision quiz from the revision queue (score)
  )),
  ref text not null check (char_length(ref) between 1 and 80),
  topic text check (topic is null or char_length(topic) <= 60),
  system text check (system is null or system in ('skeletal', 'muscular', 'nervous', 'cardiovascular', 'respiratory', 'digestive', 'urinary', 'reproductive', 'endocrine', 'lymphatic', 'integumentary')),
  correct boolean,
  score real check (score is null or (score >= 0 and score <= 1)),
  world text not null check (world in ('hub', 'explorer', 'journey', 'living', 'dissection', 'pathology', 'arena', 'intelligence', 'immersive', 'learning', 'library')),
  at timestamptz not null,
  received_at timestamptz not null default now(),
  -- No events from the future, and none older than HUMANX's progress features.
  check (at <= received_at + interval '10 minutes' and at >= timestamptz '2026-01-01'),
  check ((kind = 'answered') = (correct is not null))
);
create index learning_events_user_at on public.learning_events (user_id, at desc);

-- ---------------------------------------------------------------- resume points
-- Where to pick up an unfinished activity (one row per kind of activity).
create table public.resume_points (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity text not null check (activity in ('tour', 'path')),
  state jsonb not null check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 2048),
  updated_at timestamptz not null default now(),
  primary key (user_id, activity)
);

-- ---------------------------------------------------------------- access control
alter table public.profiles enable row level security;
alter table public.learning_events enable row level security;
alter table public.resume_points enable row level security;

revoke all on public.profiles, public.learning_events, public.resume_points from anon;

create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: create" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Events are append-only: no update policy exists. Students may delete their own history.
create policy "own events: read" on public.learning_events for select to authenticated using (user_id = (select auth.uid()));
create policy "own events: add" on public.learning_events for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own events: delete" on public.learning_events for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.learning_events from authenticated;

create policy "own resume points" on public.resume_points for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- At most 2000 events per student per day (a ceiling against runaway clients, far above real use).
create function public.limit_learning_events() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.learning_events
      where user_id = new.user_id and received_at > now() - interval '1 day') >= 2000 then
    raise exception 'daily event limit reached' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger learning_events_limit before insert on public.learning_events
  for each row execute function public.limit_learning_events();

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------- account deletion
-- Deletes the caller's own account; profiles, events and resume points go with it (on delete cascade).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
