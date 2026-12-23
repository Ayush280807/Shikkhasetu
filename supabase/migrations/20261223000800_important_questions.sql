-- Important questions for every B.Tech stream, and what a curriculum of 36 streams needs.
--
-- The list of streams and papers and the questions themselves are public: they hold no personal
-- data, and a student should be able to revise without an account. Only administrators change them.

-- Streams and papers ---------------------------------------------------------

alter table public.programmes
  -- Used in the web address. A stream without one is not shown on the public pages.
  add column slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  add column short_name text not null default '' check (char_length(short_name) <= 40),
  add column area text not null default '' check (char_length(area) <= 60);
alter table public.syllabus_versions
  add column official_code text not null default '' check (char_length(official_code) <= 30);
grant insert (official_code), update (official_code) on public.syllabus_versions to authenticated;
-- Papers of one version with the same group are alternatives: a student takes one of them.
alter table public.subjects
  add column elective_group text not null default '' check (char_length(elective_group) <= 60);

update public.syllabus_versions
  set notes = 'Autonomous colleges may publish their own syllabus. Students admitted from 2026-27 follow the NEP 2020 curriculum.'
  where notes like '%NEP 2020 curriculum, which has not been added.';

-- Questions ------------------------------------------------------------------

-- Many papers share the same content, for example "Control Systems" in six streams. A set is
-- written and checked once, and then linked to every paper that needs it.
create table public.question_sets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 2 and 200),
  verification public.verification not null default 'unverified',
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz
);
create index on public.question_sets (verified_by);

create table public.important_questions (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.question_sets (id) on delete cascade,
  position int not null default 0,
  -- The three groups of an end-semester paper.
  marks int not null check (marks in (1, 5, 15)),
  topic text not null check (char_length(topic) between 2 and 120),
  prompt text not null check (char_length(prompt) between 5 and 2000),
  -- One mark: the answer. Five and fifteen marks: the points of a good answer, one on each line.
  answer text not null check (char_length(answer) between 1 and 8000),
  -- Worth revising first.
  is_core boolean not null default false
);
create index on public.important_questions (set_id, marks, position);

create table public.subject_question_sets (
  subject_id uuid not null references public.subjects (id) on delete cascade,
  set_id uuid not null references public.question_sets (id) on delete cascade,
  position int not null default 0,
  primary key (subject_id, set_id)
);
create index on public.subject_question_sets (set_id);

-- A full answer is written by the AI the first time someone asks for it. Everyone after that
-- gets the saved copy, so the same answer is never paid for twice.
create table public.exam_answers (
  question_id uuid not null references public.important_questions (id) on delete cascade,
  language public.app_language not null,
  answer text not null check (char_length(answer) between 1 and 40000),
  model text not null,
  created_at timestamptz not null default now(),
  primary key (question_id, language)
);

alter table public.content_reports
  add column exam_question_id uuid references public.important_questions (id) on delete set null;
create index on public.content_reports (exam_question_id);

