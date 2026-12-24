-- What the administration shows about the platform. Every number is counted from the records at the
-- moment of asking. Administrators see counts and codes, never what someone wrote or uploaded.

-- Use of the platform -------------------------------------------------------------

-- For looking at some days without reading everything that was ever written.
create index messages_asked_idx on public.messages (created_at) include (user_id) where role = 'user';
create index quiz_attempts_started_idx on public.quiz_attempts (started_at) include (user_id);

-- Everything that counts as using the platform.
create function private.seen_since(p_since timestamptz) returns table (user_id uuid, at timestamptz)
language sql stable security definer set search_path = '' as $$
  select user_id, created_at from public.messages where role = 'user' and created_at >= p_since
  union all select user_id, started_at from public.quiz_attempts where started_at >= p_since
  union all select user_id, created_at from public.ai_requests where is_counted and user_id is not null and created_at >= p_since
  union all select user_id, created_at from public.past_papers where user_id is not null and created_at >= p_since;
$$;

create or replace function public.admin_dashboard(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  days int := least(greatest(p_days, 7), 90);
  since timestamptz := date_trunc('day', now(), 'Asia/Kolkata') - make_interval(days => days - 1);
begin
  perform private.require_role('admin');
  return (
    with seen as materialized (
      select distinct user_id, (at at time zone 'Asia/Kolkata')::date as day from private.seen_since(since)),
    active as (select day, count(*) as n from seen group by day),
    joined as (select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as n from public.profiles
      where created_at >= since group by 1),
    requests as materialized (
      select (created_at at time zone 'Asia/Kolkata')::date as day, purpose, count(*) as n from public.ai_requests
      where is_counted and status <> 'failed' and created_at >= since group by 1, 2),
    asked as (select day, sum(n) as n from requests group by day)
    select jsonb_build_object(
      'active_people', (select count(distinct user_id) from seen),
      'by_day', (select jsonb_agg(jsonb_build_object('day', d.day, 'joined', coalesce(j.n, 0), 'active', coalesce(a.n, 0),
          'asked', coalesce(q.n, 0)) order by d.day)
        from (select (g at time zone 'Asia/Kolkata')::date as day from generate_series(since, now(), interval '1 day') g) d
        left join joined j using (day) left join active a using (day) left join asked q using (day)),
      'streams', (select coalesce(jsonb_agg(x), '[]') from (
        select private.course_name(e.programme_id, e.programme_name, true) as name, count(*) as students
        from public.student_enrolments e group by 1 order by 2 desc, 1 limit 8) x),
      'features', (select coalesce(jsonb_agg(x), '[]') from (
        select purpose as name, sum(n) as requests from requests where purpose <> 'test' group by 1 order by 2 desc) x)));
end;
$$;

create function public.admin_figures() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    -- Everyone has the role of a student. Here it means the people without any other role.
    'students', (select count(*) from public.profiles p where not exists (
      select 1 from public.user_roles r where r.user_id = p.id and r.role <> 'student')),
    'study_profiles', (select count(*) from public.student_enrolments),
    'teachers', (select count(*) from public.user_roles where role = 'teacher'),
    'reviewers', (select count(*) from public.user_roles where role = 'reviewer'),
    'administrators', (select count(distinct user_id) from public.user_roles where role in ('admin', 'owner')),
    'universities', (select count(*) from public.universities where is_active),
    'colleges', (select count(*) from public.institutions where is_active),
    'courses', (select count(*) from public.programmes where is_active),
    'courses_with_syllabus', (select count(distinct programme_id) from public.syllabus_versions where verification <> 'archived'),
    'papers', (select count(*) from public.past_papers where status <> 'uploading'),
    'papers_shared', (select count(*) from public.past_papers where sharing = 'approved'),
    'papers_sorted', (select count(*) from public.past_papers where is_sorted),
    'paper_questions', (select count(*) from public.past_questions),
    'bank_questions', (select count(*) from public.questions where in_bank),
    'mock_tests', (select count(*) from public.quizzes where kind = 'test'),
    'practice_sets', (select count(*) from public.quizzes where kind = 'practice'),
    'use', (
      -- The two largest tables are read once for all three periods.
      with people as materialized (
        select user_id, max(at) as at from private.seen_since(now() - interval '30 days') group by user_id),
      requests as materialized (
        select case when created_at > now() - interval '1 day' then 1 when created_at > now() - interval '7 days' then 7 else 30 end as days,
          count(*) filter (where status in ('ok', 'incomplete') and purpose <> 'search') as answers,
          count(*) filter (where status = 'failed') as failures, sum(cost_usd) as usd
        from public.ai_requests where created_at > now() - interval '30 days' group by 1)
      select jsonb_agg(jsonb_build_object(
        'days', d.days,
        'joined', (select count(*) from public.profiles where created_at > d.since),
        'active', (select count(*) from people where at >= d.since),
        'answers', (select coalesce(sum(answers), 0) from requests r where r.days <= d.days),
        'failures', (select coalesce(sum(failures), 0) from requests r where r.days <= d.days),
        'usd', (select coalesce(sum(usd), 0) from requests r where r.days <= d.days),
        'tests', (select count(*) from public.quiz_attempts where started_at > d.since),
        'papers', (select count(*) from public.past_papers where created_at > d.since)) order by d.days)
      from (select n as days, now() - make_interval(days => n) as since from unnest(array[1, 7, 30]) n) d));
