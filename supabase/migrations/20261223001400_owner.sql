-- The owner of the platform, reviewers, and an activity log that nobody can change.
--
-- The owner is not chosen on the website. The backend reads the address from its own secret
-- OWNER_ADMIN_EMAIL and hands it to sync_owner(). Whoever controls the website's settings in
-- Supabase therefore decides who the owner is, and nobody else can.

-- Who is the owner -------------------------------------------------------------

create table private.owner_config (
  id boolean primary key default true check (id),
  email text not null default ''
);
insert into private.owner_config default values;
alter table private.owner_config enable row level security;

-- Every role that can do more than teach works only with two-step verification.
create or replace function private.has_role(wanted public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_signed_in_fully()
    and (wanted in ('student', 'teacher') or private.is_two_step())
    and exists (
      select 1
      from public.user_roles r
      join public.profiles p on p.id = r.user_id
      where r.user_id = (select auth.uid()) and r.role = wanted and p.status = 'active'
    );
$$;

-- The role alone is not enough: the confirmed address must still be the configured one.
create function private.is_owner_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    join auth.users u on u.id = r.user_id
    join private.owner_config c on c.email = lower(u.email)
    where r.user_id = p_user and r.role = 'owner' and p.status = 'active' and u.email_confirmed_at is not null);
$$;
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role('owner') and private.is_owner_account((select auth.uid()));
$$;
create function private.is_reviewer() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role('reviewer') or private.has_role('admin');
$$;
create function private.require_owner() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_owner() then
    raise exception 'Only the owner of the platform can do this.' using errcode = '42501';
  end if;
end;
$$;
create function private.require_reviewer() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_reviewer() then
    raise exception 'You do not have permission to do this.' using errcode = '42501';
  end if;
end;
$$;
-- Administrators cannot act on each other or on the owner.
create function private.require_over(p_user uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.user_roles where user_id = p_user and role in ('admin', 'owner')) then
    perform private.require_owner();
  end if;
end;
$$;
grant execute on function private.is_owner(), private.is_reviewer() to authenticated;

-- Gives the role to the account with the configured, confirmed address, and takes it from any
-- other. An empty address means that there is no owner.
create function public.sync_owner(p_email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := lower(trim(coalesce(p_email, '')));
  account uuid;
  changed uuid;
begin
  perform pg_advisory_xact_lock(724002);
  update private.owner_config set email = wanted where email <> wanted;
  select u.id into account from auth.users u join public.profiles p on p.id = u.id
    where wanted <> '' and lower(u.email) = wanted and u.email_confirmed_at is not null and p.status = 'active';
  for changed in delete from public.user_roles where role = 'owner' and user_id is distinct from account returning user_id loop
    insert into public.activity_logs (action, entity, entity_id, details)
      values ('role.revoke', 'user', changed::text, '{"role": "owner", "by": "server settings"}');
  end loop;
  if account is not null then
    -- The owner is an administrator as well, so every rule for administrators includes them.
    insert into public.user_roles (user_id, role) values (account, 'admin') on conflict do nothing;
    insert into public.user_roles (user_id, role) values (account, 'owner') on conflict do nothing
      returning user_id into changed;
    if found then
      insert into public.activity_logs (action, entity, entity_id, details)
        values ('role.grant', 'user', account::text, '{"role": "owner", "by": "server settings"}');
    end if;
  end if;
  return account;
end;
$$;
create function public.is_owner_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner_account(p_user);
$$;
create function public.has_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.role = 'owner' and private.is_owner_account(r.user_id));
$$;
grant execute on function public.sync_owner(text), public.is_owner_account(uuid), public.has_owner() to service_role;

-- What only the owner may do ----------------------------------------------------

