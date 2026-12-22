-- Identity: profiles, roles, teacher approval, preferences and the audit log.
-- Helper functions live in the "private" schema, which the public API cannot reach.

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- Start from nothing. Every table below grants exactly what it needs.
-- PostgreSQL lets everyone run new functions by default. That can only be switched off
-- globally, not per schema, so the first line must not name a schema.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

create type public.app_role as enum ('student', 'teacher', 'admin');
create type public.account_status as enum ('active', 'suspended');
create type public.review_status as enum ('pending', 'approved', 'rejected');
create type public.app_language as enum ('en', 'bn', 'hi');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 100),
  status public.account_status not null default 'active',
  adult_confirmed_at timestamptz,
  terms_accepted_at timestamptz,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.teacher_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  institution_name text not null check (char_length(institution_name) between 2 and 160),
  expertise text not null check (char_length(expertise) between 2 and 300),
  message text not null default '' check (char_length(message) <= 1000),
  status public.review_status not null default 'pending',
  review_note text not null default '' check (char_length(review_note) <= 500),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index teacher_profiles_status_idx on public.teacher_profiles (status, created_at);

create table public.learning_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Null means "answer in the language I write in".
  language public.app_language,
  level text not null default 'standard' check (level in ('simple', 'standard', 'advanced')),
  memory_consented_at timestamptz,
  updated_at timestamptz not null default now()
);
comment on column public.learning_preferences.memory_consented_at is
  'Learning memory is used only while this is set. Clearing it withdraws consent.';

create table public.activity_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index activity_logs_created_idx on public.activity_logs (created_at desc);

-- Permission helpers ---------------------------------------------------------

create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
  );
$$;

create function private.has_role(wanted public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = (select auth.uid()) and r.role = wanted and p.status = 'active'
  );
$$;

create function private.require_role(wanted public.app_role) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_role(wanted) then
    raise exception 'You do not have permission to do this.' using errcode = '42501';
  end if;
end;
$$;

create function private.log_activity(p_action text, p_entity text, p_id text, p_details jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.activity_logs (actor_id, action, entity, entity_id, details)
  values ((select auth.uid()), p_action, p_entity, p_id, p_details);
$$;

grant execute on function private.is_active(), private.has_role(public.app_role) to authenticated;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger preferences_touch before update on public.learning_preferences
  for each row execute function private.touch_updated_at();

-- Every new account becomes a student. Nothing the browser sends can change that.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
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
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- Row Level Security ---------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.learning_preferences enable row level security;
alter table public.activity_logs enable row level security;

grant select on public.profiles, public.user_roles, public.teacher_profiles, public.activity_logs to authenticated;
-- Only the name is editable. Status, age confirmation and onboarding go through functions.
grant update (full_name) on public.profiles to authenticated;
grant select, update (language, level, memory_consented_at) on public.learning_preferences to authenticated;

create policy "Read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.has_role('admin')));
create policy "Update own name" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Read own roles" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin')));

create policy "Read own teacher profile" on public.teacher_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin')));

create policy "Read own preferences" on public.learning_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Update own preferences" on public.learning_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "Admins read the activity log" on public.activity_logs for select to authenticated
  using ((select private.has_role('admin')));

-- Actions --------------------------------------------------------------------

create function public.apply_as_teacher(p_institution text, p_expertise text, p_message text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  insert into public.teacher_profiles as t (user_id, institution_name, expertise, message)
  values ((select auth.uid()), trim(p_institution), trim(p_expertise), trim(p_message))
  on conflict (user_id) do update
    set institution_name = excluded.institution_name,
        expertise = excluded.expertise,
        message = excluded.message,
        -- An approved teacher can edit details without losing approval.
        status = case when t.status = 'approved' then t.status else 'pending'::public.review_status end;
end;
$$;

-- The short setup for people who only teach: no semester or subjects, straight to an application.
create function public.start_as_teacher(
  p_full_name text, p_confirmed boolean, p_institution text, p_expertise text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(p_confirmed, false) then
    raise exception 'ShikkhaSetu is currently for people aged 18 or over.' using errcode = '22023';
  end if;
  if char_length(trim(p_full_name)) < 2 then
    raise exception 'Enter your name.' using errcode = '22023';
  end if;
  perform public.apply_as_teacher(p_institution, p_expertise, p_message);
  update public.profiles
    set full_name = trim(p_full_name),
        adult_confirmed_at = coalesce(adult_confirmed_at, now()),
        terms_accepted_at = coalesce(terms_accepted_at, now()),
        onboarded_at = coalesce(onboarded_at, now())
    where id = (select auth.uid());
end;
$$;

create function public.review_teacher(p_user uuid, p_approve boolean, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.teacher_profiles
    set status = case when p_approve then 'approved' else 'rejected' end::public.review_status,
        review_note = trim(p_note), reviewed_by = (select auth.uid()), reviewed_at = now()
    where user_id = p_user;
  if not found then
    raise exception 'No teacher application found.' using errcode = 'P0002';
  end if;
  if p_approve then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user, 'teacher', (select auth.uid())) on conflict do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = 'teacher';
  end if;
  perform private.log_activity(
    case when p_approve then 'teacher.approve' else 'teacher.reject' end, 'user', p_user::text);
end;
$$;

create function public.admin_set_role(p_user uuid, p_role public.app_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  if p_user = (select auth.uid()) and p_role = 'admin' then
    raise exception 'You cannot change your own administrator role.' using errcode = '42501';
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

create function public.admin_set_status(p_user uuid, p_status public.account_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  if p_user = (select auth.uid()) then
    raise exception 'You cannot suspend your own account.' using errcode = '42501';
  end if;
  update public.profiles set status = p_status where id = p_user;
  perform private.log_activity('user.' || p_status, 'user', p_user::text);
end;
$$;

create function public.admin_list_users(p_search text default '', p_limit int default 25, p_offset int default 0)
returns table (id uuid, full_name text, email text, status public.account_status,
               roles public.app_role[], created_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query
    select p.id, p.full_name, u.email::text, p.status,
      array(select r.role from public.user_roles r where r.user_id = p.id order by r.role),
      p.created_at, count(*) over ()
    from public.profiles p join auth.users u on u.id = p.id
    where p_search = ''
      or strpos(lower(p.full_name), lower(p_search)) > 0
      or strpos(lower(u.email), lower(p_search)) > 0
    order by p.created_at desc
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

grant execute on function public.apply_as_teacher(text, text, text),
  public.start_as_teacher(text, boolean, text, text, text),
  public.review_teacher(uuid, boolean, text),
  public.admin_set_role(uuid, public.app_role, boolean),
  public.admin_set_status(uuid, public.account_status),
  public.admin_list_users(text, int, int) to authenticated;
