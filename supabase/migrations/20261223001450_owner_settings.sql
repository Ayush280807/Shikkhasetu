-- What the owner can switch for the whole platform: maintenance, closed parts, limits, languages and
-- notifications. The database enforces all of it, so nobody gets around a switch by calling the API.
-- Signing in, two-step verification and the rules for access never depend on these settings.

alter table public.platform_settings
  -- Only the team gets in. Everyone else sees a page that says why.
  add column maintenance boolean not null default false,
  add column maintenance_note text not null default '' check (char_length(maintenance_note) <= 300),
  -- Parts of the website that are closed to everyone except the team.
  add column closed text[] not null default '{}'
    check (closed <@ array['papers', 'news', 'classes', 'practice']),
  -- The languages in which the AI answers. English always works.
  add column languages text[] not null default '{en,bn,hi}'
    check (languages <@ array['en', 'bn', 'hi'] and 'en' = any (languages)),
  -- What people get notifications about.
  add column notify_about text[] not null default '{news,papers,syllabus}'
    check (notify_about <@ array['news', 'papers', 'syllabus']),
  -- Who may publish official news. With 'owner', the pages it comes from are the owner's too.
  add column news_publishers text not null default 'reviewer' check (news_publishers in ('reviewer', 'admin', 'owner')),
  -- Limits for one student. Teachers and the team have higher ones for papers.
  add column papers_per_day int not null default 12 check (papers_per_day between 1 and 100),
  add column paper_pages_per_day int not null default 48 check (paper_pages_per_day between 1 and 400),
  add column papers_kept int not null default 60 check (papers_kept between 1 and 500),
  add column pictures_kept int not null default 60 check (pictures_kept between 1 and 500);
grant update (maintenance, maintenance_note, closed, languages, notify_about, news_publishers, papers_per_day,
  paper_pages_per_day, papers_kept, pictures_kept) on public.platform_settings to authenticated;

-- Maintenance -------------------------------------------------------------------

create function private.is_open() returns boolean
language sql stable security definer set search_path = '' as $$
  select not (select maintenance from public.platform_settings) or private.is_reviewer();
$$;

-- Every access rule and function in the project goes through one of these two. The roles of the
-- team do not ask whether the platform is open, so the two functions never call each other in a ring.
create or replace function private.has_role(wanted public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_signed_in_fully()
    and case when wanted in ('student', 'teacher') then private.is_open() else private.is_two_step() end
    and exists (
      select 1
      from public.user_roles r
      join public.profiles p on p.id = r.user_id
      where r.user_id = (select auth.uid()) and r.role = wanted and p.status = 'active'
    );
$$;
create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_signed_in_fully() and private.is_open() and exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
  );
$$;

-- For the backend, which works without the rules above. It also counts, because nobody needs more
-- than two requests in a second. The work that costs more has smaller limits of its own.
create function public.caller_state(p_user uuid, p_two_step boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare state text;
begin
  select case
      when p.status <> 'active' then 'suspended'
      when (select maintenance from public.platform_settings) and not (p_two_step and exists (
        select 1 from public.user_roles r where r.user_id = p.id and r.role in ('reviewer', 'admin', 'owner'))) then 'maintenance'
      else 'active' end
    into state from public.profiles p where p.id = p_user;
  if state = 'active' then
    if not private.within_limit(p_user, 'backend', 120, interval '1 minute') then return 'busy'; end if;
  end if;
  return state;
end;
$$;
revoke execute on function public.caller_state(uuid, boolean) from public, anon, authenticated;
grant execute on function public.caller_state(uuid, boolean) to service_role;

-- Closed registration is checked where accounts are made, so it cannot be avoided.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.platform_settings where maintenance or not signups_open) then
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

-- Closed parts --------------------------------------------------------------------

create function private.is_part_open(p_part text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.platform_settings where p_part = any (closed)) or private.is_reviewer();
$$;
create function private.may_use(p_part text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and private.is_part_open(p_part);
$$;
grant execute on function private.is_part_open(text), private.may_use(text) to authenticated;

-- Stops new records of a closed part, whichever function or page they come from.
create function private.check_part() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null and not private.is_part_open(tg_argv[0]) then
    raise exception 'This part of ShikkhaSetu is closed for now. Please try again later.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Hides the records of a part while it is closed, and stops new ones.
create procedure private.guard_part(p_part text, p_tables text[], p_new text[])
language plpgsql set search_path = '' as $$
declare t text;
begin
  foreach t in array p_tables loop
    execute format('create policy "Only while this part is open" on public.%I as restrictive for all to authenticated
      using ((select private.is_part_open(%L)))', t, p_part);
  end loop;
  foreach t in array p_new loop
    execute format('create trigger check_part before insert on public.%I for each row execute function private.check_part(%L)', t, p_part);
  end loop;
end;
$$;
call private.guard_part('classes',
  array['classes', 'class_members', 'class_announcements', 'class_resources', 'assignments', 'assignment_submissions'],
  array['classes', 'class_members', 'class_announcements', 'class_resources', 'assignments', 'assignment_submissions']);
-- Nobody loses a test that has already begun: only new attempts are stopped.
call private.guard_part('practice', '{}', array['quiz_attempts']);

create or replace function private.teaches(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role('teacher') and private.is_part_open('classes') and exists (
    select 1 from public.classes where id = p_class and teacher_id = (select auth.uid()));
$$;
create or replace function private.belongs_to(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_part_open('classes') and exists (
    select 1 from public.class_members where class_id = p_class and student_id = (select auth.uid()));
$$;

-- Limits ----------------------------------------------------------------------------

create or replace function private.has_picture_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < (select pictures_kept from public.platform_settings) from storage.objects
  where bucket_id = 'uploads' and name like (select auth.uid())::text || '/%';
$$;

-- Emergency ---------------------------------------------------------------------------

-- Logs out everyone but the owner, for example after a password was stolen. A page that is open
-- keeps working until its short-lived pass runs out.
create function public.end_all_sessions() returns int
language plpgsql security definer set search_path = '' as $$
declare ended int;
begin
  perform private.require_owner();
  delete from auth.sessions where user_id <> (select auth.uid());
  get diagnostics ended = row_count;
  perform private.log_activity('platform_settings.sign_out_all', 'platform_settings', null, jsonb_build_object('devices', ended));
  return ended;
end;
$$;
revoke execute on function public.end_all_sessions() from public, anon;
grant execute on function public.end_all_sessions() to authenticated;