create or replace function public.admin_set_role(p_user uuid, p_role public.app_role, p_grant boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(724002);
  perform private.require_role('admin');
  if p_role = 'owner' then
    raise exception 'The owner is set in the settings of the server, not on the website.' using errcode = '42501';
  end if;
  if p_role = 'admin' then perform private.require_owner(); end if;
  if p_user = (select auth.uid()) and p_role = 'admin' then
    raise exception 'You cannot change your own administrator role.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'This account no longer exists.' using errcode = 'P0002';
  end if;
  if p_grant and p_role in ('admin', 'reviewer') and not exists (
      select 1 from auth.users where id = p_user and email_confirmed_at is not null) then
    raise exception 'This person has not confirmed their email address yet.' using errcode = '22023';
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

create or replace function public.admin_set_status(p_user uuid, p_status public.account_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(724002);
  perform private.require_role('admin');
  if p_user = (select auth.uid()) then
    raise exception 'You cannot suspend your own account.' using errcode = '42501';
  end if;
  perform private.require_over(p_user);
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

create or replace function public.admin_end_sessions(p_user uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare ended int;
begin
  perform private.require_role('admin');
  if p_user = (select auth.uid()) then
    raise exception 'To log out your other devices, change your password in Settings and privacy.' using errcode = '22023';
  end if;
  perform private.require_over(p_user);
  delete from auth.sessions where user_id = p_user;
  get diagnostics ended = row_count;
  perform private.log_activity('user.sign_out', 'user', p_user::text, jsonb_build_object('devices', ended));
  return ended;
end;
$$;

-- The owner's account can be deleted only after someone else has become the owner.
create or replace function public.can_delete_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not private.is_owner_account(p_user) and (
    not exists (select 1 from public.user_roles where user_id = p_user and role = 'admin')
    or exists (select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
      where r.role = 'admin' and r.user_id <> p_user and p.status = 'active'));
$$;

-- The AI service, its budget and the platform settings.
do $$
declare t text;
begin
  foreach t in array array['ai_models', 'ai_limits', 'platform_settings'] loop
    execute format('drop policy "Admins edit" on public.%I', t);
    execute format('create policy "Owner edits" on public.%I for update to authenticated using ((select private.is_owner()))', t);
  end loop;
end $$;

create or replace function public.use_ai_preset(p_preset text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if not exists (select 1 from private.ai_presets where preset = p_preset) then
    raise exception 'Choose one of the listed services.' using errcode = '22023';
  end if;
  perform private.apply_ai_preset(p_preset);
end;
$$;

-- What reviewers may do ----------------------------------------------------------

-- A report can also be about a person: a student reports the teacher of a class, or the teacher a
-- student in it. Only administrators see those, and the person never learns who wrote it.
alter table public.content_reports
  add column person_id uuid references public.profiles (id) on delete cascade,
  add column class_id uuid references public.classes (id) on delete set null;
create index on public.content_reports (person_id);
create index on public.content_reports (class_id);

create policy "Reviewers read" on public.content_reports for select to authenticated
  using (person_id is null and (select private.is_reviewer()));

-- Without a student, the report is about the teacher of the class.
create function public.report_person(p_class uuid, p_reason text, p_student uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  c public.classes;
begin
  select * into c from public.classes where id = p_class;
  if not private.is_active() or c.id is null or not (case
      when p_student is null then private.belongs_to(c.id)
      else private.teaches(c.id) and exists (
        select 1 from public.class_members m where m.class_id = c.id and m.student_id = p_student) end) then
    raise exception 'You cannot report this.' using errcode = '42501';
  end if;
  perform private.require_limit('report', 20, interval '1 day');
  insert into public.content_reports (reporter_id, person_id, class_id, excerpt, reason)
    values (me, coalesce(p_student, c.teacher_id), c.id, 'Class: ' || c.name, trim(p_reason));
end;
$$;
grant execute on function public.report_person(uuid, text, uuid) to authenticated;

-- They correct mistakes. Adding and deleting stays with administrators.
create policy "Reviewers correct" on public.important_questions for update to authenticated
  using ((select private.is_reviewer()));

create or replace function public.resolve_report(p_report uuid, p_resolution text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_reviewer();
  if exists (select 1 from public.content_reports where id = p_report and person_id is not null) then
    perform private.require_role('admin');
  end if;
  update public.content_reports set status = 'resolved', resolution = trim(p_resolution),
    resolved_by = (select auth.uid()) where id = p_report;
  if not found then
    raise exception 'This report no longer exists.' using errcode = 'P0002';
  end if;
  perform private.log_activity('report.resolve', 'report', p_report::text);
end;
$$;

create or replace function public.review_question_set(p_set uuid, p_checked boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_reviewer();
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

-- The activity log ---------------------------------------------------------------

alter table public.activity_logs
  add column outcome text not null default 'done' check (outcome in ('done', 'refused', 'failed'));
create index on public.activity_logs (action, id desc);

-- The owner sees everything, everyone else on the team what they did themselves.
drop policy "Admins read the activity log" on public.activity_logs;
create policy "Owner reads everything" on public.activity_logs for select to authenticated
  using ((select private.is_owner()));
create policy "Staff read their own actions" on public.activity_logs for select to authenticated
  using (actor_id = (select auth.uid()) and (select private.is_reviewer()));

create function private.keep_log() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- When an account is deleted its entries stay, only the link to the person goes.
  if tg_op = 'UPDATE' then
    if new.actor_id is null and to_jsonb(new) - 'actor_id' = to_jsonb(old) - 'actor_id' then return new; end if;
  end if;
  raise exception 'Entries of the activity log cannot be changed or deleted.' using errcode = '42501';
end;
$$;
create trigger keep before update or delete on public.activity_logs
  for each row execute function private.keep_log();
create trigger keep_all before truncate on public.activity_logs
  for each statement execute function private.keep_log();
revoke update, delete, truncate on public.activity_logs from service_role;

-- For the backend: someone tried something that their role does not allow. A refusal inside the
-- database undoes everything the request did, so those appear only in Supabase's own logs.
create function public.log_refused(p_actor uuid, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.within_limit(p_actor, 'refused', 20, interval '1 hour') then
    insert into public.activity_logs (actor_id, action, entity, entity_id, outcome)
      values (p_actor, left(p_action, 80), 'access', p_actor::text, 'refused');
  end if;
end;
$$;
-- One entry for each time someone from the team logs in and opens the administration.
create function public.log_staff_visit(p_actor uuid, p_signed_in timestamptz) returns void
language sql security definer set search_path = '' as $$
  insert into public.activity_logs (actor_id, action, entity, entity_id)
  select p_actor, 'staff.enter', 'access', p_actor::text
  where not exists (select 1 from public.activity_logs
    where actor_id = p_actor and action = 'staff.enter' and created_at >= p_signed_in);
$$;
grant execute on function public.log_refused(uuid, text), public.log_staff_visit(uuid, timestamptz) to service_role;
