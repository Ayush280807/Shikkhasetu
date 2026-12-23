-- Version 0.11: the administrator's controls. Every switch here is enforced by the database or
-- the backend. Administrators see numbers and account details, never private conversations.

-- Settings --------------------------------------------------------------------

alter table public.platform_settings
  add column notice_tone text not null default 'warning' check (notice_tone in ('info', 'warning')),
  add column signups_open boolean not null default true,
  add column teacher_applications_open boolean not null default true;
grant update (notice_tone, signups_open, teacher_applications_open) on public.platform_settings to authenticated;

-- One AI feature can be paused while the others keep working.
alter table public.ai_limits add column paused text[] not null default '{}'
  check (paused <@ array['tutor', 'image', 'questions', 'grading', 'exam_answer', 'paper', 'news', 'voice']);
grant update (paused) on public.ai_limits to authenticated;

-- A different number of AI requests a day for one person. 0 switches the AI off for them.
create table public.ai_allowances (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  per_day int not null check (per_day between 0 and 1000),
  updated_at timestamptz not null default now()
);
alter table public.ai_allowances enable row level security;
grant select on public.ai_allowances to authenticated;
grant all on public.ai_allowances to service_role;
create policy "Admins read" on public.ai_allowances for select to authenticated
  using ((select private.has_role('admin')));
create policy "Active accounts only" on public.ai_allowances as restrictive for all to authenticated
  using ((select private.is_active()));

