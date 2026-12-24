-- Version 0.11: closes the weaknesses found in the security audit (docs/SECURITY_AUDIT.md).

-- Limits on ordinary actions --------------------------------------------------
-- AI requests already have limits. This is for everything else that a person, or a program
-- using their account, could repeat thousands of times.

create table private.action_counts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  used int not null,
  primary key (user_id, action)
);
alter table private.action_counts enable row level security;
-- Nobody outside can reach this table either. Now it is closed twice, like all the others.
alter table private.ai_presets enable row level security;

-- Counts one action and says whether it is still within the limit. If the caller raises an
-- error afterwards the count is undone, so a refused action does not extend the waiting time.
create function private.within_limit(p_user uuid, p_action text, p_max int, p_period interval)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  seconds numeric := extract(epoch from p_period);
  this_window timestamptz := to_timestamp(floor(extract(epoch from now()) / seconds) * seconds);
  n int;
begin
  insert into private.action_counts as c (user_id, action, window_start, used)
  values (p_user, p_action, this_window, 1)
  on conflict (user_id, action) do update
    set used = case when c.window_start = excluded.window_start then c.used + 1 else 1 end,
        window_start = excluded.window_start
  returning used into n;
  return n <= p_max;
end;
$$;

-- The code PT429 makes the web API answer with "429 Too Many Requests".
create function private.require_limit(p_action text, p_max int, p_period interval)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.within_limit((select auth.uid()), p_action, p_max, p_period) then
    raise exception 'You have done this many times in a short while. Please wait and try again later.'
      using errcode = 'PT429';
  end if;
end;
$$;

-- The same for tables that the browser adds rows to. The backend has no signed-in user here.
create function private.limit_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    perform private.require_limit(tg_table_name, tg_argv[0]::int, interval '1 day');
  end if;
  return new;
end;
$$;
create trigger limit_rows before insert on public.learning_sessions
  for each row execute function private.limit_rows('100');
create trigger limit_rows before insert on public.uploads
  for each row execute function private.limit_rows('60');
create trigger limit_rows before insert on public.quizzes
  for each row execute function private.limit_rows('100');
create trigger limit_rows before insert on public.quiz_attempts
  for each row execute function private.limit_rows('200');
create trigger limit_rows before insert on public.classes
  for each row execute function private.limit_rows('20');
create trigger limit_rows before insert on public.class_announcements
  for each row execute function private.limit_rows('60');
create trigger limit_rows before insert on public.class_resources
  for each row execute function private.limit_rows('100');
create trigger limit_rows before insert on public.assignments
  for each row execute function private.limit_rows('60');

-- For the backend, which acts for the person whose token it checked.
create function public.allow_action(p_user uuid, p_action text, p_max int, p_minutes int)
returns boolean language sql security definer set search_path = '' as $$
  select private.within_limit(p_user, p_action, p_max, make_interval(mins => p_minutes));
$$;
grant execute on function public.allow_action(uuid, text, int, int) to service_role;

-- The web API of the database calls this before every request. Requests that only read cannot be
-- counted, because the database writes nothing for them. All others are counted for each person:
-- nobody clicks five times a second for a whole minute.
create function public.count_request() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('transaction_read_only') = 'on' or (select auth.uid()) is null then return; end if;
  perform private.require_limit('request', 300, interval '1 minute');
end;
$$;
-- Visitors as well: without this permission every request of a visitor would fail.
revoke execute on function public.count_request() from public;
grant execute on function public.count_request() to anon, authenticated, service_role;
alter role authenticator set pgrst.db_pre_request = 'public.count_request';
notify pgrst, 'reload config';

-- Tests in a class ------------------------------------------------------------

-- Students get the questions of a class test only from get_attempt, which needs a started
-- attempt. Reading the tables directly would show them before the clock starts.
drop policy "Read permitted questions" on public.questions;
create policy "Read permitted questions" on public.questions for select to authenticated
  using (owner_id = (select auth.uid())
    -- Administrators see shared content, but not the private practice of students.
    or ((in_bank or owner_id is null) and (select private.has_role('admin')))
    or (in_bank and (select private.has_role('teacher'))));
drop policy "Read permitted quiz questions" on public.quiz_questions;
create policy "Read own quiz questions" on public.quiz_questions for select to authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id and q.owner_id = (select auth.uid())));

