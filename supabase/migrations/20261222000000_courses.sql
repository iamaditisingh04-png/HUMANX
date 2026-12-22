-- HUMANX Phase 10: Faculty Studio and courses.
-- Run after 20261221000000_learning.sql and 20261221010000_classroom.sql.
--
-- Roles are granted in the database only. The first institution administrator is added by hand in the
-- SQL editor (see README → Faculty Studio). Nothing a browser sends can make someone faculty.
--
-- A course is one structured JSON document (modules → lessons → blocks) validated by the Next.js route
-- (src/features/courses/model.ts) and re-validated whenever it is read. Publishing copies the draft to
-- `published`, so students always see a fixed version while faculty keep editing.

-- ---------------------------------------------------------------- roles

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now()
);

create table public.staff (
  user_id uuid not null references auth.users (id) on delete cascade,
  institution_id uuid not null references public.institutions (id) on delete cascade,
  role text not null check (role in ('faculty', 'admin')),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, institution_id)
);
create index staff_institution on public.staff (institution_id);

create function public.is_staff(p_institution uuid, p_admin boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff s
    where s.user_id = auth.uid() and s.institution_id = p_institution and (not p_admin or s.role = 'admin')
  );
$$;

-- ---------------------------------------------------------------- courses

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  access text not null default 'open' check (access in ('open', 'code')),
  enroll_code text unique check (enroll_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  draft jsonb not null check (jsonb_typeof(draft) = 'object' and pg_column_size(draft) < 262144),
  draft_version integer not null default 0,
  published jsonb check (published is null or (jsonb_typeof(published) = 'object' and pg_column_size(published) < 262144)),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'published') = (published is not null))
);
create index courses_owner on public.courses (owner_id, updated_at desc);
create index courses_institution on public.courses (institution_id);
create index courses_published on public.courses (published_at desc) where status = 'published';
create trigger courses_touch before update on public.courses for each row execute function public.touch_updated_at();

-- The owner, or an administrator of the course's institution.
create function public.can_edit_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course
      and (c.owner_id = auth.uid() or public.is_staff(c.institution_id, true))
      and public.is_staff(c.institution_id)
  );
$$;

create table public.enrollments (
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  primary key (course_id, user_id)
);
create index enrollments_user on public.enrollments (user_id);

create function public.is_enrolled(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.enrollments e where e.course_id = p_course and e.user_id = auth.uid());
$$;

