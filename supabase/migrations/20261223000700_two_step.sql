-- Two-step verification, enforced here so that it cannot be skipped by calling the API directly.
-- An account that uses an authenticator app counts as signed out until the code was entered.
-- Administrators must use one: without it, the admin role gives no access at all.

create function private.is_two_step() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2';
$$;

create function private.is_signed_in_fully() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_two_step() or not exists (
    select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified'
  );
$$;
grant execute on function private.is_signed_in_fully() to authenticated;

-- Every access rule and function in the project goes through one of these two.
create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_signed_in_fully() and exists (
    select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
  );
$$;

create or replace function private.has_role(wanted public.app_role) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_signed_in_fully()
    and (wanted <> 'admin' or private.is_two_step())
    and exists (
      select 1
      from public.user_roles r
      join public.profiles p on p.id = r.user_id
      where r.user_id = (select auth.uid()) and r.role = wanted and p.status = 'active'
    );
$$;

-- Profiles are readable for suspended accounts, so they need this rule of their own.
create policy "Complete the sign-in first" on public.profiles as restrictive for all to authenticated
  using ((select private.is_signed_in_fully()));

-- Supabase adds this helper when a project switches new tables' security on automatically.
-- Nobody needs to call it.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- Indexes for links between tables, so deleting an account or a subject stays fast.
create index on public.academic_resources (reviewed_by);
create index on public.academic_resources (unit_id);
create index on public.academic_resources (uploaded_by);
create index on public.activity_logs (actor_id);
create index on public.assignment_submissions (attempt_id);
create index on public.attempt_answers (question_id);
create index on public.classes (subject_id);
create index on public.content_reports (message_id);
create index on public.content_reports (question_id);
create index on public.content_reports (reporter_id);
create index on public.content_reports (resolved_by);
create index on public.learning_sessions (subject_id);
create index on public.learning_summaries (subject_id);
create index on public.messages (user_id);
create index on public.questions (topic_id);
create index on public.quizzes (subject_id);
create index on public.syllabus_versions (verified_by);
create index on public.teacher_profiles (reviewed_by);
create index on public.topic_progress (topic_id);
create index on public.user_roles (granted_by);
