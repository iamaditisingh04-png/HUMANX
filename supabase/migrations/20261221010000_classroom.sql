-- HUMANX Phase 9: virtual anatomy classrooms.
--
-- Authority: students can READ their rooms (Row Level Security) but cannot write any classroom
-- table directly. Every change goes through a SECURITY DEFINER function below that checks the
-- caller's role, the room's status and expiry, the state version and per-member limits. Supabase
-- Realtime then delivers the committed rows to members (it applies the same read policies).
--
-- Privacy: members see each other's display name, symbol and role only. No learning record, email
-- or progress is ever written to these tables. Rooms and everything in them are deleted 30 days
-- after they end (purge_finished_rooms, run whenever a room is created).
-- Requires 20261221000000_learning.sql (profiles).

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  host_id uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 3 and 80),
  topic text check (topic is null or char_length(topic) <= 60),
  objectives text[] not null default '{}' check (cardinality(objectives) <= 5),
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz
);

create table public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  avatar text not null,
  role text not null check (role in ('host', 'presenter', 'participant')),
  muted boolean not null default false,
  removed boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);

create table public.room_state (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  version integer not null default 0,
  state jsonb not null default '{}'::jsonb check (pg_column_size(state) < 16384),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- Append-only record of what happened: the recap is built from this and nothing else.
create table public.room_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid,
  kind text not null,
  data jsonb not null default '{}'::jsonb
);
create index room_events_room on public.room_events (room_id, id);

create table public.room_checks (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 80),
  opened_by uuid,
  opened_at timestamptz not null default now(),
  closes_at timestamptz not null,
  closed_at timestamptz
);
create index room_checks_room on public.room_checks (room_id, opened_at);

create table public.room_answers (
  check_id uuid not null references public.room_checks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  given jsonb not null check (pg_column_size(given) < 1024),
  at timestamptz not null default now(),
  primary key (check_id, user_id)            -- one answer per member per check
);

create table public.room_chat (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('chat', 'question')),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  at timestamptz not null default now(),
  answered boolean not null default false,
  hidden boolean not null default false
);
create index room_chat_room on public.room_chat (room_id, id);

-- ---------------------------------------------------------------- read access
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_state enable row level security;
alter table public.room_events enable row level security;
alter table public.room_checks enable row level security;
alter table public.room_answers enable row level security;
alter table public.room_chat enable row level security;

revoke all on public.rooms, public.room_members, public.room_state, public.room_events, public.room_checks, public.room_answers, public.room_chat from anon;
-- No insert/update/delete for students: only the functions below write.
revoke insert, update, delete on public.rooms, public.room_members, public.room_state, public.room_events, public.room_checks, public.room_answers, public.room_chat from authenticated;

/** True when the caller belongs to the room and has not been removed (left members keep read access for the recap). */
create function public.is_room_member(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.room_members m where m.room_id = p_room and m.user_id = auth.uid() and not m.removed);
$$;
revoke execute on function public.is_room_member(uuid) from public, anon;
grant execute on function public.is_room_member(uuid) to authenticated;

create policy "members read rooms" on public.rooms for select to authenticated using (public.is_room_member(id));
create policy "members read members" on public.room_members for select to authenticated using (public.is_room_member(room_id));
create policy "members read state" on public.room_state for select to authenticated using (public.is_room_member(room_id));
create policy "members read events" on public.room_events for select to authenticated using (public.is_room_member(room_id));
create policy "members read checks" on public.room_checks for select to authenticated using (public.is_room_member(room_id));
create policy "own answers only" on public.room_answers for select to authenticated using (user_id = (select auth.uid()));
create policy "members read visible chat" on public.room_chat for select to authenticated using (public.is_room_member(room_id) and not hidden);

-- Realtime delivers committed changes of these tables to members (read policies apply).
alter publication supabase_realtime add table public.rooms, public.room_members, public.room_state, public.room_checks, public.room_chat;

-- ---------------------------------------------------------------- helpers