-- A class test can be taken only as part of its assignment. A second, free attempt would show
-- the right answers before the one that counts.
create or replace function public.start_attempt(p_quiz uuid, p_assignment uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
  minutes int;
begin
  if not private.is_active() or not private.can_take_quiz(p_quiz) then
    raise exception 'You cannot open this quiz.' using errcode = '42501';
  end if;
  if p_assignment is null then
    if not exists (select 1 from public.quizzes q where q.id = p_quiz and q.owner_id = me) then
      raise exception 'Open this quiz from the assignment in your class.' using errcode = '42501';
    end if;
  elsif not exists (
    select 1 from public.assignments a where a.id = p_assignment and a.quiz_id = p_quiz
      and a.is_published and private.belongs_to(a.class_id)) then
    raise exception 'This assignment is not available.' using errcode = '42501';
  end if;
  -- Reopening a quiz continues the unfinished attempt, so the timer cannot be reset.
  select id into new_id from public.quiz_attempts
    where quiz_id = p_quiz and user_id = me and assignment_id is not distinct from p_assignment
      and (status = 'in_progress' or p_assignment is not null)
    order by started_at desc limit 1;
  if new_id is not null then
    return new_id;
  end if;
  select time_limit_minutes into minutes from public.quizzes where id = p_quiz;
  insert into public.quiz_attempts (quiz_id, user_id, assignment_id, deadline)
  values (p_quiz, me, p_assignment, now() + make_interval(mins => minutes)) returning id into new_id;
  return new_id;
end;
$$;

-- Hints are sent only for practice, or after the answers were handed in. "now" lets the page
-- show the right time that is left when the clock of the computer is wrong.
create or replace function public.get_attempt(p_attempt uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  a public.quiz_attempts;
  is_teacher boolean;
begin
  select * into a from public.quiz_attempts where id = p_attempt;
  is_teacher := a.assignment_id is not null and exists (
    select 1 from public.assignments s where s.id = a.assignment_id and private.teaches(s.class_id));
  if a.id is null or not private.is_active() or not (a.user_id = (select auth.uid()) or is_teacher) then
    raise exception 'Attempt not found.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'id', a.id, 'status', a.status, 'started_at', a.started_at, 'deadline', a.deadline, 'now', now(),
    'submitted_at', a.submitted_at, 'is_late', a.is_late, 'score', a.score, 'max_score', a.max_score,
    'assignment_id', a.assignment_id, 'is_teacher', is_teacher,
    'quiz', (select jsonb_build_object('id', z.id, 'title', z.title, 'kind', z.kind, 'subject', s.name)
             from public.quizzes z join public.subjects s on s.id = z.subject_id where z.id = a.quiz_id),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'options', q.options,
          'hint', case when z.kind = 'practice' or a.submitted_at is not null then q.hint else '' end,
          'points', q.points, 'origin', q.origin, 'source', q.source, 'checked', q.in_bank, 'topic', t.name
        ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
          'correct_option', k.correct_option, 'model_answer', k.model_answer, 'explanation', k.explanation,
          'option', x.option, 'response', x.response, 'score', x.score, 'feedback', x.feedback, 'graded_by', x.graded_by)
        end order by qq.position), '[]')
      from public.quiz_questions qq
      join public.quizzes z on z.id = qq.quiz_id
      join public.questions q on q.id = qq.question_id
      join public.question_answers k on k.question_id = q.id
      left join public.topics t on t.id = q.topic_id
      left join public.attempt_answers x on x.attempt_id = a.id and x.question_id = q.id
      where qq.quiz_id = a.quiz_id));
end;
$$;

-- Pictures --------------------------------------------------------------------

-- A path is exactly <person>/<random name>.<type>. Without this rule a path such as
-- "me/../someone-else/photo.jpg" could be saved, and the backend would follow it.
alter table public.uploads add constraint uploads_path_shape check (
  storage_path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$');

create function private.has_picture_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 60 from storage.objects
  where bucket_id = 'uploads' and name like (select auth.uid())::text || '/%';
$$;
grant execute on function private.has_picture_room() to authenticated;

drop policy "Students use their own upload folder" on storage.objects;
create policy "Read own pictures" on storage.objects for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "Delete own pictures" on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "Add own pictures" on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(jpg|png|webp)$')
    and (select private.is_active()) and (select private.has_picture_room()));

-- Other actions ---------------------------------------------------------------

