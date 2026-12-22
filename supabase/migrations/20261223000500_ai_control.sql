-- AI control unit: models, limits, usage records and budgets. Plus storage and platform settings.

create table public.ai_models (
  slot text primary key check (slot in ('default', 'advanced', 'embedding')),
  provider text not null check (provider in ('openai', 'compatible')),
  model text not null check (char_length(model) between 2 and 100),
  input_usd numeric(10, 4) not null check (input_usd >= 0),
  cached_usd numeric(10, 4) not null check (cached_usd >= 0),
  output_usd numeric(10, 4) not null check (output_usd >= 0),
  max_output_tokens int not null check (max_output_tokens between 0 and 32000),
  is_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.ai_models is 'Prices are US dollars per million tokens. API keys are never stored here.';

-- Prices from OpenAI's official pricing page, checked on 22 December 2026.
insert into public.ai_models (slot, provider, model, input_usd, cached_usd, output_usd, max_output_tokens) values
  ('default', 'openai', 'gpt-6-luna', 0.10, 0.01, 0.50, 4000),
  ('advanced', 'openai', 'gpt-6.1-terra', 1.00, 0.05, 5.00, 8000),
  ('embedding', 'openai', 'text-embedding-3-large', 0.13, 0.13, 0, 0);

create table public.ai_limits (
  id boolean primary key default true check (id),
  is_enabled boolean not null default true,
  per_minute int not null default 6 check (per_minute between 1 and 120),
  per_day int not null default 40 check (per_day between 1 and 5000),
  per_month int not null default 600 check (per_month between 1 and 100000),
  advanced_per_day int not null default 10 check (advanced_per_day between 0 and 5000),
  monthly_budget_usd numeric(10, 2) not null default 10 check (monthly_budget_usd >= 0),
  updated_at timestamptz not null default now()
);
insert into public.ai_limits default values;

-- Days and months in limits, budgets and reports follow Indian time.
create table public.ai_requests (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  request_key text not null,
  purpose text not null,
  -- Work the platform does for itself does not use up a student's daily requests.
  is_counted boolean not null generated always as (purpose not in ('search', 'summary', 'ingest')) stored,
  slot text not null,
  provider text not null,
  model text not null,
  status text not null default 'started' check (status in ('started', 'ok', 'incomplete', 'failed')),
  error_code text,
  input_tokens int not null default 0,
  cached_tokens int not null default 0,
  output_tokens int not null default 0,
  -- Holds the worst-case estimate while running, then the calculated cost.
  cost_usd numeric(12, 6) not null default 0,
  latency_ms int,
  created_at timestamptz not null default now(),
  unique (user_id, request_key)
);
create index ai_requests_user_idx on public.ai_requests (user_id, created_at desc);
create index ai_requests_created_idx on public.ai_requests (created_at desc);

create table public.platform_settings (
  id boolean primary key default true check (id),
  notice text not null default '' check (char_length(notice) <= 300),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings default values;

alter table public.ai_models enable row level security;
alter table public.ai_limits enable row level security;
alter table public.ai_requests enable row level security;
alter table public.platform_settings enable row level security;

grant select, update (provider, model, input_usd, cached_usd, output_usd, max_output_tokens, is_enabled) on public.ai_models to authenticated;
grant select, update (is_enabled, per_minute, per_day, per_month, advanced_per_day, monthly_budget_usd) on public.ai_limits to authenticated;
grant select on public.ai_requests to authenticated;
grant select, update (notice) on public.platform_settings to authenticated;
grant select on public.platform_settings to anon;
do $$
declare t text;
begin
  foreach t in array array['ai_models', 'ai_limits'] loop
    execute format('create policy "Admins read" on public.%I for select to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;
  foreach t in array array['ai_models', 'ai_limits', 'platform_settings'] loop
    execute format('create policy "Admins edit" on public.%I for update to authenticated using ((select private.has_role(''admin'')))', t);
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
    execute format('create trigger audit after update on public.%I for each row execute function private.audit_change()', t);
  end loop;
end $$;
create policy "Admins read" on public.ai_requests for select to authenticated using ((select private.has_role('admin')));
create policy "Everyone reads" on public.platform_settings for select to anon, authenticated using (true);

-- Checks every limit and reserves the worst-case cost in one step. The lock means that
-- simultaneous requests are counted one at a time and cannot slip past the budget.
create function public.begin_ai_request(p_user uuid, p_key text, p_purpose text, p_slot text, p_estimate numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  l public.ai_limits;
  m public.ai_models;
  used record;
  spent numeric;
  new_id bigint;
  chosen text := p_slot;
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
  if exists (select 1 from public.ai_requests where user_id = p_user and request_key = p_key) then
    return jsonb_build_object('error', 'duplicate');
  end if;

  select count(*) filter (where created_at > now() - interval '1 minute') as minute,
         count(*) filter (where created_at >= date_trunc('day', now(), 'Asia/Kolkata')) as day,
         count(*) filter (where created_at >= date_trunc('day', now(), 'Asia/Kolkata') and slot = 'advanced') as advanced,
         count(*) as month
    into used from public.ai_requests
    where user_id = p_user and is_counted and status <> 'failed' and created_at >= date_trunc('month', now(), 'Asia/Kolkata') - interval '1 minute';
  if p_purpose not in ('search', 'summary', 'ingest') then
    if used.minute >= l.per_minute then return jsonb_build_object('error', 'minute'); end if;
    if used.day >= l.per_day then return jsonb_build_object('error', 'day'); end if;
    if used.month >= l.per_month then return jsonb_build_object('error', 'month'); end if;
  end if;
  select coalesce(sum(cost_usd), 0) into spent from public.ai_requests where created_at >= date_trunc('month', now(), 'Asia/Kolkata');
  if spent + p_estimate > l.monthly_budget_usd then return jsonb_build_object('error', 'budget'); end if;

  if chosen = 'advanced' and used.advanced >= l.advanced_per_day then chosen := 'default'; end if;
  select * into m from public.ai_models where slot = chosen and is_enabled;
  if m.slot is null and chosen = 'advanced' then
    select * into m from public.ai_models where slot = 'default' and is_enabled;
  end if;
  if m.slot is null then return jsonb_build_object('error', 'disabled'); end if;

  insert into public.ai_requests (user_id, request_key, purpose, slot, provider, model, cost_usd)
  values (p_user, p_key, p_purpose, m.slot, m.provider, m.model, p_estimate) returning id into new_id;
  return jsonb_build_object('id', new_id, 'model', to_jsonb(m));
end;
$$;

create function public.finish_ai_request(p_id bigint, p_status text, p_error text, p_input int, p_cached int,
  p_output int, p_cost numeric, p_latency int)
returns void language sql security definer set search_path = '' as $$
  update public.ai_requests set status = p_status, error_code = p_error,
    -- A failed request gives its key back, so the same action can be tried again.
    request_key = case when p_status = 'failed' then request_key || ':failed:' || id else request_key end, input_tokens = p_input,
    cached_tokens = p_cached, output_tokens = p_output, cost_usd = p_cost, latency_ms = p_latency
  where id = p_id and status = 'started';
$$;

create function public.my_ai_usage() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('per_day', l.per_day, 'used_today', (
    select count(*) from public.ai_requests where user_id = (select auth.uid()) and is_counted
      and status <> 'failed' and created_at >= date_trunc('day', now(), 'Asia/Kolkata')))
  from public.ai_limits l;
$$;

create function public.admin_overview() returns jsonb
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
    'open_reports', (select count(*) from public.content_reports where status = 'open'),
    'bank_questions', (select count(*) from public.questions where in_bank),
    'spent_usd', (select coalesce(sum(cost_usd), 0) from public.ai_requests where created_at >= date_trunc('month', now(), 'Asia/Kolkata')),
    'budget_usd', (select monthly_budget_usd from public.ai_limits));
end;
$$;

create function public.admin_ai_report(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := date_trunc('day', now(), 'Asia/Kolkata') - make_interval(days => least(greatest(p_days, 1), 90) - 1);
begin
  perform private.require_role('admin');
  return jsonb_build_object(
    'by_day', (select coalesce(jsonb_agg(x order by x.day), '[]') from (
      select (d at time zone 'Asia/Kolkata')::date as day, count(r.id) as requests, coalesce(sum(r.cost_usd), 0) as cost,
        count(r.id) filter (where r.status = 'failed') as failed
      from generate_series(since, now(), interval '1 day') d
      left join public.ai_requests r on r.created_at >= d and r.created_at < d + interval '1 day' group by d) x),
    'by_model', (select coalesce(jsonb_agg(x order by x.cost desc), '[]') from (
      select model, purpose, count(*) as requests, sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
        sum(cost_usd) as cost, round(avg(latency_ms)) as latency_ms, count(*) filter (where status = 'failed') as failed
      from public.ai_requests where created_at >= since group by model, purpose) x),
    'failures', (select coalesce(jsonb_agg(x), '[]') from (
      select created_at, purpose, model, error_code from public.ai_requests
      where status = 'failed' and created_at >= since order by created_at desc limit 20) x));
end;
$$;

grant execute on function public.my_ai_usage(), public.admin_overview(), public.admin_ai_report(int) to authenticated;
grant execute on function public.begin_ai_request(uuid, text, text, text, numeric),
  public.finish_ai_request(bigint, text, text, int, int, int, numeric, int) to service_role;

-- Private file storage -------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('uploads', 'uploads', false, 8388608, array['image/jpeg', 'image/png', 'image/webp']),
  ('documents', 'documents', false, 26214400, array['application/pdf', 'text/plain', 'text/markdown'])
on conflict (id) do nothing;

-- Students can reach only the folder named after their own user id.
create policy "Students use their own upload folder" on storage.objects for all to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()))
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "Admins manage documents" on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (select private.has_role('admin')))
  with check (bucket_id = 'documents' and (select private.has_role('admin')));

-- Suspended accounts lose access to everything except their own profile and the notice.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public'
      and tablename not in ('profiles', 'platform_settings') loop
    execute format('create policy "Active accounts only" on public.%I as restrictive for all to authenticated using ((select private.is_active()))', t);
  end loop;
end $$;

-- The backend service role needs explicit access on newer Supabase projects.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