/** The caller's role in a live room, or null (not a member, removed, left, room ended or expired). */
create function public._room_role(p_room uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.role from public.room_members m join public.rooms r on r.id = m.room_id
  where m.room_id = p_room and m.user_id = auth.uid() and not m.removed and m.left_at is null
    and r.status <> 'ended' and r.expires_at > now();
$$;

/** Host, or the presenter (who has control while presenting). */
create function public._can_control(p_room uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public._room_role(p_room) in ('host', 'presenter'), false)
     and (select status from public.rooms where id = p_room) = 'active';
$$;

create function public._log(p_room uuid, p_kind text, p_data jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.room_events (room_id, actor, kind, data) values (p_room, auth.uid(), p_kind, p_data);
$$;

create function public._fail(p_message text) returns void language plpgsql as $$
begin raise exception '%', p_message using errcode = 'P0001'; end $$;

revoke execute on function public._room_role(uuid), public._can_control(uuid), public._log(uuid, text, jsonb), public._fail(text) from public, anon, authenticated;

/** Deletes rooms (and their chat, checks and answers) 30 days after they ended or expired. */
create function public.purge_finished_rooms() returns void
language sql security definer set search_path = '' as $$
  delete from public.rooms where coalesce(ended_at, expires_at) < now() - interval '30 days';
$$;
revoke execute on function public.purge_finished_rooms() from public, anon, authenticated;

-- ---------------------------------------------------------------- rooms

create function public.create_room(p_title text, p_topic text, p_objectives text[], p_hours integer)
returns table (id uuid, code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_code text;
  v_id uuid;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if v_uid is null then perform public._fail('not signed in'); end if;
  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found then perform public._fail('create a profile first'); end if;
  if p_hours is null or p_hours < 1 or p_hours > 8 then perform public._fail('a session lasts 1 to 8 hours'); end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 80 then perform public._fail('title must be 3 to 80 characters'); end if;
  if exists (select 1 from unnest(coalesce(p_objectives, '{}')) o where char_length(btrim(o)) not between 1 and 140) or cardinality(coalesce(p_objectives, '{}')) > 5 then
    perform public._fail('up to 5 objectives of up to 140 characters');
  end if;
  if (select count(*) from public.rooms r where r.host_id = v_uid and r.status <> 'ended' and r.expires_at > now()) >= 3 then
    perform public._fail('you already host 3 open sessions');
  end if;
  perform public.purge_finished_rooms();
  loop
    v_code := (select string_agg(substr(v_alphabet, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 8));
    exit when not exists (select 1 from public.rooms r where r.code = v_code);
  end loop;
  insert into public.rooms (code, host_id, title, topic, objectives, expires_at)
  values (v_code, v_uid, btrim(p_title), nullif(p_topic, ''), coalesce((select array_agg(btrim(o)) from unnest(p_objectives) o), '{}'), now() + make_interval(hours => p_hours))
  returning rooms.id into v_id;
  insert into public.room_members (room_id, user_id, display_name, avatar, role) values (v_id, v_uid, v_profile.display_name, v_profile.avatar, 'host');
  insert into public.room_state (room_id, state) values (v_id, jsonb_build_object('presenting', false));
  perform public._log(v_id, 'created', jsonb_build_object('title', btrim(p_title), 'topic', p_topic));
  return query select v_id, v_code;
end $$;

create function public.join_room(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_room public.rooms;
  v_member public.room_members;
begin
  if v_uid is null then perform public._fail('not signed in'); end if;
  select * into v_profile from public.profiles p where p.id = v_uid;
  if not found then perform public._fail('create a profile first'); end if;
  select * into v_room from public.rooms r where r.code = upper(btrim(p_code));
  if not found or v_room.status = 'ended' or v_room.expires_at <= now() then perform public._fail('no open session has that code'); end if;
  select * into v_member from public.room_members m where m.room_id = v_room.id and m.user_id = v_uid;
  if found and v_member.removed then perform public._fail('you were removed from this session'); end if;
  if not found and (select count(*) from public.room_members m where m.room_id = v_room.id and not m.removed and m.left_at is null) >= 60 then
    perform public._fail('this session is full');
  end if;
  if found then
    -- Rejoining. The original host takes the room back if nobody holds it.
    update public.room_members m set left_at = null, display_name = v_profile.display_name, avatar = v_profile.avatar,
      role = case when v_room.host_id = v_uid and v_room.status = 'paused' then 'host' else m.role end
    where m.room_id = v_room.id and m.user_id = v_uid;
    if v_room.host_id = v_uid and v_room.status = 'paused' then
      update public.rooms r set status = 'active' where r.id = v_room.id;
    end if;
  else
    insert into public.room_members (room_id, user_id, display_name, avatar, role) values (v_room.id, v_uid, v_profile.display_name, v_profile.avatar, 'participant');
  end if;
  perform public._log(v_room.id, 'joined', jsonb_build_object('name', v_profile.display_name));
  return v_room.id;
end $$;

create function public.leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public._room_role(p_room);
  v_next uuid;
begin
  if v_role is null then return; end if;
  update public.room_members m set left_at = now(), role = case when m.role = 'participant' then m.role else 'participant' end
  where m.room_id = p_room and m.user_id = v_uid;
  perform public._log(p_room, 'left', jsonb_build_object('role', v_role));
  if v_role = 'host' then
    -- The presenter becomes host; with no presenter the room pauses until the host returns or it expires.
    select m.user_id into v_next from public.room_members m
    where m.room_id = p_room and m.role = 'presenter' and not m.removed and m.left_at is null limit 1;
    if v_next is not null then
      update public.room_members m set role = 'host' where m.room_id = p_room and m.user_id = v_next;
      update public.rooms r set host_id = v_next where r.id = p_room;
      perform public._log(p_room, 'host_changed', jsonb_build_object('reason', 'host left'));
    else
      update public.rooms r set status = 'paused' where r.id = p_room;
      update public.room_state s set state = s.state || '{"presenting": false}'::jsonb, version = s.version + 1, updated_at = now() where s.room_id = p_room;
      perform public._log(p_room, 'paused', '{}'::jsonb);
    end if;
  end if;
end $$;

create function public.end_room(p_room uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public._room_role(p_room) is distinct from 'host' then perform public._fail('only the host can end the session'); end if;
  update public.room_checks c set closed_at = now() where c.room_id = p_room and c.closed_at is null;
  update public.rooms r set status = 'ended', ended_at = now() where r.id = p_room;
  perform public._log(p_room, 'ended', '{}'::jsonb);
end $$;

-- ---------------------------------------------------------------- roles and moderation

create function public.set_member_role(p_room uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if public._room_role(p_room) is distinct from 'host' then perform public._fail('only the host can change roles'); end if;
  if p_role not in ('host', 'presenter', 'participant') then perform public._fail('unknown role'); end if;
  if not exists (select 1 from public.room_members m where m.room_id = p_room and m.user_id = p_user and not m.removed and m.left_at is null) then
    perform public._fail('that person is not in the session');
  end if;
  if p_role = 'host' then
    if p_user = v_uid then return; end if;
    update public.room_members m set role = 'participant' where m.room_id = p_room and m.user_id = v_uid;
    update public.room_members m set role = 'host' where m.room_id = p_room and m.user_id = p_user;
    update public.rooms r set host_id = p_user where r.id = p_room;
    perform public._log(p_room, 'host_changed', jsonb_build_object('reason', 'handed over'));
  elsif p_role = 'presenter' then
    if p_user = v_uid then perform public._fail('the host already has control'); end if;
    -- One presenter at a time.
    update public.room_members m set role = 'participant' where m.room_id = p_room and m.role = 'presenter';
    update public.room_members m set role = 'presenter' where m.room_id = p_room and m.user_id = p_user;
    perform public._log(p_room, 'presenter_changed', '{}'::jsonb);
  else
    if p_user = v_uid then perform public._fail('hand the host role to someone first'); end if;
    update public.room_members m set role = 'participant' where m.room_id = p_room and m.user_id = p_user;
  end if;
end $$;

create function public.moderate_member(p_room uuid, p_user uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public._room_role(p_room) is distinct from 'host' then perform public._fail('only the host can moderate'); end if;
  if p_user = auth.uid() then perform public._fail('you cannot moderate yourself'); end if;
  if p_action = 'mute' then update public.room_members m set muted = true where m.room_id = p_room and m.user_id = p_user;
  elsif p_action = 'unmute' then update public.room_members m set muted = false where m.room_id = p_room and m.user_id = p_user;
  elsif p_action = 'remove' then
    update public.room_members m set removed = true, role = 'participant', left_at = now() where m.room_id = p_room and m.user_id = p_user;
    perform public._log(p_room, 'removed', '{}'::jsonb);
  else perform public._fail('unknown action');
  end if;
end $$;

-- ---------------------------------------------------------------- shared 3D state

/**
 * Applies a change made against version p_version. A stale version is refused (the client then
 * reloads the state); so of two racing changes, the one made against the latest state wins.
 * Allowed keys only; structure ids are checked by HUMANX's route before this is called, and again
 * by every client before use.
 */
create function public.update_room_state(p_room uuid, p_version integer, p_patch jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_state public.room_state;
  v_key text;
begin
  if not public._can_control(p_room) then perform public._fail('only the presenter or host can change the view'); end if;
  if jsonb_typeof(p_patch) <> 'object' or pg_column_size(p_patch) > 8192 then perform public._fail('bad change'); end if;
  for v_key in select jsonb_object_keys(p_patch) loop
    if v_key not in ('selected', 'focus', 'highlight', 'hidden', 'isolated', 'layer', 'activity', 'presenting', 'annotations') then
      perform public._fail('unknown field ' || v_key);
    end if;
  end loop;
  if p_patch ? 'annotations' and (jsonb_typeof(p_patch -> 'annotations') <> 'array' or jsonb_array_length(p_patch -> 'annotations') > 20) then
    perform public._fail('up to 20 annotations');
  end if;
  select * into v_state from public.room_state s where s.room_id = p_room for update;
  if v_state.version <> p_version then perform public._fail('stale'); end if;
  update public.room_state s set state = s.state || p_patch, version = s.version + 1, updated_at = now(), updated_by = auth.uid()
  where s.room_id = p_room;
  -- What the recap needs: structures shown, activities started, annotations added.
  if p_patch ? 'selected' and p_patch ->> 'selected' is not null then perform public._log(p_room, 'shown', jsonb_build_object('structure', p_patch ->> 'selected')); end if;
  if p_patch ? 'focus' and jsonb_typeof(p_patch -> 'focus') = 'object' then perform public._log(p_room, 'focused', jsonb_build_object('structures', p_patch -> 'focus' -> 'ids')); end if;
  if p_patch ? 'activity' and jsonb_typeof(p_patch -> 'activity') = 'object' then perform public._log(p_room, 'activity', p_patch -> 'activity'); end if;
  if p_patch ? 'annotations' and jsonb_array_length(p_patch -> 'annotations') > jsonb_array_length(coalesce(v_state.state -> 'annotations', '[]'::jsonb)) then
    perform public._log(p_room, 'annotated', p_patch -> 'annotations' -> -1);
  end if;
  return v_state.version + 1;
end $$;

-- ---------------------------------------------------------------- chat and questions

create function public.post_message(p_room uuid, p_kind text, p_body text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id bigint;
begin
  if public._room_role(p_room) is null then perform public._fail('you are not in this session'); end if;
  if (select m.muted from public.room_members m where m.room_id = p_room and m.user_id = v_uid) then perform public._fail('the host has muted you'); end if;
  if p_kind not in ('chat', 'question') then perform public._fail('unknown kind'); end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 500 then perform public._fail('messages are 1 to 500 characters'); end if;
  -- At most 6 messages a minute, and not two within 2 seconds.
  if (select count(*) from public.room_chat c where c.room_id = p_room and c.user_id = v_uid and c.at > now() - interval '1 minute') >= 6
     or exists (select 1 from public.room_chat c where c.room_id = p_room and c.user_id = v_uid and c.at > now() - interval '2 seconds') then
    perform public._fail('slow down: too many messages');
  end if;
  insert into public.room_chat (room_id, user_id, kind, body) values (p_room, v_uid, p_kind, btrim(p_body)) returning id into v_id;
  if p_kind = 'question' then perform public._log(p_room, 'question', jsonb_build_object('message', v_id)); end if;
  return v_id;
end $$;

create function public.moderate_message(p_room uuid, p_message bigint, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public._room_role(p_room) not in ('host', 'presenter') or public._room_role(p_room) is null then perform public._fail('only the host or presenter can do that'); end if;
  if p_action = 'hide' then
    if public._room_role(p_room) <> 'host' then perform public._fail('only the host can remove messages'); end if;
    update public.room_chat c set hidden = true where c.room_id = p_room and c.id = p_message;
  elsif p_action = 'answered' then update public.room_chat c set answered = true where c.room_id = p_room and c.id = p_message;
  else perform public._fail('unknown action');
  end if;
end $$;

-- ---------------------------------------------------------------- live checks

create function public.open_check(p_room uuid, p_question text, p_seconds integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public._can_control(p_room) then perform public._fail('only the presenter or host can start a check'); end if;
  if p_seconds is null or p_seconds < 15 or p_seconds > 600 then perform public._fail('a check lasts 15 seconds to 10 minutes'); end if;
  update public.room_checks c set closed_at = now() where c.room_id = p_room and c.closed_at is null;
  insert into public.room_checks (room_id, question_id, opened_by, closes_at) values (p_room, p_question, auth.uid(), now() + make_interval(secs => p_seconds)) returning id into v_id;
  perform public._log(p_room, 'check_opened', jsonb_build_object('check', v_id, 'question', p_question));
  return v_id;
end $$;

create function public.close_check(p_room uuid, p_check uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public._can_control(p_room) then perform public._fail('only the presenter or host can close a check'); end if;
  update public.room_checks c set closed_at = now() where c.id = p_check and c.room_id = p_room and c.closed_at is null;
  if found then perform public._log(p_room, 'check_closed', jsonb_build_object('check', p_check)); end if;
end $$;

create function public.answer_check(p_check uuid, p_given jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_check public.room_checks;
begin
  select * into v_check from public.room_checks c where c.id = p_check;
  if not found or public._room_role(v_check.room_id) is null then perform public._fail('you are not in this session'); end if;
  if v_check.closed_at is not null or v_check.closes_at <= now() then perform public._fail('this check has closed'); end if;
  if pg_column_size(p_given) > 1000 then perform public._fail('bad answer'); end if;
  insert into public.room_answers (check_id, user_id, given) values (p_check, auth.uid(), p_given);
exception when unique_violation then
  perform public._fail('you have already answered');
end $$;

/** How many have answered (no answers shown) — for the presenter while the check is open. */
create function public.check_count(p_check uuid) returns integer
language plpgsql stable security definer set search_path = '' as $$
declare v_room uuid := (select c.room_id from public.room_checks c where c.id = p_check);
begin
  if v_room is null or not public.is_room_member(v_room) then perform public._fail('you are not in this session'); end if;
  return (select count(*) from public.room_answers a where a.check_id = p_check);
end $$;

/** Totals per answer, without who gave them; only once the check has closed. HUMANX grades them. */
create function public.check_totals(p_check uuid) returns table (given jsonb, n integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_check public.room_checks;
begin
  select * into v_check from public.room_checks c where c.id = p_check;
  if not found or not public.is_room_member(v_check.room_id) then perform public._fail('you are not in this session'); end if;
  if v_check.closed_at is null and v_check.closes_at > now() then perform public._fail('results are shown when the check closes'); end if;
  return query select a.given, count(*)::integer from public.room_answers a where a.check_id = p_check group by a.given;
end $$;

-- Only signed-in users may call the room functions.
revoke execute on function
  public.create_room(text, text, text[], integer), public.join_room(text), public.leave_room(uuid), public.end_room(uuid),
  public.set_member_role(uuid, uuid, text), public.moderate_member(uuid, uuid, text), public.update_room_state(uuid, integer, jsonb),
  public.post_message(uuid, text, text), public.moderate_message(uuid, bigint, text), public.open_check(uuid, text, integer),
  public.close_check(uuid, uuid), public.answer_check(uuid, jsonb), public.check_count(uuid), public.check_totals(uuid)
from public, anon;
grant execute on function
  public.create_room(text, text, text[], integer), public.join_room(text), public.leave_room(uuid), public.end_room(uuid),
  public.set_member_role(uuid, uuid, text), public.moderate_member(uuid, uuid, text), public.update_room_state(uuid, integer, jsonb),
  public.post_message(uuid, text, text), public.moderate_message(uuid, bigint, text), public.open_check(uuid, text, integer),
  public.close_check(uuid, uuid), public.answer_check(uuid, jsonb), public.check_count(uuid), public.check_totals(uuid)
to authenticated;