-- What a student did in a course: a block opened and finished, or one answer (graded by the database).
create table public.course_progress (
  id bigint generated always as identity primary key,
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^[a-z0-9-]{4,36}$'),
  block_id text not null check (block_id ~ '^[a-z0-9-]{4,36}$'),
  kind text not null check (kind in ('block_done', 'answer')),
  question_id text check (question_id ~ '^[a-z0-9-]{4,36}$'),
  given text check (char_length(given) <= 200),
  correct boolean,
  at timestamptz not null default now(),
  check ((kind = 'answer') = (question_id is not null and correct is not null))
);
create index course_progress_user on public.course_progress (course_id, user_id, at);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  lesson_id text check (lesson_id ~ '^[a-z0-9-]{4,36}$'),
  title text not null check (char_length(title) between 3 and 100),
  description text not null default '' check (char_length(description) <= 600),
  due_at timestamptz,
  requirement text not null default 'complete' check (requirement in ('complete', 'pass')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index assignments_course on public.assignments (course_id, due_at);

-- Classroom sessions can be started from a course lesson.
alter table public.rooms add column course_id uuid references public.courses (id) on delete set null;
alter table public.rooms add column lesson_id text check (lesson_id ~ '^[a-z0-9-]{4,36}$');

-- Course answers also feed the student's own learning record.
alter table public.learning_events drop constraint if exists learning_events_world_check;
alter table public.learning_events add constraint learning_events_world_check
  check (world in ('hub', 'explorer', 'journey', 'living', 'dissection', 'pathology', 'arena', 'intelligence', 'immersive', 'learning', 'library', 'course'));

-- ---------------------------------------------------------------- access

alter table public.institutions enable row level security;
alter table public.staff enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.course_progress enable row level security;
alter table public.assignments enable row level security;

revoke all on public.institutions, public.staff, public.courses, public.enrollments, public.course_progress, public.assignments from anon;
revoke insert, update, delete on public.institutions, public.staff, public.courses, public.enrollments, public.course_progress from authenticated;
revoke update on public.assignments from authenticated;

create policy "staff see their institution" on public.institutions for select to authenticated using (public.is_staff(id));
create policy "own role, admins see all" on public.staff for select to authenticated
  using (user_id = auth.uid() or public.is_staff(institution_id, true));
-- Published courses are visible to signed-in students; drafts only to people who can edit them.
create policy "published or editable" on public.courses for select to authenticated
  using (status = 'published' or public.can_edit_course(id));
create policy "own enrollments" on public.enrollments for select to authenticated using (user_id = auth.uid());
create policy "own progress" on public.course_progress for select to authenticated using (user_id = auth.uid());
create policy "enrolled or editor" on public.assignments for select to authenticated
  using (public.is_enrolled(course_id) or public.can_edit_course(course_id));
create policy "editor adds" on public.assignments for insert to authenticated
  with check (public.can_edit_course(course_id) and created_by = auth.uid());
create policy "editor removes" on public.assignments for delete to authenticated using (public.can_edit_course(course_id));
-- Course drafts can include faculty-only answer notes; enrollment codes are hidden from students below.
-- (A column can only be hidden by revoking the table-wide grant and granting the visible columns.)
revoke select on public.courses from authenticated;
grant select (id, institution_id, owner_id, status, access, draft_version, published, published_at, created_at, updated_at) on public.courses to authenticated;

-- ---------------------------------------------------------------- staff management

create function public.grant_staff(p_institution uuid, p_email text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid;
begin
  if not public.is_staff(p_institution, true) then perform public._fail('only an institution administrator can add staff'); end if;
  if p_role not in ('faculty', 'admin') then perform public._fail('unknown role'); end if;
  select u.id into v_user from auth.users u where lower(u.email) = lower(btrim(p_email));
  -- The same message either way, so this cannot be used to find out who has an account.
  if v_user is null then perform public._fail('if that person has a HUMANX account, ask them to sign in once and try again'); end if;
  insert into public.staff (user_id, institution_id, role, granted_by) values (v_user, p_institution, p_role, auth.uid())
  on conflict (user_id, institution_id) do update set role = excluded.role, granted_by = excluded.granted_by;
end $$;

create function public.revoke_staff(p_institution uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_staff(p_institution, true) then perform public._fail('only an institution administrator can remove staff'); end if;
  if p_user = auth.uid() and (select count(*) from public.staff s where s.institution_id = p_institution and s.role = 'admin') <= 1 then
    perform public._fail('an institution needs at least one administrator');
  end if;
  delete from public.staff s where s.institution_id = p_institution and s.user_id = p_user;
end $$;

-- Staff list for administrators: names from profiles, never emails.
create function public.institution_staff(p_institution uuid) returns table (user_id uuid, display_name text, role text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_staff(p_institution, true) then perform public._fail('only an institution administrator can see staff'); end if;
  return query select s.user_id, coalesce(p.display_name, 'No profile yet'), s.role, s.created_at
    from public.staff s left join public.profiles p on p.id = s.user_id
    where s.institution_id = p_institution order by s.created_at;
end $$;

-- ---------------------------------------------------------------- authoring

create function public.create_course(p_institution uuid, p_draft jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not public.is_staff(p_institution) then perform public._fail('only faculty can create courses'); end if;
  if (select count(*) from public.courses c where c.owner_id = auth.uid()) >= 100 then perform public._fail('you have reached 100 courses'); end if;
  insert into public.courses (institution_id, owner_id, draft) values (p_institution, auth.uid(), p_draft) returning id into v_id;
  return v_id;
end $$;

create function public.save_course_draft(p_course uuid, p_version integer, p_draft jsonb, p_access text) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_version integer;
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot edit this course'); end if;
  if p_access not in ('open', 'code') then perform public._fail('unknown access setting'); end if;
  update public.courses c set draft = p_draft, draft_version = c.draft_version + 1, access = p_access
    where c.id = p_course and c.draft_version = p_version returning c.draft_version into v_version;
  if v_version is null then perform public._fail('stale'); end if;
  return v_version;
end $$;

create function public.course_editor_view(p_course uuid) returns table (draft jsonb, draft_version integer, enroll_code text, access text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot edit this course'); end if;
  return query select c.draft, c.draft_version, c.enroll_code, c.access from public.courses c where c.id = p_course;
end $$;

-- Publishing copies the draft the editor last saw; republishing updates what students see.
create function public.publish_course(p_course uuid, p_version integer, p_publish boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text;
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot publish this course'); end if;
  if not p_publish then
    update public.courses c set status = 'draft', published = null, published_at = null where c.id = p_course;
    return;
  end if;
  if not exists (select 1 from public.courses c where c.id = p_course and c.draft_version = p_version) then perform public._fail('stale'); end if;
  loop
    v_code := (select string_agg(substr(v_alphabet, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 8));
    exit when not exists (select 1 from public.courses c where c.enroll_code = v_code);
  end loop;
  update public.courses c set status = 'published', published = c.draft, published_at = now(),
    enroll_code = coalesce(c.enroll_code, v_code)
    where c.id = p_course;
end $$;

create function public.delete_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot delete this course'); end if;
  if exists (select 1 from public.courses c where c.id = p_course and c.status = 'published') then perform public._fail('unpublish the course first'); end if;
  delete from public.courses c where c.id = p_course;
end $$;

-- ---------------------------------------------------------------- students

create function public.enroll(p_course uuid, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_course public.courses;
begin
  if auth.uid() is null then perform public._fail('not signed in'); end if;
  select * into v_course from public.courses c where c.id = p_course and c.status = 'published';
  if not found then perform public._fail('this course is not available'); end if;
  if v_course.access = 'code' and upper(coalesce(p_code, '')) <> v_course.enroll_code then perform public._fail('that enrolment code is not right'); end if;
  insert into public.enrollments (course_id, user_id) values (p_course, auth.uid()) on conflict do nothing;
end $$;

create function public.unenroll(p_course uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.enrollments e where e.course_id = p_course and e.user_id = auth.uid();
$$;

-- Records one finished block or one answer, checked against the published course. Answers are graded
-- here against the key stored in the published document, so a student cannot mark their own answer right.
create function public.record_course_progress(p_course uuid, p_lesson text, p_block text, p_question text, p_given text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_published jsonb;
  v_block jsonb;
  v_question jsonb;
  v_attempts integer;
  v_correct boolean;
begin
  if not public.is_enrolled(p_course) then perform public._fail('enrol in the course first'); end if;
  select c.published into v_published from public.courses c where c.id = p_course and c.status = 'published';
  if v_published is null then perform public._fail('this course is not available'); end if;
  if (select count(*) from public.course_progress p where p.user_id = auth.uid() and p.at > now() - interval '1 minute') >= 60 then
    perform public._fail('slow down a little');
  end if;
  v_block := jsonb_path_query_first(v_published, '$.modules[*].lessons[*] ? (@.id == $l).blocks[*] ? (@.id == $b)',
    jsonb_build_object('l', p_lesson, 'b', p_block));
  if v_block is null then perform public._fail('that part of the course no longer exists'); end if;
  if p_question is null then
    insert into public.course_progress (course_id, user_id, lesson_id, block_id, kind) values (p_course, auth.uid(), p_lesson, p_block, 'block_done');
    return null;
  end if;
  if v_block ->> 'type' <> 'check' then perform public._fail('not a question'); end if;
  v_question := jsonb_path_query_first(v_block, '$.questions[*] ? (@.id == $q)', jsonb_build_object('q', p_question));
  if v_question is null then perform public._fail('that question no longer exists'); end if;
  select count(*) into v_attempts from public.course_progress p
    where p.user_id = auth.uid() and p.course_id = p_course and p.block_id = p_block and p.question_id = p_question;
  if coalesce((v_block ->> 'attempts')::int, 0) > 0 and v_attempts >= (v_block ->> 'attempts')::int then
    perform public._fail('no attempts left for this question');
  end if;
  v_correct := (v_question ->> 'answer') is not null and (v_question ->> 'answer') = p_given;
  insert into public.course_progress (course_id, user_id, lesson_id, block_id, kind, question_id, given, correct)
    values (p_course, auth.uid(), p_lesson, p_block, 'answer', p_question, left(p_given, 200), v_correct);
  return v_correct;
end $$;

-- ---------------------------------------------------------------- analytics (aggregate only)

-- For people who can edit the course: per student, an anonymous number instead of who they are, and only
-- what is needed to work out completion and question results. No names, emails or times of day.
create function public.course_analytics(p_course uuid) returns table (student integer, kind text, lesson_id text, block_id text, question_id text, correct boolean, attempt integer)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot see this course''s results'); end if;
  return query
    with e as (select e.user_id, (row_number() over (order by random()))::int as n from public.enrollments e where e.course_id = p_course)
    select e.n, p.kind, p.lesson_id, p.block_id, p.question_id, p.correct,
      (row_number() over (partition by p.user_id, p.block_id, p.question_id order by p.at))::int
    from public.course_progress p join e on e.user_id = p.user_id
    where p.course_id = p_course
    union all
    select e.n, 'enrolled', null, null, null, null, null from e;
end $$;

-- The studio library: courses this person can edit, with counts only.
create function public.my_courses() returns table (
  id uuid, institution_id uuid, mine boolean, status text, title text, lessons integer,
  updated_at timestamptz, published_at timestamptz, enrolled integer, active_7d integer)
language sql stable security definer set search_path = '' as $$
  select c.id, c.institution_id, c.owner_id = auth.uid(), c.status, left(coalesce(c.draft ->> 'title', ''), 100),
    coalesce(jsonb_array_length(jsonb_path_query_array(c.draft, '$.modules[*].lessons[*]')), 0)::int,
    c.updated_at, c.published_at,
    (select count(*) from public.enrollments e where e.course_id = c.id)::int,
    (select count(distinct p.user_id) from public.course_progress p where p.course_id = c.id and p.at > now() - interval '7 days')::int
  from public.courses c where public.can_edit_course(c.id)
  order by c.updated_at desc;
$$;

-- ---------------------------------------------------------------- classroom from a course

create function public.create_course_room(p_course uuid, p_lesson text, p_hours integer) returns table (id uuid, code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_course public.courses; v_room record; v_lesson jsonb;
begin
  if not public.can_edit_course(p_course) then perform public._fail('you cannot teach this course'); end if;
  select * into v_course from public.courses c where c.id = p_course and c.status = 'published';
  if not found then perform public._fail('publish the course before teaching it'); end if;
  v_lesson := jsonb_path_query_first(v_course.published, '$.modules[*].lessons[*] ? (@.id == $l)', jsonb_build_object('l', p_lesson));
  if v_lesson is null then perform public._fail('pick a lesson from the published course'); end if;
  select * into v_room from public.create_room(
    left(coalesce(v_course.published ->> 'title', 'Course') || ' · ' || coalesce(v_lesson ->> 'title', 'Lesson'), 80),
    null,
    coalesce((select array_agg(left(o, 140)) from (select jsonb_array_elements_text(coalesce(v_lesson -> 'objectives', '[]'::jsonb)) o limit 5) x), '{}'),
    p_hours);
  update public.rooms r set course_id = p_course, lesson_id = p_lesson where r.id = v_room.id;
  return query select v_room.id, v_room.code;
end $$;

-- ---------------------------------------------------------------- grants

revoke execute on function
  public.is_staff(uuid, boolean), public.can_edit_course(uuid), public.is_enrolled(uuid),
  public.grant_staff(uuid, text, text), public.revoke_staff(uuid, uuid), public.institution_staff(uuid),
  public.create_course(uuid, jsonb), public.save_course_draft(uuid, integer, jsonb, text), public.course_editor_view(uuid),
  public.publish_course(uuid, integer, boolean), public.delete_course(uuid), public.enroll(uuid, text), public.unenroll(uuid),
  public.record_course_progress(uuid, text, text, text, text), public.course_analytics(uuid), public.my_courses(),
  public.create_course_room(uuid, text, integer)
from public, anon;
grant execute on function
  public.is_staff(uuid, boolean), public.can_edit_course(uuid), public.is_enrolled(uuid),
  public.grant_staff(uuid, text, text), public.revoke_staff(uuid, uuid), public.institution_staff(uuid),
  public.create_course(uuid, jsonb), public.save_course_draft(uuid, integer, jsonb, text), public.course_editor_view(uuid),
  public.publish_course(uuid, integer, boolean), public.delete_course(uuid), public.enroll(uuid, text), public.unenroll(uuid),
  public.record_course_progress(uuid, text, text, text, text), public.course_analytics(uuid), public.my_courses(),
  public.create_course_room(uuid, text, integer)
to authenticated;
