-- Version 0.16: a login that was ended stops working at once, forgotten logins end by themselves,
-- and the activity log shows more signs of a stolen account.

-- Logins ----------------------------------------------------------------------------

-- The browser proves who it is with a pass that is valid for an hour. Until now it also worked for
-- the rest of that hour after somebody had logged out. Now the login itself has to exist as well,
-- so a copied pass is worthless as soon as its owner logs out or changes the password.
create function private.has_login() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions
    where id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid
      and user_id = (select auth.uid()) and (not_after is null or not_after > now()));
$$;

-- Every access rule and function goes through this one, also the rules for files.
create or replace function private.is_signed_in_fully() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_login() and (private.is_two_step() or not exists (
    select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'));
$$;

-- The web API calls this before every request. It also says clearly that a login has ended. The rules
-- of the tables alone would only show empty lists. The rest is as before.
create or replace function public.count_request() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return; end if;
  if not private.has_login() then
    raise exception 'Your login has ended. Please log in again.' using errcode = 'PT401';
  end if;
  if current_setting('transaction_read_only') = 'on' then return; end if;
  perform private.require_limit('request', 300, interval '1 minute');
end;
$$;

-- When a login has to end although nobody logged out. The team can do more, so its logins are
-- shorter: half a day without use, or a week in total. For everyone else it is 30 and 180 days.
create function private.is_login_over(p_user uuid, p_began timestamptz, p_used timestamptz, p_now timestamptz)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when exists (
      select 1 from public.user_roles where user_id = p_user and role in ('reviewer', 'admin', 'owner'))
    then p_used < p_now - interval '12 hours' or p_began < p_now - interval '7 days'
    else p_used < p_now - interval '30 days' or p_began < p_now - interval '180 days' end;
$$;
create function private.old_logins(p_now timestamptz) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from auth.sessions where private.is_login_over(user_id, created_at,
    greatest(created_at, updated_at, refreshed_at at time zone 'UTC'), p_now);
$$;
create function private.end_old_logins() returns int
language plpgsql security definer set search_path = '' as $$
declare ended int;
begin
  delete from auth.sessions where id in (select private.old_logins(now()));
  get diagnostics ended = row_count;
  return ended;
end;
$$;

-- The same as before, with one more task: once an hour the old logins end.
create or replace function private.start_timer() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if to_regprocedure('cron.schedule(text, text, text)') is null or to_regclass('vault.decrypted_secrets') is null then return false; end if;
  if private.job_secret() is null then
    execute 'select vault.create_secret($1, ''shikkhasetu_jobs'', ''Lets the timer start the work in the background'')'
      using replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  end if;
  execute 'select cron.schedule(''shikkhasetu-jobs'', ''* * * * *'', ''select private.call_jobs()'')';
  execute 'select cron.schedule(''shikkhasetu-clean-up'', ''17 21 * * *'', ''select private.plan_clean_up()'')';
  execute 'select cron.schedule(''shikkhasetu-logins'', ''13 * * * *'', ''select private.end_old_logins()'')';
  return true;
end;
$$;
select private.start_timer();

-- Signs of a stolen account -------------------------------------------------------------

-- Notes that a password, an address or the second step changed, whoever did it and wherever. The
-- entry says neither the old nor the new value. A problem here must never stop the change itself.
create function private.note_account_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  what text;
  who uuid;
begin
  if tg_table_name = 'users' then
    who := new.id;
    what := case when new.email is distinct from old.email then 'user.email_changed' else 'user.password_changed' end;
  elsif tg_op = 'DELETE' then
    who := old.user_id;
    what := 'user.two_step_off';
  else
    who := new.user_id;
    what := 'user.two_step_on';
  end if;
  -- When a whole account is deleted there is nothing to warn about.
  if exists (select 1 from auth.users where id = who) then
    insert into public.activity_logs (action, entity, entity_id) values (what, 'user', who::text);
  end if;
  return null;
exception when others then
  raise warning 'A change of an account was not noted: %', sqlerrm;
  return null;
end;
$$;
create trigger note_change after update on auth.users for each row
  when (new.encrypted_password is distinct from old.encrypted_password or new.email is distinct from old.email)
  execute function private.note_account_change();
create trigger note_two_step_on after update on auth.mfa_factors for each row
  when (new.status = 'verified' and old.status is distinct from new.status)
  execute function private.note_account_change();
create trigger note_two_step_off after delete on auth.mfa_factors for each row
  when (old.status = 'verified') execute function private.note_account_change();

-- As before, and the last action that is still allowed leaves an entry in the log. A refusal undoes
-- everything that belongs to it, so the refusals themselves could not be noted.
create or replace function private.within_limit(p_user uuid, p_action text, p_max int, p_period interval)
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
  -- Ten entries a day for one person are enough to see what is going on.
  if n = p_max and p_action not in ('refused', 'limit_note')
      and private.within_limit(p_user, 'limit_note', 10, interval '1 day') then
    insert into public.activity_logs (actor_id, action, entity, entity_id, details, outcome)
      values (p_user, 'limit.reached', 'access', p_user::text, jsonb_build_object('limit', p_action), 'refused');
  end if;
  return n <= p_max;
end;
$$;

-- The security page ------------------------------------------------------------------------

-- What the page showed before, and what happened to accounts in the last seven days.
alter function public.admin_security() rename to security_state;
alter function public.security_state() set schema private;
create function public.admin_security() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare since timestamptz := now() - interval '7 days';
begin
  perform private.require_owner();
  return private.security_state() || jsonb_build_object(
    -- The timer runs once an hour, so nothing should be overdue for more than two hours.
    'old_logins', (select count(*) from private.old_logins(now() - interval '2 hours')),
    'week', jsonb_build_object(
      'new_accounts', (select count(*) from auth.users where created_at > since),
      'password_resets', (select count(*) from auth.users where recovery_sent_at > since),
      'password_changes', (select count(*) from public.activity_logs where action = 'user.password_changed' and created_at > since),
      'two_step_off', (select count(*) from public.activity_logs where action = 'user.two_step_off' and created_at > since),
      'limits', (select count(distinct actor_id) from public.activity_logs where action = 'limit.reached' and created_at > since),
      'ai_used_up', (select count(*) from (
        select 1 from public.ai_requests where is_counted and user_id is not null and created_at > now() - interval '1 day'
        group by user_id having count(*) >= (select per_day from public.ai_limits)) x)));
end;
$$;
revoke execute on function private.security_state() from public, anon, authenticated;
revoke execute on function public.admin_security() from public, anon;
grant execute on function public.admin_security() to authenticated;