-- Access ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['question_sets', 'important_questions', 'subject_question_sets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Everyone reads" on public.%I for select to anon, authenticated using (true)', t);
    execute format('create policy "Admins add" on public.%I for insert to authenticated with check ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins edit" on public.%I for update to authenticated using ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins delete" on public.%I for delete to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;

  -- These four are public now, so a paused account may read them like any visitor. Changing
  -- them still needs an active administrator who completed two-step verification.
  foreach t in array array['universities', 'programmes', 'syllabus_versions', 'subjects'] loop
    execute format('drop policy "Active accounts only" on public.%I', t);
  end loop;
end $$;

grant select on public.important_questions, public.subject_question_sets to anon, authenticated;
grant insert, update, delete on public.important_questions, public.subject_question_sets to authenticated;
-- "Checked" is a review action with its own function, and who checked it is not public.
grant select (id, slug, title, verification, verified_at) on public.question_sets to anon, authenticated;
grant insert (slug, title), update (slug, title), delete on public.question_sets to authenticated;

create policy "Visitors read" on public.universities for select to anon using (is_active);
create policy "Visitors read" on public.programmes for select to anon using (is_active);
create policy "Visitors read" on public.syllabus_versions for select to anon using (true);
create policy "Visitors read" on public.subjects for select to anon using (is_active);
grant select (id, name, short_name, is_active) on public.universities to anon;
grant select (id, university_id, degree, branch, code, semesters, is_active, slug, short_name, area)
  on public.programmes to anon;
grant select (id, programme_id, label, official_code, from_year, to_year, source_url, source_status, notes, verification)
  on public.syllabus_versions to anon;
grant select (id, syllabus_version_id, semester, code, name, is_active, elective_group) on public.subjects to anon;

alter table public.exam_answers enable row level security;
grant select, delete on public.exam_answers to authenticated;
create policy "Active accounts read" on public.exam_answers for select to authenticated
  using ((select private.is_active()));
create policy "Admins delete" on public.exam_answers for delete to authenticated
  using ((select private.has_role('admin')));

grant all on public.question_sets, public.important_questions, public.subject_question_sets,
  public.exam_answers to service_role;

-- Records --------------------------------------------------------------------

-- The same as before, but it can also name a question and a link between a paper and a set.
create or replace function private.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if (select auth.uid()) is not null then
    perform private.log_activity(tg_table_name || '.' || lower(tg_op), tg_table_name,
      coalesce(row_data ->> 'id', row_data ->> 'subject_id', row_data ->> 'question_id'),
      jsonb_strip_nulls(jsonb_build_object('name', coalesce(row_data ->> 'name', row_data ->> 'title',
        row_data ->> 'label', row_data ->> 'topic'))));
  end if;
  return null;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['question_sets', 'important_questions', 'subject_question_sets'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_change()', t);
  end loop;
end $$;
create trigger audit after delete on public.exam_answers
  for each row execute function private.audit_change();

-- "Checked" describes the questions that were read, so any later change removes the mark.
-- A saved answer to a question that has changed is thrown away.
create function private.important_question_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.question_sets set verification = 'unverified', verified_by = null, verified_at = null
    where id = coalesce(new.set_id, old.set_id) and verification = 'verified';
  if tg_op = 'UPDATE' and (new.prompt, new.answer, new.marks) is distinct from (old.prompt, old.answer, old.marks) then
    delete from public.exam_answers where question_id = new.id;
  end if;
  return null;
end;
$$;
create trigger uncheck after insert or update or delete on public.important_questions
  for each row execute function private.important_question_changed();

-- Reading --------------------------------------------------------------------
-- These run with the rights of the person who calls them.

create function public.exam_paper(p_stream text, p_year int, p_code text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'code', s.code, 'name', s.name, 'semester', s.semester, 'elective_group', s.elective_group,
    'stream', p.short_name, 'programme', p.degree || ', ' || p.branch,
    'version', jsonb_build_object('label', v.label, 'source_url', v.source_url),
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

create function public.search_papers(p_query text)
returns table (name text, code text, semester int, slug text, stream text, year int)
language sql stable set search_path = '' as $$
  with wanted as (
    -- The three characters with a special meaning in a pattern are searched for as they are.
    select regexp_replace(trim(p_query), '([\\%_])', '\\\1', 'g') as text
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

-- What the papers of a subject are about, for subjects whose syllabus text has not been added.
create function public.question_topics(p_subject uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(t.topic order by t.place), '[]') from (
    select q.title || ': ' || i.topic as topic, min(l.position * 1000 + i.position) as place
    from public.subject_question_sets l
    join public.question_sets q on q.id = l.set_id
    join public.important_questions i on i.set_id = q.id
    where l.subject_id = p_subject
    group by q.title, i.topic order by place limit 60) t;
$$;

grant execute on function public.exam_paper(text, int, text), public.search_papers(text) to anon, authenticated;
grant execute on function public.question_topics(uuid) to service_role;

-- Actions --------------------------------------------------------------------

create function public.review_question_set(p_set uuid, p_checked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.question_sets
    set verification = case when p_checked then 'verified' else 'unverified' end::public.verification,
        verified_by = case when p_checked then (select auth.uid()) end,
        verified_at = case when p_checked then now() end
    where id = p_set;
  if not found then
    raise exception 'This question set no longer exists.' using errcode = 'P0002';
  end if;
  perform private.log_activity(
    case when p_checked then 'question_sets.check' else 'question_sets.uncheck' end, 'question_sets', p_set::text);
end;
$$;

drop function public.report_content(text, bigint, uuid);
create function public.report_content(p_reason text, p_message bigint default null, p_question uuid default null,
  p_exam_question uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare text_copy text;
begin
  if p_message is not null then
    select content into text_copy from public.messages where id = p_message and user_id = (select auth.uid());
  elsif p_question is not null and (private.can_see_question(p_question) or private.has_role('teacher')) then
    select prompt into text_copy from public.questions where id = p_question;
  elsif p_exam_question is not null then
    select prompt into text_copy from public.important_questions where id = p_exam_question;
  end if;
  if text_copy is null or not private.is_active() then
    raise exception 'You cannot report this.' using errcode = '42501';
  end if;
  insert into public.content_reports (reporter_id, message_id, question_id, exam_question_id, excerpt, reason)
  values ((select auth.uid()), p_message, p_question, p_exam_question, left(text_copy, 4000), trim(p_reason));
end;
$$;

grant execute on function public.review_question_set(uuid, boolean),
  public.report_content(text, bigint, uuid, uuid) to authenticated;

-- The tutor's view of a subject, now with the topics of the question sets when there are no units.
create or replace function public.tutor_context(p_user uuid, p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  s public.learning_sessions;
  pref public.learning_preferences;
begin
  select * into s from public.learning_sessions where id = p_session and user_id = p_user;
  if s.id is null then return null; end if;
  select * into pref from public.learning_preferences where user_id = p_user;
  return jsonb_build_object(
    'mode', s.mode, 'subject_id', s.subject_id, 'language', pref.language, 'level', pref.level,
    'subject', (select jsonb_build_object('name', x.name, 'code', x.code, 'semester', x.semester,
        'university', un.short_name, 'version', v.label, 'verified', v.verification = 'verified',
        'units', (select coalesce(jsonb_agg(jsonb_build_object('number', u.number, 'title', u.title, 'content', u.content)
                  order by u.number), '[]') from public.units u where u.subject_id = x.id),
        'topics', case when exists (select 1 from public.units u where u.subject_id = x.id) then '[]'
                  else public.question_topics(x.id) end)
      from public.subjects x join public.syllabus_versions v on v.id = x.syllabus_version_id
      join public.programmes p on p.id = v.programme_id join public.universities un on un.id = p.university_id
      where x.id = s.subject_id),
    'summary', (select jsonb_build_object('text', summary, 'covers', covers_message_id)
      from public.learning_summaries where session_id = s.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'role', m.role, 'content', m.content) order by m.id), '[]')
      from (select id, role, content from public.messages where session_id = s.id order by id desc limit 8) m),
    'waiting', (select count(*) from public.messages m where m.session_id = s.id and m.id > coalesce(
      (select covers_message_id from public.learning_summaries where session_id = s.id), 0)),
    'has_sources', exists (select 1 from public.academic_resources r
      where r.status = 'approved' and (s.subject_id is null or r.subject_id = s.subject_id)),
    'memory', case when pref.memory_consented_at is null then null else jsonb_build_object(
      'weak_topics', (select coalesce(jsonb_agg(w.name), '[]') from (
        select t.name from public.topic_progress g join public.topics t on t.id = g.topic_id
        join public.units u on u.id = t.unit_id
        where g.user_id = p_user and g.answered >= 3 and g.points < 0.6 * g.max_points
          and (s.subject_id is null or u.subject_id = s.subject_id)
        order by g.points / g.max_points limit 5) w),
      'earlier', (select coalesce(jsonb_agg(e.summary), '[]') from (
        select summary from public.learning_summaries
        where user_id = p_user and session_id <> s.id and subject_id is not distinct from s.subject_id
        order by updated_at desc limit 2) e)) end);
end;
$$;

create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'new_users_7d', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'teachers', (select count(*) from public.user_roles where role = 'teacher'),
    'pending_teachers', (select count(*) from public.teacher_profiles where status = 'pending'),
    'documents_approved', (select count(*) from public.academic_resources where status = 'approved'),
    'documents_waiting', (select count(*) from public.academic_resources where status = 'review'),
    'unverified_syllabi', (select count(*) from public.syllabus_versions where verification = 'unverified'),
    'unchecked_sets', (select count(*) from public.question_sets where verification = 'unverified'),
    'open_reports', (select count(*) from public.content_reports where status = 'open'),
    'bank_questions', (select count(*) from public.questions where in_bank),
    'spent_usd', (select coalesce(sum(cost_usd), 0) from public.ai_requests where created_at >= date_trunc('month', now(), 'Asia/Kolkata')),
    'budget_usd', (select monthly_budget_usd from public.ai_limits));
end;
$$;

-- Most papers have no units, so results are counted from the marked quizzes themselves.
create or replace function public.student_dashboard()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'sessions', (select coalesce(jsonb_agg(x), '[]') from (
      select s.id, s.title, s.mode, s.updated_at, sub.name as subject from public.learning_sessions s
      left join public.subjects sub on sub.id = s.subject_id
      where s.user_id = (select auth.uid()) order by s.updated_at desc limit 4) x),
    'subjects', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
      select sub.id, sub.name, sub.code, t.topics, t.practised, r.quizzes, r.percent
      from public.student_subjects ss join public.subjects sub on sub.id = ss.subject_id
      cross join lateral (
        select count(*) as topics, count(p.topic_id) as practised
        from public.units u join public.topics t on t.unit_id = u.id
        left join public.topic_progress p on p.topic_id = t.id and p.user_id = ss.user_id
        where u.subject_id = sub.id) t
      cross join lateral (
        select count(*) as quizzes, round(100 * sum(a.score) / nullif(sum(a.max_score), 0)) as percent
        from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id
        where a.user_id = ss.user_id and a.status = 'graded' and q.subject_id = sub.id) r
      where ss.user_id = (select auth.uid())) x),
    'weak_topics', (select coalesce(jsonb_agg(x), '[]') from (
      select t.id, t.name, u.subject_id, round(100 * p.points / nullif(p.max_points, 0)) as percent, p.last_practised_at
      from public.topic_progress p join public.topics t on t.id = p.topic_id join public.units u on u.id = t.unit_id
      where p.user_id = (select auth.uid()) and p.answered >= 3 and p.points < 0.6 * p.max_points
      order by p.points / p.max_points limit 5) x),
    'assignments', (select coalesce(jsonb_agg(x), '[]') from (
      select a.id, a.title, a.due_at, c.name as class_name from public.assignments a
      join public.classes c on c.id = a.class_id
      join public.class_members m on m.class_id = c.id and m.student_id = (select auth.uid())
      where a.is_published and not exists (select 1 from public.assignment_submissions s
        where s.assignment_id = a.id and s.student_id = (select auth.uid()))
      order by a.due_at nulls last limit 5) x),
    'totals', (select jsonb_build_object(
      'conversations', (select count(*) from public.learning_sessions where user_id = (select auth.uid())),
      'quizzes', (select count(*) from public.quiz_attempts where user_id = (select auth.uid()) and status = 'graded'),
      'questions', (select count(*) from public.attempt_answers x join public.quiz_attempts a on a.id = x.attempt_id
        where a.user_id = (select auth.uid()) and a.status = 'graded' and (x.option is not null or x.response <> '')))));
$$;
