-- Speed with many records. Nothing in this file changes who may see or do what.

-- Access rules ---------------------------------------------------------------------

-- Some rules called a function for every record that the database looked at. With thousands of
-- students one page then needed thousands of calls. These functions find once for each request
-- what belongs to the caller, and the rules compare with that list.

create function private.classes_joined() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select class_id from public.class_members
    where student_id = (select auth.uid()) and (select private.is_part_open('classes'));
$$;
create function private.classes_taught() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.classes where teacher_id = (select auth.uid())
    and (select private.has_role('teacher')) and (select private.is_part_open('classes'));
$$;
-- Work of any state in the classes that the caller teaches.
create function private.work_set() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.assignments where class_id in (select private.classes_taught());
$$;
-- Tests that belong to published work in the classes of the caller.
create function private.tests_given() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select a.quiz_id from public.assignments a join public.class_members m on m.class_id = a.class_id
    where m.student_id = (select auth.uid()) and a.is_published and a.quiz_id is not null;
$$;
revoke execute on function private.classes_joined(), private.classes_taught(), private.work_set(), private.tests_given()
  from public;
grant execute on function private.classes_joined(), private.classes_taught(), private.work_set(), private.tests_given()
  to authenticated;

alter policy "Read own classes" on public.classes
  using (teacher_id = (select auth.uid()) or id in (select private.classes_joined()));
alter policy "Read memberships" on public.class_members
  using (student_id = (select auth.uid()) or class_id in (select private.classes_taught()));
alter policy "Class reads" on public.class_announcements
  using (class_id in (select private.classes_joined()) or class_id in (select private.classes_taught()));
alter policy "Class reads" on public.class_resources
  using (class_id in (select private.classes_joined()) or class_id in (select private.classes_taught()));
alter policy "Read assignments" on public.assignments
  using ((is_published and class_id in (select private.classes_joined())) or class_id in (select private.classes_taught()));
alter policy "Read submissions" on public.assignment_submissions
  using (student_id = (select auth.uid()) or assignment_id in (select private.work_set()));
alter policy "Read permitted quizzes" on public.quizzes
  using (owner_id = (select auth.uid()) or id in (select private.tests_given()));
alter policy "Read pages" on public.past_paper_pages
  using (exists (select 1 from public.past_papers p where p.id = paper_id
    and (p.user_id = (select auth.uid()) or (p.sharing <> 'private' and (select private.is_reviewer())))));

-- The first page of every student ----------------------------------------------------

-- As before, but the results start from the student's own tests instead of all tests of a subject.
create or replace function public.student_dashboard()
returns jsonb language sql stable set search_path = '' as $$
  with results as (
    select q.subject_id, count(*) as quizzes, round(100 * sum(a.score) / nullif(sum(a.max_score), 0)) as percent
    from public.quiz_attempts a join public.quizzes q on q.id = a.quiz_id
    where a.user_id = (select auth.uid()) and a.status = 'graded' group by q.subject_id
  )
  select jsonb_build_object(
    'sessions', (select coalesce(jsonb_agg(x), '[]') from (
      select s.id, s.title, s.mode, s.updated_at, sub.name as subject from public.learning_sessions s
      left join public.subjects sub on sub.id = s.subject_id
      where s.user_id = (select auth.uid()) order by s.updated_at desc limit 4) x),
    'subjects', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
      select sub.id, sub.name, sub.code, t.topics, t.practised, coalesce(r.quizzes, 0) as quizzes, r.percent
      from public.student_subjects ss join public.subjects sub on sub.id = ss.subject_id
      cross join lateral (
        select count(*) as topics, count(p.topic_id) as practised
        from public.units u join public.topics t on t.unit_id = u.id
        left join public.topic_progress p on p.topic_id = t.id and p.user_id = ss.user_id
        where u.subject_id = sub.id) t
      left join results r on r.subject_id = sub.id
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

-- For administrators ----------------------------------------------------------------

-- As before, but the requests of the period are read once and not three times.
create or replace function public.admin_ai_report(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := date_trunc('day', now(), 'Asia/Kolkata') - make_interval(days => least(greatest(p_days, 1), 90) - 1);
begin
  perform private.require_role('admin');
  return (
    with requests as materialized (
      select (created_at at time zone 'Asia/Kolkata')::date as day, model, purpose, count(*) as n,
        count(*) filter (where status = 'failed') as failed, sum(cost_usd) as cost, sum(input_tokens) as input_tokens,
        sum(output_tokens) as output_tokens, sum(latency_ms) as latency, count(latency_ms) as timed
      from public.ai_requests where created_at >= since group by 1, 2, 3)
    select jsonb_build_object(
      'by_day', (select coalesce(jsonb_agg(x order by x.day), '[]') from (
        select d.day, coalesce(sum(r.n), 0) as requests, coalesce(sum(r.cost), 0) as cost, coalesce(sum(r.failed), 0) as failed
        from (select (g at time zone 'Asia/Kolkata')::date as day from generate_series(since, now(), interval '1 day') g) d
        left join requests r using (day) group by d.day) x),
      'by_model', (select coalesce(jsonb_agg(x order by x.cost desc), '[]') from (
        select model, purpose, sum(n) as requests, sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
          sum(cost) as cost, round(sum(latency) / nullif(sum(timed), 0)) as latency_ms, sum(failed) as failed
        from requests group by model, purpose) x),
      'failures', (select coalesce(jsonb_agg(x), '[]') from (
        select created_at, purpose, model, error_code from public.ai_requests
        where status = 'failed' and created_at >= since order by created_at desc limit 20) x)));
end;
$$;