end;
$$;

-- The tasks on the first page.
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    'pending_teachers', (select count(*) from public.teacher_profiles where status = 'pending'),
    'documents_waiting', (select count(*) from public.academic_resources where status = 'review'),
    'unverified_syllabi', (select count(*) from public.syllabus_versions where verification = 'unverified'),
    'unchecked_sets', (select count(*) from public.question_sets where verification = 'unverified'),
    'open_reports', (select count(*) from public.content_reports where status = 'open'),
    'papers_waiting', (select count(*) from public.past_papers where sharing = 'requested'),
    'news_waiting', (select count(*) from public.news_items where status = 'collected'),
    'sources_failing', (select count(*) from public.news_sources where is_enabled and failures >= 3),
    'jobs_failed', (select count(*) from public.background_jobs where status = 'failed' and finished_at > now() - interval '7 days'),
    'spent_usd', coalesce((select usd from private.ai_spending where month = private.month_of(now())), 0),
    'budget_usd', (select monthly_budget_usd from public.ai_limits));
end;
$$;

-- Work in the background ------------------------------------------------------------

create function public.admin_jobs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ticked timestamptz;
begin
  perform private.require_role('admin');
  if to_regclass('cron.job_run_details') is not null then
    execute 'select max(start_time) from cron.job_run_details' into ticked;
  end if;
  return jsonb_build_object(
    'has_timer', to_regprocedure('cron.schedule(text, text, text)') is not null,
    'has_address', (select url is not null from private.backend),
    -- The timer looks every minute, and wakes the server only when something waits.
    'ticked_at', ticked,
    'last_run', (select max(started_at) from public.job_runs),
    'runs_24h', (select count(*) from public.job_runs where started_at > now() - interval '1 day'),
    'kinds', (select coalesce(jsonb_agg(to_jsonb(k) order by k.kind), '[]') from (
      select kind, count(*) filter (where status = 'waiting') as waiting, count(*) filter (where status = 'running') as running,
        count(*) filter (where status = 'done' and finished_at > now() - interval '1 day') as done_24h,
        count(*) filter (where status = 'failed') as failed, min(created_at) filter (where status = 'waiting') as oldest
      from public.background_jobs group by kind) k),
    'problems', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from (
      select kind, status = 'waiting' as is_waiting, error as code, count(*) as jobs, max(coalesce(finished_at, started_at)) as last_at
      from public.background_jobs where error is not null and status in ('waiting', 'failed')
      group by 1, 2, 3 order by 5 desc nulls last limit 20) p));
end;
$$;