-- An unknown code gives an empty result. An error would undo the count, and with it the limit
-- on guessing.
create or replace function public.join_class(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare found_class public.classes;
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  perform private.require_limit('join_class', 20, interval '1 hour');
  select * into found_class from public.classes where join_code = upper(trim(p_code)) and not is_archived;
  if found_class.id is null then
    return null;
  end if;
  if found_class.teacher_id = (select auth.uid()) then
    raise exception 'You teach this class.' using errcode = '22023';
  end if;
  insert into public.class_members (class_id, student_id) values (found_class.id, (select auth.uid()))
    on conflict do nothing;
  return found_class.id;
end;
$$;

create or replace function public.report_content(p_reason text, p_message bigint default null, p_question uuid default null,
  p_exam_question uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare text_copy text;
begin
  if not private.is_active() then
    raise exception 'You cannot report this.' using errcode = '42501';
  end if;
  if p_message is not null then
    select content into text_copy from public.messages where id = p_message and user_id = (select auth.uid());
  elsif p_question is not null then
    select prompt into text_copy from public.questions where id = p_question
      and (private.can_see_question(id) or (in_bank and private.has_role('teacher')));
  elsif p_exam_question is not null then
    select prompt into text_copy from public.important_questions where id = p_exam_question;
  end if;
  if text_copy is null then
    raise exception 'You cannot report this.' using errcode = '42501';
  end if;
  perform private.require_limit('report', 20, interval '1 day');
  insert into public.content_reports (reporter_id, message_id, question_id, exam_question_id, excerpt, reason)
  values ((select auth.uid()), p_message, p_question, p_exam_question, left(text_copy, 4000), trim(p_reason));
end;
$$;

-- Visitors can call this, so the text that has to be compared with every paper stays short.
create or replace function public.search_papers(p_query text)
returns table (name text, code text, semester int, slug text, stream text, year int)
language sql stable set search_path = '' as $$
  with wanted as (
    -- The three characters with a special meaning in a pattern are searched for as they are.
    select regexp_replace(left(trim(p_query), 80), '([\\%_])', '\\\1', 'g') as text
  )
  select s.name, s.code, s.semester, p.slug, p.short_name, v.from_year
  from wanted w
  join public.subjects s on s.name ilike '%' || w.text || '%' or s.code ilike w.text || '%'
  join public.syllabus_versions v on v.id = s.syllabus_version_id
  join public.programmes p on p.id = v.programme_id
  where char_length(w.text) >= 2 and p.slug is not null and s.is_active and p.is_active
  order by s.name not ilike w.text || '%', s.name, p.short_name, v.from_year desc
  limit 60;
$$;

-- Deleting a subject or an assignment had to read these whole tables to find what belongs to it.
create index on public.questions (subject_id);
create index on public.quiz_attempts (assignment_id);

-- Streams share papers, but search engines should list each one only once. So a paper now also says
-- where it is at home: in the first stream and year with the same questions.
create or replace function public.exam_paper(p_stream text, p_year int, p_code text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'code', s.code, 'name', s.name, 'semester', s.semester, 'elective_group', s.elective_group,
    'stream', p.short_name, 'programme', p.degree || ', ' || p.branch,
    'version', jsonb_build_object('label', v.label, 'source_url', v.source_url),
    'home', (
      select p2.slug || '/' || v2.from_year
      from public.subjects s2
      join public.syllabus_versions v2 on v2.id = s2.syllabus_version_id
      join public.programmes p2 on p2.id = v2.programme_id
      where s2.code = s.code and s2.name = s.name and s2.is_active and p2.is_active and p2.slug is not null
        and array(select set_id from public.subject_question_sets where subject_id = s2.id order by set_id)
          = array(select set_id from public.subject_question_sets where subject_id = s.id order by set_id)
      order by p2.area, p2.branch, v2.from_year
      limit 1),
    'sets', (
      select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title,
        'checked', q.verification = 'verified') order by l.position), '[]')
      from public.subject_question_sets l join public.question_sets q on q.id = l.set_id
      where l.subject_id = s.id),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'marks', i.marks, 'topic', i.topic,
        'prompt', i.prompt, 'answer', i.answer, 'is_core', i.is_core)
        order by i.marks, l.position, i.position), '[]')
      from public.subject_question_sets l join public.important_questions i on i.set_id = l.set_id
      where l.subject_id = s.id))
  from public.subjects s
  join public.syllabus_versions v on v.id = s.syllabus_version_id
  join public.programmes p on p.id = v.programme_id
  where p.slug = p_stream and v.from_year = p_year and s.code = p_code and s.is_active and p.is_active
  limit 1;
$$;

-- A suspended administrator cannot help anyone, so they do not count as the one who stays.
create or replace function public.can_delete_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.user_roles where user_id = p_user and role = 'admin')
    or exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
      where r.role = 'admin' and r.user_id <> p_user and p.status = 'active');
$$;
