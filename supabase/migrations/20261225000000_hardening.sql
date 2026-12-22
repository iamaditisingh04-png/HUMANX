-- HUMANX Phase 13: security and reliability hardening. Run after the five earlier migrations.
-- Nothing is dropped except one column grant; no rows are changed. Safe to run on a live project.
--
-- 1. Students could read every published course's answer keys (courses.published was granted to all
--    signed-in users, and the API returned it). Now students read courses only through
--    student_courses(), which removes custom questions' answers and explanations. Code-only courses
--    show their outline (no lesson content) until the student enrols. Explanations come from
--    course_feedback() once a question has been answered right or its attempts are used up.
-- 2. Finishing the same course block again no longer adds another 'block_done' row.

-- ---------------------------------------------------------------- 1. course content for students

create function public._course_for_student(p_doc jsonb, p_full boolean) returns jsonb
language sql immutable set search_path = '' as $$
  select p_doc || jsonb_build_object('modules', coalesce((
    select jsonb_agg(m.v || jsonb_build_object('lessons', coalesce((
      select jsonb_agg(l.v || jsonb_build_object('blocks', case when not p_full then '[]'::jsonb else coalesce((
        select jsonb_agg(case when jsonb_typeof(b.v -> 'questions') = 'array' then b.v || jsonb_build_object('questions', coalesce((
          select jsonb_agg(q.v - 'answer' - 'explain' order by q.i)
          from jsonb_array_elements(b.v -> 'questions') with ordinality as q(v, i)), '[]'::jsonb)) else b.v end order by b.i)
        from jsonb_array_elements(case when jsonb_typeof(l.v -> 'blocks') = 'array' then l.v -> 'blocks' else '[]'::jsonb end) with ordinality as b(v, i)), '[]'::jsonb) end) order by l.i)
      from jsonb_array_elements(case when jsonb_typeof(m.v -> 'lessons') = 'array' then m.v -> 'lessons' else '[]'::jsonb end) with ordinality as l(v, i)), '[]'::jsonb)) order by m.i)
    from jsonb_array_elements(case when jsonb_typeof(p_doc -> 'modules') = 'array' then p_doc -> 'modules' else '[]'::jsonb end) with ordinality as m(v, i)), '[]'::jsonb));
$$;
revoke execute on function public._course_for_student(jsonb, boolean) from public, anon, authenticated;

-- Published courses as a student may see them. p_ids limits the list (null: the catalogue, newest first).
-- full = lesson content included: open courses, or code-only courses the caller is enrolled in or edits.
create function public.student_courses(p_ids uuid[] default null)
returns table (id uuid, doc jsonb, access text, published_at timestamptz, full_content boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, public._course_for_student(c.published, x.full_content), c.access, c.published_at, x.full_content
  from public.courses c
  cross join lateral (select (c.access = 'open' or public.is_enrolled(c.id) or public.can_edit_course(c.id)) as full_content) x
  where c.status = 'published' and auth.uid() is not null and (p_ids is null or c.id = any (p_ids))
  order by c.published_at desc
  limit 200;
$$;

-- A custom question's explanation, once the caller has answered it right or used up its attempts.
create function public.course_feedback(p_course uuid, p_block text, p_question text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_block jsonb; v_question jsonb; v_right boolean; v_used integer; v_limit integer;
begin
  if not public.is_enrolled(p_course) then return null; end if;
  v_block := jsonb_path_query_first((select c.published from public.courses c where c.id = p_course and c.status = 'published'),
    '$.modules[*].lessons[*].blocks[*] ? (@.id == $b)', jsonb_build_object('b', p_block));
  v_question := jsonb_path_query_first(v_block, '$.questions[*] ? (@.id == $q)', jsonb_build_object('q', p_question));
  if v_question is null then return null; end if;
  select bool_or(p.correct), count(*) into v_right, v_used from public.course_progress p
    where p.user_id = auth.uid() and p.course_id = p_course and p.block_id = p_block and p.question_id = p_question;
  v_limit := coalesce((v_block ->> 'attempts')::int, 0);
  if coalesce(v_right, false) or (v_limit > 0 and v_used >= v_limit) then return left(v_question ->> 'explain', 600); end if;
  return null;
end $$;

revoke execute on function public.student_courses(uuid[]), public.course_feedback(uuid, text, text) from public, anon;
grant execute on function public.student_courses(uuid[]), public.course_feedback(uuid, text, text) to authenticated;

-- Students no longer read the published document directly; editors use course_editor_view().
revoke select on public.courses from authenticated;
grant select (id, institution_id, owner_id, status, access, draft_version, published_at, created_at, updated_at) on public.courses to authenticated;

-- ---------------------------------------------------------------- 2. no repeated block_done rows

create or replace function public.record_course_progress(p_course uuid, p_lesson text, p_block text, p_question text, p_given text) returns boolean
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
    -- A block counts as finished once; finishing it again records nothing new.
    if not exists (select 1 from public.course_progress p where p.user_id = auth.uid() and p.course_id = p_course
                   and p.block_id = p_block and p.kind = 'block_done') then
      insert into public.course_progress (course_id, user_id, lesson_id, block_id, kind) values (p_course, auth.uid(), p_lesson, p_block, 'block_done');
    end if;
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

-- ---------------------------------------------------------------- 3. own classroom memberships

-- Members could read memberships only while in a session, so a student's export missed sessions they
-- had left. They may now always read their own membership rows (nobody else's).
create policy "own memberships" on public.room_members for select to authenticated using (user_id = (select auth.uid()));