-- Failed work gets another chance, for example after a problem of the AI service has been solved.
create function public.admin_retry_jobs(p_kind text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  j public.background_jobs;
  is_open boolean;
  retried int := 0;
begin
  perform private.require_role('admin');
  for j in select * from public.background_jobs where kind = p_kind and status = 'failed' order by id limit 500 loop
    if j.kind = 'read_page' then
      update public.past_paper_pages set status = 'waiting' where status = 'failed' and has_picture
        and paper_id = split_part(j.key, '/', 1)::uuid and page = split_part(j.key, '/', 2)::int;
      is_open := found;
      -- A paper without any readable page starts again. Any other one keeps what it has.
      update public.past_papers set status = 'reading', problem = null
        where is_open and id = split_part(j.key, '/', 1)::uuid and status = 'failed';
    elsif j.kind = 'sort_paper' then
      update public.past_papers set status = 'sorting', problem = null where id = j.key::uuid and problem is not null and status in ('ready', 'failed');
      is_open := found;
    elsif j.kind = 'check_source' then
      update public.news_sources set next_at = now() where id = j.key::uuid and is_enabled;
      is_open := found;
    else
      is_open := true;
    end if;
    -- What was solved in the meantime needs no second attempt. Either way the failure is history.
    if is_open then
      perform private.add_job(j.kind, j.key, j.user_id);
      retried := retried + 1;
    end if;
    delete from public.background_jobs where id = j.id;
  end loop;
  perform private.log_activity('jobs.retry', 'background_jobs', null, jsonb_build_object('kind', p_kind, 'again', retried));
  return retried;
end;
$$;

-- Security ---------------------------------------------------------------------------

-- Looks at the real state of the database, so that a mistake in a later change does not stay hidden.
create function public.admin_security() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_owner();
  return jsonb_build_object(
    'tables', (select count(*) from pg_catalog.pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')),
    'tables_without_rules', (select coalesce(jsonb_agg(relname order by relname), '[]') from pg_catalog.pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity),
    'public_buckets', (select coalesce(jsonb_agg(id order by id), '[]') from storage.buckets where public),
    'visitor_functions', (select coalesce(jsonb_agg(proname order by proname), '[]') from pg_catalog.pg_proc
      where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')),
    'log_is_locked', (select count(*) = 2 from pg_catalog.pg_trigger
      where tgrelid = 'public.activity_logs'::regclass and tgname in ('keep', 'keep_all') and tgenabled <> 'D'),
    'requests_are_counted', (select coalesce(bool_or('pgrst.db_pre_request=public.count_request' = any (rolconfig)), false)
      from pg_catalog.pg_roles where rolname = 'authenticator'),
    'accounts', (select count(*) from auth.users),
    'passwords', (select count(*) from auth.users where encrypted_password <> ''),
    -- A hash of bcrypt has 60 characters, whatever the length of the password.
    'passwords_unsafe', (select count(*) from auth.users where encrypted_password <> '' and encrypted_password !~ '^\$2[abxy]\$[0-9]{2}\$.{53}$'),
    'unconfirmed', (select count(*) from auth.users where email_confirmed_at is null),
    'devices', (select count(*) from auth.sessions),
    'team', (select coalesce(jsonb_agg(to_jsonb(t) order by t.name), '[]') from (
      select p.id, coalesce(nullif(p.full_name, ''), u.email) as name, p.status, u.last_sign_in_at,
        (select jsonb_agg(r.role order by r.role) from public.user_roles r where r.user_id = p.id and r.role <> 'student') as roles,
        exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified') as has_two_step
      from public.profiles p join auth.users u on u.id = p.id
      where exists (select 1 from public.user_roles r where r.user_id = p.id and r.role in ('reviewer', 'admin', 'owner'))) t),
    'refused', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (
      select action, count(*) as times, max(created_at) as last_at from public.activity_logs
      where outcome = 'refused' and created_at > now() - interval '30 days' group by action order by 3 desc limit 10) x));
end;
$$;

-- The activity log -------------------------------------------------------------------

-- Finds entries by their words, by the name of a person, and by everything else the page offers.
-- The access rules of the tables decide which entries and names somebody sees.
create function public.read_log(p_text text default '', p_actions text[] default '{}', p_entities text[] default null,
  p_outcome text default null, p_by uuid default null, p_from timestamptz default null, p_to timestamptz default null,
  p_first int default 0, p_rows int default 50) returns jsonb
language sql stable set search_path = '' as $$
  with named as (
    select id from public.profiles where trim(p_text) <> '' and position(lower(trim(p_text)) in lower(full_name)) > 0
  ),
  found as (
    select l.* from public.activity_logs l
    where (p_entities is null or l.entity = any (p_entities))
      and (p_outcome is null or l.outcome = p_outcome)
      and (p_by is null or l.actor_id = p_by)
      and (p_from is null or l.created_at >= p_from)
      and (p_to is null or l.created_at < p_to)
      and (trim(p_text) = '' or l.action = any (p_actions)
        or position(lower(trim(p_text)) in lower(l.action || ' ' || l.details::text)) > 0
        or l.actor_id in (select id from named)
        or (l.entity = 'user' and l.entity_id in (select id::text from named)))
  )
  select jsonb_build_object('total', (select count(*) from found), 'rows', (
    select coalesce(jsonb_agg(to_jsonb(f) || jsonb_build_object('actor', a.full_name, 'person', p.full_name) order by f.id desc), '[]')
    from (select * from found order by id desc limit least(greatest(p_rows, 1), 1000) offset greatest(p_first, 0)) f
    left join public.profiles a on a.id = f.actor_id
    left join public.profiles p on f.entity = 'user' and p.id::text = f.entity_id));
$$;

-- Exports ------------------------------------------------------------------------------

-- Academic records with the columns of an import, so that a file can be corrected and brought in
-- again. "verification" and "source_url" are only for the reader. An import leaves them out.
create function public.export_records(p_kind text, p_first int default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  course text := ' join public.programmes c on c.id = v.programme_id join public.universities u on u.id = c.university_id ';
  wanted text;
  found jsonb;
begin
  perform private.require_role('admin');
  wanted := case p_kind
    when 'universities' then 'select name, short_name, slug, kind, district, website, directory_code, founded, notes, verification,
      source_url from public.universities order by name, id'
    when 'colleges' then 'select u.short_name as university, i.name, i.district, i.kind, i.management, i.website, i.directory_code, i.founded,
      i.exam_authority, i.notes, i.verification, i.source_url
      from public.institutions i join public.universities u on u.id = i.university_id order by u.name, i.name, i.id'
    when 'courses' then 'select u.short_name as university, c.degree, c.branch, c.short_name, c.area, c.level, c.term_kind, c.semesters,
      c.regulator, c.code, c.notes, c.verification, c.source_url
      from public.programmes c join public.universities u on u.id = c.university_id order by u.name, c.degree, c.branch, c.id'
    when 'college_courses' then 'select u.short_name as university, coalesce(i.directory_code, i.name) as college, c.degree, c.branch
      from public.institution_programmes l join public.institutions i on i.id = l.institution_id join public.programmes c on c.id = l.programme_id
      join public.universities u on u.id = c.university_id order by u.name, i.name, c.degree, c.branch, l.id'
    when 'syllabi' then 'select u.short_name as university, c.degree, c.branch, v.label, v.from_year, v.to_year, v.regulation, v.official_code,
      v.published_on, v.source_status, v.notes, v.verification, v.source_url
      from public.syllabus_versions v' || course || 'order by u.name, c.degree, c.branch, v.from_year, v.id'
    when 'papers' then 'select u.short_name as university, c.degree, c.branch, v.label as syllabus, s.semester, s.code, s.name, s.elective_group,
      s.credits, s.notes from public.subjects s join public.syllabus_versions v on v.id = s.syllabus_version_id' || course || '
      where s.owner_id is null order by u.name, c.degree, c.branch, v.from_year, s.semester, s.code, s.id'
    when 'units' then 'select u.short_name as university, c.degree, c.branch, v.label as syllabus, s.code as paper, n.number, n.title, n.content, n.hours
      from public.units n join public.subjects s on s.id = n.subject_id join public.syllabus_versions v on v.id = s.syllabus_version_id' || course || '
      where s.owner_id is null order by u.name, c.degree, c.branch, v.from_year, s.code, n.number, n.id'
    when 'topics' then 'select u.short_name as university, c.degree, c.branch, v.label as syllabus, s.code as paper, n.number as unit, t.name, t.position
      from public.topics t join public.units n on n.id = t.unit_id join public.subjects s on s.id = n.subject_id
      join public.syllabus_versions v on v.id = s.syllabus_version_id' || course || '
      where s.owner_id is null order by u.name, c.degree, c.branch, v.from_year, s.code, n.number, t.position, t.id'
    when 'rules' then 'select u.short_name as university, c.degree, c.branch, v.label as from_syllabus, o.label as to_syllabus, r.kind, r.from_year,
      r.to_year, r.from_semester, r.rule, r.published_on, r.verification, r.source_url
      from public.curriculum_transitions r join public.syllabus_versions v on v.id = r.from_version
      left join public.syllabus_versions o on o.id = r.to_version' || course || 'order by u.name, c.degree, c.branch, r.from_year, r.id'
  end;
  if wanted is null then
    raise exception 'This cannot be exported.' using errcode = '22023';
  end if;
  execute format('select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(x))), ''[]'') from (%s limit 2000 offset $1) x', wanted)
    into found using greatest(p_first, 0);
  if coalesce(p_first, 0) <= 0 then
    perform private.log_activity('records.export', 'imports', null, jsonb_build_object('kind', p_kind));
  end if;
  return found;
end;
$$;

grant execute on function public.admin_figures(), public.admin_jobs(), public.admin_retry_jobs(text), public.admin_security(),
  public.read_log(text, text[], text[], text, uuid, timestamptz, timestamptz, int, int), public.export_records(text, int) to authenticated;