-- The log says what a setting was before and after, so a mistake can be undone.
create function private.audit_setting() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changes jsonb;
begin
  select jsonb_object_agg(n.key, coalesce(nullif(o.value #>> '{}', ''), 'empty') || ' → ' || coalesce(nullif(n.value #>> '{}', ''), 'empty'))
    into changes
    from jsonb_each(to_jsonb(new)) n join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value and n.key <> 'updated_at';
  if changes is not null and (select auth.uid()) is not null then
    perform private.log_activity(tg_table_name || '.update', tg_table_name, to_jsonb(new) ->> 'slot',
      jsonb_strip_nulls(jsonb_build_object('slot', to_jsonb(new) ->> 'slot')) || changes);
  end if;
  return null;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['ai_models', 'ai_limits', 'platform_settings'] loop
    execute format('drop trigger audit on public.%I', t);
    execute format('create trigger audit after update on public.%I for each row execute function private.audit_setting()', t);
  end loop;
end $$;

-- Closed registration is checked where accounts are made, so it cannot be avoided.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not (select signups_open from public.platform_settings) then
    raise exception 'New accounts cannot be created right now.' using errcode = '42501';
  end if;
  insert into public.profiles (id, full_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 100)
  );
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  insert into public.learning_preferences (user_id) values (new.id);
  return new;
end;
$$;

create or replace function public.apply_as_teacher(p_institution text, p_expertise text, p_message text default '')
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  if not (select teacher_applications_open from public.platform_settings)
      and not exists (select 1 from public.teacher_profiles where user_id = me and status = 'approved') then
    raise exception 'Teacher applications are closed right now. Please try again later.' using errcode = '22023';
  end if;
  perform private.require_limit('apply_as_teacher', 10, interval '1 day');
  insert into public.teacher_profiles as t (user_id, institution_name, expertise, message)
  values (me, trim(p_institution), trim(p_expertise), trim(p_message))
  on conflict (user_id) do update
    set institution_name = excluded.institution_name,
        expertise = excluded.expertise,
        message = excluded.message,
        -- An approved teacher can edit details without losing approval.
        status = case when t.status = 'approved' then t.status else 'pending'::public.review_status end;
  perform private.log_activity('teacher.apply', 'user', me::text);
end;
$$;

-- AI limits -------------------------------------------------------------------

create or replace function public.begin_ai_request(p_user uuid, p_key text, p_purpose text, p_slot text, p_input int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  l public.ai_limits;
  m public.ai_models;
  used record;
  spent numeric;
  estimate numeric;
  new_id bigint;
  chosen text := p_slot;
  today timestamptz := date_trunc('day', now(), 'Asia/Kolkata');
  own_limit int;
begin
  perform pg_advisory_xact_lock(724001);
  -- Administrators need no study profile, for example to process documents.
  if not exists (select 1 from public.profiles p where p.id = p_user and p.status = 'active'
      and (p.onboarded_at is not null
        or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'))) then
    return jsonb_build_object('error', 'account');
  end if;
  select * into l from public.ai_limits;
  if not l.is_enabled then return jsonb_build_object('error', 'disabled'); end if;
  if p_purpose = any (l.paused) then return jsonb_build_object('error', 'paused'); end if;
  select per_day into own_limit from public.ai_allowances where user_id = p_user;
  if own_limit = 0 then return jsonb_build_object('error', 'blocked'); end if;
  if own_limit is not null then
    l.per_day := own_limit;
    l.per_month := greatest(l.per_month, own_limit * 31);
  end if;
  if exists (select 1 from public.ai_requests where user_id = p_user and request_key = p_key) then
    return jsonb_build_object('error', 'duplicate');
  end if;

  -- A failed request gives the daily request back, but it still used the AI service. So failures
  -- count in the limit per minute, and a day has room for only a certain number of them. The
  -- backup model answers for a request that was counted already.
  select count(*) filter (where created_at > now() - interval '1 minute' and slot <> 'backup') as minute,
         count(*) filter (where created_at >= today and status <> 'failed') as day,
         count(*) filter (where created_at >= today and status = 'failed' and slot <> 'backup') as failures,
         count(*) filter (where created_at >= today and status <> 'failed' and slot = 'advanced') as advanced,
         count(*) filter (where status <> 'failed') as month
    into used from public.ai_requests
    where user_id = p_user and is_counted and created_at >= date_trunc('month', now(), 'Asia/Kolkata') - interval '1 minute';
  if p_purpose not in ('search', 'summary', 'ingest') then
    if used.minute >= l.per_minute and chosen <> 'backup' then return jsonb_build_object('error', 'minute'); end if;
    if used.day >= l.per_day then return jsonb_build_object('error', 'day'); end if;
    if used.failures >= greatest(l.per_day, 10) then return jsonb_build_object('error', 'failures'); end if;
    if used.month >= l.per_month then return jsonb_build_object('error', 'month'); end if;
  end if;

  if chosen = 'advanced' and used.advanced >= l.advanced_per_day then chosen := 'default'; end if;
  select * into m from public.ai_models where slot = chosen and is_enabled;
  if m.slot is null and chosen in ('advanced', 'vision') then
    select * into m from public.ai_models where slot = 'default' and is_enabled;
  end if;
  if m.slot is null then return jsonb_build_object('error', 'disabled'); end if;

  -- Longer input than the model takes is shortened before it is sent.
  estimate := (least(p_input, coalesce(nullif(m.max_input_tokens, 0), p_input)) * m.input_usd
    + m.max_output_tokens * m.output_usd) / 1000000;
  select coalesce(sum(cost_usd), 0) into spent from public.ai_requests where created_at >= date_trunc('month', now(), 'Asia/Kolkata');
  -- A free model may answer even when the money for this month has been used.
  if estimate > 0 and spent + estimate > l.monthly_budget_usd then return jsonb_build_object('error', 'budget'); end if;

  insert into public.ai_requests (user_id, request_key, purpose, slot, provider, model, cost_usd)
  values (p_user, p_key, p_purpose, m.slot, m.provider, m.model, estimate) returning id into new_id;
  return jsonb_build_object('id', new_id, 'model', to_jsonb(m));
end;
$$;

create or replace function public.my_ai_usage() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'per_day', coalesce((select per_day from public.ai_allowances where user_id = (select auth.uid())), l.per_day),
    'used_today', (
      select count(*) from public.ai_requests where user_id = (select auth.uid()) and is_counted
        and status <> 'failed' and created_at >= date_trunc('day', now(), 'Asia/Kolkata')),
    'is_enabled', l.is_enabled, 'paused', l.paused)
  from public.ai_limits l;
$$;

-- Accounts --------------------------------------------------------------------

-- Two administrators must not be able to remove each other at the same moment, so changes to
-- accounts happen one at a time and the caller's role is checked after waiting.
create or replace function public.admin_set_role(p_user uuid, p_role public.app_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(724002);
  perform private.require_role('admin');
  if p_user = (select auth.uid()) and p_role = 'admin' then
    raise exception 'You cannot change your own administrator role.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'This account no longer exists.' using errcode = 'P0002';
  end if;
  if p_grant then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, p_role, (select auth.uid())) on conflict do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role;
  end if;
  perform private.log_activity(
    case when p_grant then 'role.grant' else 'role.revoke' end, 'user', p_user::text,
    jsonb_build_object('role', p_role));
end;
$$;

-- Suspending also ends every open session, so the account is signed out on all devices.
create or replace function public.admin_set_status(p_user uuid, p_status public.account_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(724002);
  perform private.require_role('admin');
  if p_user = (select auth.uid()) then
    raise exception 'You cannot suspend your own account.' using errcode = '42501';
  end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then
    raise exception 'This account no longer exists.' using errcode = 'P0002';
  end if;
  if p_status = 'suspended' then
    delete from auth.sessions where user_id = p_user;
  end if;
  perform private.log_activity('user.' || p_status, 'user', p_user::text);
end;
$$;

create function public.admin_end_sessions(p_user uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare ended int;
begin
  perform private.require_role('admin');
  if p_user = (select auth.uid()) then
    raise exception 'To log out your other devices, change your password in Settings and privacy.' using errcode = '22023';
  end if;
  delete from auth.sessions where user_id = p_user;
  get diagnostics ended = row_count;
  perform private.log_activity('user.sign_out', 'user', p_user::text, jsonb_build_object('devices', ended));
  return ended;
end;
$$;

-- No number means the ordinary limit again.
create function public.admin_set_ai_allowance(p_user uuid, p_per_day int default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  if p_per_day is null then
    delete from public.ai_allowances where user_id = p_user;
  else
    insert into public.ai_allowances (user_id, per_day) values (p_user, p_per_day)
      on conflict (user_id) do update set per_day = excluded.per_day, updated_at = now();
  end if;
  perform private.log_activity('user.ai_limit', 'user', p_user::text,
    jsonb_build_object('per_day', coalesce(p_per_day::text, 'ordinary limit')));
end;
$$;

-- For actions that the backend carries out for an administrator, such as deleting an account.
create function public.log_admin_action(p_actor uuid, p_action text, p_user uuid, p_details jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.activity_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, p_action, 'user', p_user::text, p_details);
$$;
grant execute on function public.log_admin_action(uuid, text, uuid, jsonb) to service_role;

drop function public.admin_list_users(text, int, int);
create function public.admin_list_users(p_search text default '', p_limit int default 25, p_offset int default 0,
  p_role public.app_role default null, p_state text default null)
returns table (id uuid, full_name text, email text, status public.account_status, roles public.app_role[],
               created_at timestamptz, last_sign_in_at timestamptz, is_confirmed boolean, has_two_step boolean, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query
    select p.id, p.full_name, u.email::text, p.status,
      array(select r.role from public.user_roles r where r.user_id = p.id order by r.role),
      p.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
      exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
      count(*) over ()
    from public.profiles p join auth.users u on u.id = p.id
    where (p_search = ''
        or strpos(lower(p.full_name), lower(p_search)) > 0
        or strpos(lower(u.email), lower(p_search)) > 0)
      and (p_role is null or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = p_role))
      and (p_state is null
        or (p_state = 'suspended' and p.status = 'suspended')
        or (p_state = 'unconfirmed' and u.email_confirmed_at is null)
        or (p_state = 'new' and p.created_at > now() - interval '7 days'))
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

-- One account: who it is, how it is used and what administrators did to it. Numbers only, no
-- questions, answers or conversations.
create function public.admin_user(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return (
    select jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'email', u.email, 'status', p.status, 'created_at', p.created_at,
      'onboarded_at', p.onboarded_at, 'last_sign_in_at', u.last_sign_in_at, 'confirmed_at', u.email_confirmed_at,
      'roles', (select coalesce(jsonb_agg(r.role order by r.role), '[]') from public.user_roles r where r.user_id = p.id),
      'has_two_step', exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified'),
      'devices', (select count(*) from auth.sessions s where s.user_id = p.id),
      'study', (select jsonb_build_object('stream', coalesce(nullif(g.short_name, ''), g.branch), 'semester', e.semester,
          'admission_year', e.admission_year, 'institution', e.institution_name)
        from public.student_enrolments e join public.syllabus_versions v on v.id = e.syllabus_version_id
        join public.programmes g on g.id = v.programme_id where e.user_id = p.id),
      'teacher', (select jsonb_build_object('status', t.status, 'institution', t.institution_name, 'expertise', t.expertise)
        from public.teacher_profiles t where t.user_id = p.id),
      'conversations', (select count(*) from public.learning_sessions s where s.user_id = p.id),
      'quizzes', (select count(*) from public.quiz_attempts a where a.user_id = p.id and a.status = 'graded'),
      'pictures', (select count(*) from public.uploads x where x.user_id = p.id),
      'classes_joined', (select count(*) from public.class_members m where m.student_id = p.id),
      'classes_taught', (select count(*) from public.classes c where c.teacher_id = p.id),
      'ai_today', (select count(*) from public.ai_requests r where r.user_id = p.id and r.is_counted and r.status <> 'failed'
        and r.created_at >= date_trunc('day', now(), 'Asia/Kolkata')),
      'ai_month', (select count(*) from public.ai_requests r where r.user_id = p.id and r.is_counted and r.status <> 'failed'
        and r.created_at >= date_trunc('month', now(), 'Asia/Kolkata')),
      'ai_per_day', (select per_day from public.ai_limits),
      'ai_allowance', (select per_day from public.ai_allowances where user_id = p.id),
      'log', (select coalesce(jsonb_agg(x), '[]') from (
        select g.id, g.action, g.details, g.created_at, a.full_name as actor
        from public.activity_logs g left join public.profiles a on a.id = g.actor_id
        where g.entity = 'user' and g.entity_id = p.id::text order by g.id desc limit 10) x))
    from public.profiles p join auth.users u on u.id = p.id where p.id = p_user);
end;
$$;

-- Classes ---------------------------------------------------------------------

create function public.admin_classes(p_search text default '', p_limit int default 25, p_offset int default 0)
returns table (id uuid, name text, subject text, teacher_id uuid, teacher text, students bigint, assignments bigint,
               is_archived boolean, created_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query
    select c.id, c.name, s.name, c.teacher_id, p.full_name,
      (select count(*) from public.class_members m where m.class_id = c.id),
      (select count(*) from public.assignments a where a.class_id = c.id),
      c.is_archived, c.created_at, count(*) over ()
    from public.classes c join public.profiles p on p.id = c.teacher_id left join public.subjects s on s.id = c.subject_id
    where p_search = ''
      or strpos(lower(c.name), lower(p_search)) > 0
      or strpos(lower(p.full_name), lower(p_search)) > 0
    order by c.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

-- An archived class keeps everything, but nobody can join it.
create function public.admin_archive_class(p_class uuid, p_archived boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare class_name text;
begin
  perform private.require_role('admin');
  update public.classes set is_archived = p_archived where id = p_class returning name into class_name;
  if not found then
    raise exception 'This class no longer exists.' using errcode = 'P0002';
  end if;
  perform private.log_activity(case when p_archived then 'class.archive' else 'class.reopen' end, 'class', p_class::text,
    jsonb_build_object('name', class_name));
end;
$$;

-- Figures ---------------------------------------------------------------------

create function public.admin_dashboard(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  days int := least(greatest(p_days, 7), 90);
  since timestamptz := date_trunc('day', now(), 'Asia/Kolkata') - make_interval(days => days - 1);
begin
  perform private.require_role('admin');
  return (
    with seen as (
      select user_id, created_at as at from public.messages where role = 'user' and created_at >= since
      union all select user_id, started_at from public.quiz_attempts where started_at >= since
      union all select user_id, created_at from public.ai_requests where is_counted and user_id is not null and created_at >= since
    ),
    active as (select (at at time zone 'Asia/Kolkata')::date as day, count(distinct user_id) as n from seen group by 1),
    joined as (select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as n from public.profiles
      where created_at >= since group by 1),
    asked as (select (created_at at time zone 'Asia/Kolkata')::date as day, count(*) as n from public.ai_requests
      where is_counted and status <> 'failed' and created_at >= since group by 1)
    select jsonb_build_object(
      'active_people', (select count(distinct user_id) from seen),
      'by_day', (select jsonb_agg(jsonb_build_object('day', d.day, 'joined', coalesce(j.n, 0), 'active', coalesce(a.n, 0),
          'asked', coalesce(q.n, 0)) order by d.day)
        from (select (g at time zone 'Asia/Kolkata')::date as day from generate_series(since, now(), interval '1 day') g) d
        left join joined j using (day) left join active a using (day) left join asked q using (day)),
      'streams', (select coalesce(jsonb_agg(x), '[]') from (
        select coalesce(nullif(p.short_name, ''), p.branch) as name, count(*) as students
        from public.student_enrolments e join public.syllabus_versions v on v.id = e.syllabus_version_id
        join public.programmes p on p.id = v.programme_id group by 1 order by 2 desc, 1 limit 8) x),
      'features', (select coalesce(jsonb_agg(x), '[]') from (
        select purpose as name, count(*) as requests from public.ai_requests
        where is_counted and status <> 'failed' and purpose <> 'test' and created_at >= since
        group by 1 order by 2 desc) x)));
end;
$$;

-- What an administrator needs to know about the service itself.
create function public.admin_system() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'file_bytes', (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o),
    'files', (select count(*) from storage.objects),
    'accounts', (select count(*) from auth.users),
    'unconfirmed', (select count(*) from auth.users where email_confirmed_at is null),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'administrators', (select count(*) from public.user_roles where role = 'admin'),
    'administrators_ready', (select count(*) from public.user_roles r where r.role = 'admin'
      and exists (select 1 from auth.mfa_factors f where f.user_id = r.user_id and f.status = 'verified')),
    'last_answer_at', (select max(created_at) from public.ai_requests where status = 'ok' and purpose <> 'search'),
    'answers_24h', (select count(*) from public.ai_requests where status in ('ok', 'incomplete') and created_at > now() - interval '1 day'),
    'failures_24h', (select count(*) from public.ai_requests where status = 'failed' and created_at > now() - interval '1 day'),
    'last_failure', (select error_code from public.ai_requests where status = 'failed' and created_at > now() - interval '1 day'
      order by created_at desc limit 1),
    'documents_processing', (select count(*) from public.academic_resources where status = 'processing'),
    'documents_failed', (select count(*) from public.academic_resources where status = 'failed'));
end;
$$;

grant execute on function
  public.admin_end_sessions(uuid), public.admin_set_ai_allowance(uuid, int),
  public.admin_list_users(text, int, int, public.app_role, text), public.admin_user(uuid),
  public.admin_classes(text, int, int), public.admin_archive_class(uuid, boolean),
  public.admin_dashboard(int), public.admin_system() to authenticated;
