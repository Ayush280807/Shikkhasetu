-- All universities of West Bengal: where each record comes from, colleges and their courses, and a
-- syllabus that belongs to the year in which a student's batch started.

-- Where a record comes from ------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['universities', 'institutions', 'programmes'] loop
    execute format($f$alter table public.%I
      add column source_name text not null default '' check (char_length(source_name) <= 200),
      add column source_url text not null default '' check (source_url = '' or source_url ~ '^https?://'),
      add column source_checked_on date,
      add column verification public.verification not null default 'unverified',
      add column verified_by uuid references public.profiles (id) on delete set null,
      add column verified_at timestamptz,
      add column notes text not null default '' check (char_length(notes) <= 2000)$f$, t);
    execute format('create index on public.%I (verified_by)', t);
  end loop;
end $$;

alter table public.universities
  add column slug text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  add column kind text not null default 'state'
    check (kind in ('state', 'state_open', 'state_private', 'central', 'deemed', 'national')),
  add column state text not null default 'West Bengal',
  add column district text not null default '',
  add column website text not null default '' check (website = '' or website ~ '^https?://'),
  -- The number in the national directory (AISHE), so an import finds the same record again.
  add column directory_code text unique,
  add column founded int check (founded between 1700 and 2100);

alter table public.institutions
  add column kind text not null default 'affiliated'
    check (kind in ('campus', 'constituent', 'affiliated', 'autonomous', 'recognised', 'centre')),
  add column management text not null default ''
    check (management in ('', 'central', 'state', 'aided', 'local', 'university', 'private')),
  add column district text not null default '',
  add column website text not null default '' check (website = '' or website ~ '^https?://'),
  add column directory_code text unique,
  add column founded int check (founded between 1700 and 2100),
  -- Who sets the examinations, when it is not the university.
  add column exam_authority text not null default '' check (char_length(exam_authority) <= 200),
  add column is_active boolean not null default true;
-- Two colleges in different districts may have the same name.
alter table public.institutions drop constraint institutions_university_id_name_key;
alter table public.institutions add constraint institutions_one_name unique (university_id, name, district);
create index institutions_name_idx on public.institutions using gin (name extensions.gin_trgm_ops);

alter table public.programmes
  add column level text not null default 'undergraduate'
    check (level in ('certificate', 'diploma', 'undergraduate', 'integrated', 'postgraduate', 'doctoral')),
  add column term_kind text not null default 'semester' check (term_kind in ('semester', 'year')),
  -- The council that also sets rules for this profession, such as the Bar Council of India.
  add column regulator text not null default '' check (char_length(regulator) <= 120),
  -- Kept by a trigger. Most lists show only programmes with a syllabus.
  add column has_syllabus boolean not null default false;
-- Null means that the number of semesters or years has not been confirmed yet.
alter table public.programmes alter column semesters drop not null;
create index on public.programmes (university_id) where has_syllabus;

-- Which college offers which course.
create table public.institution_programmes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  programme_id uuid not null references public.programmes (id) on delete cascade,
  unique (institution_id, programme_id)
);
create index on public.institution_programmes (programme_id);

-- Syllabus versions ----------------------------------------------------------------

-- How an examination is built. Pages and the AI rely on this shape, so nothing else is accepted.
create function private.is_exam_pattern(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or coalesce(jsonb_typeof(p) = 'object' and p - array['marks', 'minutes', 'groups', 'source_url'] = '{}'
    and p @@ '$.marks >= 1 && $.marks <= 1000 && $.minutes >= 10 && $.minutes <= 600'
    and p ->> 'source_url' ~ '^https://\S+$' and char_length(p ->> 'source_url') <= 500
    and case when jsonb_typeof(p -> 'groups') = 'array' then jsonb_array_length(p -> 'groups') between 1 and 10
      and jsonb_array_length(p -> 'groups') = (select count(*) from jsonb_path_query(p, '$.groups[*] ? (
        @.name like_regex "^[^<>]{1,40}$" && @.marks > 0 && @.marks <= 200 && @.ask >= 1 && @.ask <= 100
        && @.answer >= 1 && @.answer <= @.ask)')) end, false);
$$;
grant execute on function private.is_exam_pattern(jsonb) to authenticated, service_role;

alter table public.syllabus_versions
  -- Only for an autonomous college with a syllabus of its own.
  add column institution_id uuid references public.institutions (id) on delete cascade,
  add column regulation text not null default '' check (char_length(regulation) <= 200),
  add column source_name text not null default '' check (char_length(source_name) <= 200),
  add column source_checked_on date,
  add column published_on date,
  add column replaces uuid references public.syllabus_versions (id) on delete set null,
  -- How the examination is built, from an official document: {"marks": 70, "minutes": 180,
  -- "groups": [{"name": "A", "marks": 1, "ask": 10, "answer": 10}], "source_url": "https://…"}.
  add column exam_pattern jsonb check (private.is_exam_pattern(exam_pattern));
create index on public.syllabus_versions (institution_id);
create index on public.syllabus_versions (replaces);

-- Most courses have no syllabus here yet, so their students write down their subjects themselves.
-- Such a subject belongs to one person. Nobody else sees it.
alter table public.subjects
  add column credits numeric(4, 1) check (credits between 0 and 60),
  add column owner_id uuid references public.profiles (id) on delete cascade,
  alter column syllabus_version_id drop not null,
  add constraint subjects_have_a_home check ((syllabus_version_id is null) = (owner_id is not null)),
  drop constraint subjects_code_check,
  add constraint subjects_code_check check (
    char_length(code) between case when owner_id is null then 1 else 0 end and 40);
create unique index subjects_own_name_idx on public.subjects (owner_id, lower(name));

create function private.note_syllabus() returns trigger
language plpgsql security definer set search_path = '' as $$
declare changed uuid := case when tg_op = 'DELETE' then old.programme_id else new.programme_id end;
begin
  update public.programmes p set has_syllabus = x.found
    from (select exists (select 1 from public.syllabus_versions where programme_id = changed) as found) x
    where p.id = changed and p.has_syllabus <> x.found;
  return null;
end;
$$;
create trigger note after insert or delete on public.syllabus_versions
  for each row execute function private.note_syllabus();
update public.programmes p set has_syllabus = true
  where exists (select 1 from public.syllabus_versions v where v.programme_id = p.id);

-- Official rules for students whose syllabus changes while they study. They have no effect until
-- someone has compared them with the document and approved them.
create table public.curriculum_transitions (
  id uuid primary key default gen_random_uuid(),
  from_version uuid not null references public.syllabus_versions (id) on delete cascade,
  to_version uuid references public.syllabus_versions (id) on delete cascade,
  -- move: a batch continues with another syllabus. backlog: how old papers can still be passed.
  -- bridge: an extra course that a batch has to take.
  kind text not null check (kind in ('move', 'backlog', 'bridge')),
  from_year int not null check (from_year between 2000 and 2100),
  to_year int not null check (to_year between from_year and 2100),
  from_semester int check (from_semester between 1 and 12),
  rule text not null check (char_length(rule) between 10 and 2000),
  source_name text not null default '' check (char_length(source_name) <= 200),
  source_url text not null check (source_url ~ '^https?://'),
  published_on date,
  verification public.verification not null default 'unverified',
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind <> 'move' or (to_version is not null and to_version <> from_version))
);
create index on public.curriculum_transitions (from_version);
create index on public.curriculum_transitions (to_version);
create index on public.curriculum_transitions (verified_by);

create function private.is_checked(p_state public.verification) returns boolean
language sql immutable set search_path = '' as $$ select p_state in ('verified', 'approved'); $$;

-- What a student studies -------------------------------------------------------------

alter table public.student_enrolments
  add column university_id uuid references public.universities (id) on delete restrict,
  add column institution_id uuid references public.institutions (id) on delete set null,
  add column programme_id uuid references public.programmes (id) on delete restrict,
  -- Written by the student when the course is not in the list.
  add column programme_name text not null default '' check (char_length(programme_name) <= 200),
  add column lateral_entry boolean not null default false,
  -- The year in which this student's batch started. It decides which syllabus applies.
  add column batch_year int generated always as (admission_year - case when lateral_entry then 1 else 0 end) stored,
  alter column syllabus_version_id drop not null;
update public.student_enrolments e set programme_id = p.id, university_id = p.university_id
  from public.syllabus_versions v join public.programmes p on p.id = v.programme_id
  where v.id = e.syllabus_version_id;
alter table public.student_enrolments alter column university_id set not null;
create index on public.student_enrolments (university_id);
create index on public.student_enrolments (institution_id);
create index on public.student_enrolments (programme_id);

-- The syllabus of a batch: the last one that had started when the batch did. A revision for later
-- batches is never chosen, however new it is. A college's own syllabus comes before the university's,
-- and an import that nobody has reviewed yet never takes the place of a syllabus that is in use.
create function private.version_for(p_programme uuid, p_institution uuid, p_batch int) returns uuid
language sql stable set search_path = '' as $$
  select v.id from public.syllabus_versions v
    where v.programme_id = p_programme and v.verification <> 'archived'
      and (v.institution_id is null or v.institution_id = p_institution)
      and p_batch >= v.from_year and (v.to_year is null or p_batch <= v.to_year)
    order by v.institution_id is null, v.verification = 'imported', v.from_year desc, v.label limit 1;
$$;

create function public.save_study_profile(
  p_full_name text, p_university uuid, p_programme uuid, p_programme_name text,
  p_institution uuid, p_institution_name text, p_admission_year int, p_lateral boolean,
  p_semester int, p_subjects uuid[], p_language public.app_language, p_level text,
  p_confirmed boolean, p_memory boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  before public.student_enrolments;
  course public.programmes;
  college public.institutions;
  version uuid;
  batch int := p_admission_year - case when p_lateral then 1 else 0 end;
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  if not p_confirmed and not exists (select 1 from public.profiles where id = me and adult_confirmed_at is not null) then
    raise exception 'ShikkhaSetu is currently for students aged 18 or over.' using errcode = '22023';
  end if;
  if char_length(trim(p_full_name)) < 2 then
    raise exception 'Enter your name.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.universities where id = p_university and is_active) then
    raise exception 'Choose your university.' using errcode = '22023';
  end if;
  if p_institution is not null then
    select * into college from public.institutions where id = p_institution and university_id = p_university;
    if college.id is null then
      raise exception 'That college does not belong to this university.' using errcode = '22023';
    end if;
  elsif char_length(trim(coalesce(p_institution_name, ''))) < 2 then
    raise exception 'Choose your college, or write its name.' using errcode = '22023';
  end if;
  if p_programme is not null then
    select * into course from public.programmes where id = p_programme and university_id = p_university and is_active;
    if course.id is null then
      raise exception 'That course does not belong to this university.' using errcode = '22023';
    end if;
    if p_semester > course.semesters then
      raise exception 'That % is not part of this programme.', course.term_kind using errcode = '22023';
    end if;
  elsif char_length(trim(coalesce(p_programme_name, ''))) < 2 then
    raise exception 'Choose your course, or write its name.' using errcode = '22023';
  end if;
  if p_admission_year > extract(year from now() at time zone 'Asia/Kolkata') then
    raise exception 'The admission year is in the future.' using errcode = '22023';
  end if;

  select * into before from public.student_enrolments where user_id = me;
  if before.programme_id = p_programme and before.batch_year = batch and before.syllabus_version_id is not null
      and before.institution_id is not distinct from p_institution then
    -- Nothing that decides the syllabus has changed, so the student keeps the one they have.
    version := before.syllabus_version_id;
  else
    version := private.version_for(p_programme, p_institution, batch);
  end if;

  update public.profiles
    set full_name = trim(p_full_name),
        adult_confirmed_at = coalesce(adult_confirmed_at, now()),
        terms_accepted_at = coalesce(terms_accepted_at, now()),
        onboarded_at = coalesce(onboarded_at, now())
    where id = me;
  insert into public.student_enrolments (user_id, university_id, programme_id, programme_name, institution_id,
      institution_name, syllabus_version_id, semester, admission_year, lateral_entry)
    values (me, p_university, p_programme, case when p_programme is null then trim(p_programme_name) else '' end,
      p_institution, coalesce(college.name, trim(p_institution_name)), version, p_semester, p_admission_year, p_lateral)
    on conflict (user_id) do update set university_id = excluded.university_id, programme_id = excluded.programme_id,
      programme_name = excluded.programme_name, institution_id = excluded.institution_id,
      institution_name = excluded.institution_name, syllabus_version_id = excluded.syllabus_version_id,
      semester = excluded.semester, admission_year = excluded.admission_year,
      lateral_entry = excluded.lateral_entry, updated_at = now();
  -- Subjects that the student added stay until the student removes them.
  delete from public.student_subjects m using public.subjects s
    where m.user_id = me and s.id = m.subject_id and s.owner_id is null;
  insert into public.student_subjects (user_id, subject_id)
    select me, s.id from public.subjects s
    where s.id = any (p_subjects) and s.syllabus_version_id = version and s.is_active;
  update public.learning_preferences
    set language = p_language, level = p_level,
        memory_consented_at = case when p_memory then coalesce(memory_consented_at, now()) end
    where user_id = me;
end;
$$;

-- The website before this version calls this one, only for courses that have a syllabus.
create or replace function public.save_academic_profile(
  p_full_name text, p_programme uuid, p_institution text, p_admission_year int,
  p_semester int, p_subjects uuid[], p_language public.app_language, p_level text,
  p_confirmed boolean, p_memory boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  if private.version_for(p_programme, null, p_admission_year) is null then
    raise exception 'We do not have a syllabus for that programme and admission year yet.' using errcode = 'P0002';
  end if;
  perform public.save_study_profile(p_full_name,
    (select university_id from public.programmes where id = p_programme), p_programme, '', null, p_institution,
    p_admission_year, false, p_semester, p_subjects, p_language, p_level, p_confirmed, p_memory);
end;
$$;

-- Which syllabus applies to the caller, why, and what else is known about it.
create function public.my_curriculum() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'university', jsonb_build_object('id', u.id, 'name', u.name, 'short_name', u.short_name, 'slug', u.slug, 'website', u.website),
    'college', e.institution_name,
    'exam_authority', coalesce(nullif(i.exam_authority, ''), u.name),
    'course', coalesce(p.degree || case when p.branch <> '' then ' in ' || p.branch else '' end, e.programme_name),
    'term_kind', coalesce(p.term_kind, 'semester'),
    'semester', e.semester, 'admission_year', e.admission_year, 'lateral_entry', e.lateral_entry, 'batch_year', e.batch_year,
    'version', case when v.id is not null then to_jsonb(v) - array['verified_by', 'programme_id', 'institution_id', 'replaces'] end,
    'own_college', v.institution_id is not null,
    -- A syllabus for later batches exists. It does not change this student's.
    'later', (select jsonb_build_object('label', n.label, 'from_year', n.from_year, 'source_url', n.source_url, 'verification', n.verification)
      from public.syllabus_versions n where n.programme_id = e.programme_id and n.verification <> 'archived'
        and n.institution_id is not distinct from v.institution_id and n.from_year > e.batch_year
      order by n.from_year limit 1),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'rule', t.rule,
        'source_url', t.source_url, 'source_name', t.source_name, 'published_on', t.published_on,
        'from_semester', t.from_semester, 'to_label', n.label,
        'applies_now', t.kind = 'move' and e.semester >= coalesce(t.from_semester, 1)) order by t.kind desc, t.created_at), '[]')
      from public.curriculum_transitions t left join public.syllabus_versions n on n.id = t.to_version
      where t.from_version = e.syllabus_version_id and private.is_checked(t.verification)
        and e.batch_year between t.from_year and t.to_year))
  from public.student_enrolments e
  join public.universities u on u.id = e.university_id
  left join public.programmes p on p.id = e.programme_id
  left join public.institutions i on i.id = e.institution_id
  left join public.syllabus_versions v on v.id = e.syllabus_version_id
  where e.user_id = (select auth.uid()) and private.is_active();
$$;

-- A student changes to the other syllabus only by their own decision, and only when an approved
-- official rule says so. Papers with the same code are kept.
create function public.follow_transition(p_transition uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  t public.curriculum_transitions;
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  select x.* into t from public.curriculum_transitions x
    join public.student_enrolments e on e.user_id = me and e.syllabus_version_id = x.from_version
    where x.id = p_transition and x.kind = 'move' and private.is_checked(x.verification)
      and e.batch_year between x.from_year and x.to_year and e.semester >= coalesce(x.from_semester, 1);
  if t.id is null then
    raise exception 'This rule does not apply to you.' using errcode = '42501';
  end if;
  update public.student_enrolments set syllabus_version_id = t.to_version, updated_at = now() where user_id = me;
  with mine as (
    delete from public.student_subjects m using public.subjects s
      where m.user_id = me and s.id = m.subject_id and s.owner_id is null returning m.subject_id)
  insert into public.student_subjects (user_id, subject_id)
    select me, n.id from mine join public.subjects o on o.id = mine.subject_id
      join public.subjects n on n.syllabus_version_id = t.to_version and n.code = o.code and n.is_active;
end;
$$;

create function public.add_own_subject(p_name text, p_code text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  title text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  new_id uuid;
begin
  if not private.is_active() or not exists (select 1 from public.student_enrolments where user_id = me) then
    raise exception 'Set up your profile first.' using errcode = '42501';
  end if;
  if char_length(title) not between 2 and 200 or char_length(trim(coalesce(p_code, ''))) > 40 then
    raise exception 'Write the name of the subject, and its code if it has one.' using errcode = '22023';
  end if;
  if (select count(*) from public.subjects where owner_id = me) >= 60 then
    raise exception 'You can add up to 60 subjects. Remove one that you no longer need.' using errcode = '22023';
  end if;
  insert into public.subjects (owner_id, semester, code, name)
    select me, e.semester, upper(trim(coalesce(p_code, ''))), title from public.student_enrolments e where e.user_id = me
    on conflict (owner_id, lower(name)) do update set code = excluded.code, semester = excluded.semester, is_active = true
    returning id into new_id;
  insert into public.student_subjects (user_id, subject_id) values (me, new_id) on conflict do nothing;
  return new_id;
end;
$$;
-- Results and conversations about the subject stay, so it is only taken off the list when it has some.
create function public.remove_own_subject(p_subject uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not private.is_active() or not exists (select 1 from public.subjects where id = p_subject and owner_id = me) then
    raise exception 'You did not add this subject.' using errcode = '42501';
  end if;
  delete from public.student_subjects where user_id = me and subject_id = p_subject;
  if exists (select 1 from public.quizzes where subject_id = p_subject)
      or exists (select 1 from public.learning_sessions where subject_id = p_subject) then
    update public.subjects set is_active = false where id = p_subject;
  else
    delete from public.subjects where id = p_subject;
  end if;
end;
$$;

-- A conversation, a quiz, a question or a class is about a subject of a syllabus, or about one that
-- the same person added. The subjects that other students named for themselves are out of reach.
create function private.check_subject() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.subjects where id = new.subject_id and owner_id is not null
      and owner_id is distinct from (to_jsonb(new) ->> tg_argv[0])::uuid) then
    raise exception 'Choose one of your subjects.' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger check_subject before insert or update of subject_id on public.learning_sessions
  for each row execute function private.check_subject('user_id');
create trigger check_subject before insert or update of subject_id on public.quizzes
  for each row execute function private.check_subject('owner_id');
create trigger check_subject before insert or update of subject_id on public.questions
  for each row execute function private.check_subject('owner_id');
create trigger check_subject before insert or update of subject_id on public.classes
  for each row execute function private.check_subject('teacher_id');

-- Review -------------------------------------------------------------------------------

-- One action for every kind of academic record. Which source was compared is part of the record.
create function public.review_record(p_table text, p_id uuid, p_state public.verification) returns void
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
begin
  perform private.require_role('admin');
  if p_table not in ('universities', 'institutions', 'programmes', 'syllabus_versions', 'curriculum_transitions') then
    raise exception 'This cannot be reviewed.' using errcode = '22023';
  end if;
  execute format($f$update public.%I set verification = $2,
      verified_by = case when private.is_checked($2) then $3 end,
      verified_at = case when private.is_checked($2) then now() end
    where id = $1 and ($2 <> 'verified' or source_url <> '') returning id$f$, p_table)
    into found_id using p_id, p_state, (select auth.uid());
  if found_id is null then
    raise exception 'Add the official source first.' using errcode = '22023';
  end if;
  perform private.log_activity('record.' || p_state, p_table, p_id::text);
end;
$$;
-- The older action does the same for a syllabus.
create or replace function public.verify_syllabus(p_version uuid, p_verified boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  perform public.review_record('syllabus_versions', p_version, case when p_verified then 'verified' else 'unverified' end::public.verification);
end;
$$;

-- An edit takes the mark away, as it already does for a syllabus.
create function private.record_changed() returns trigger
language plpgsql set search_path = '' as $$
declare
  quiet text[] := array['verification', 'verified_by', 'verified_at', 'is_active', 'has_syllabus', 'notes', 'source_checked_on', 'slug', 'area', 'short_name'];
begin
  if private.is_checked(new.verification) and new.verification = old.verification
      and to_jsonb(new) - quiet is distinct from to_jsonb(old) - quiet then
    new.verification = 'unverified';
    new.verified_by = null;
    new.verified_at = null;
  end if;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['universities', 'institutions', 'programmes', 'curriculum_transitions'] loop
    execute format('create trigger unverify before update on public.%I for each row execute function private.record_changed()', t);
  end loop;
end $$;
create or replace function private.syllabus_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
  version uuid;
begin
  version := case tg_table_name
    when 'subjects' then (row_data ->> 'syllabus_version_id')::uuid
    when 'units' then (select syllabus_version_id from public.subjects where id = (row_data ->> 'subject_id')::uuid)
    else (select s.syllabus_version_id from public.units u join public.subjects s on s.id = u.subject_id
          where u.id = (row_data ->> 'unit_id')::uuid)
  end;
  update public.syllabus_versions set verification = 'unverified', verified_by = null, verified_at = null
    where id = version and private.is_checked(verification);
  return null;
end;
$$;
create or replace function private.version_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.label, new.from_year, new.to_year, new.source_url, new.institution_id, new.exam_pattern, new.regulation)
      is distinct from (old.label, old.from_year, old.to_year, old.source_url, old.institution_id, old.exam_pattern, old.regulation) then
    new.verification = 'unverified';
    new.verified_by = null;
    new.verified_at = null;
  end if;
  return new;
end;
$$;

-- Access -------------------------------------------------------------------------------

alter table public.institution_programmes enable row level security;
alter table public.curriculum_transitions enable row level security;
create policy "Everyone reads" on public.institution_programmes for select to anon, authenticated using (true);
create policy "Everyone reads approved rules" on public.curriculum_transitions for select to anon, authenticated
  using (private.is_checked(verification));
create policy "Admins read" on public.curriculum_transitions for select to authenticated
  using ((select private.has_role('admin')));
do $$
declare t text;
begin
  foreach t in array array['institution_programmes', 'curriculum_transitions'] loop
    execute format('create policy "Admins add" on public.%I for insert to authenticated with check ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins edit" on public.%I for update to authenticated using ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins delete" on public.%I for delete to authenticated using ((select private.has_role(''admin'')))', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_change()', t);
  end loop;
  -- Reviewing is an action of its own. Who reviewed something is not public.
  foreach t in array array['universities', 'institutions', 'programmes'] loop
    execute format('revoke insert, update on public.%I from authenticated', t);
  end loop;
end $$;
drop policy "Active accounts only" on public.institutions;
create policy "Visitors read" on public.institutions for select to anon using (is_active);

revoke all on public.institution_programmes, public.curriculum_transitions from anon, authenticated;
grant select on public.institution_programmes to anon, authenticated;
grant insert, delete on public.institution_programmes to authenticated;
grant select (id, from_version, to_version, kind, from_year, to_year, from_semester, rule, source_name, source_url, published_on, verification)
  on public.curriculum_transitions to anon, authenticated;
grant insert (from_version, to_version, kind, from_year, to_year, from_semester, rule, source_name, source_url, published_on),
  update (from_version, to_version, kind, from_year, to_year, from_semester, rule, source_name, source_url, published_on),
  delete on public.curriculum_transitions to authenticated;
grant all on public.institution_programmes, public.curriculum_transitions to service_role;

grant select (slug, kind, state, district, website, directory_code, founded, source_name, source_url, source_checked_on, verification, notes)
  on public.universities to anon;
grant select (id, university_id, name, kind, management, district, website, directory_code, founded, exam_authority,
  is_active, source_name, source_url, source_checked_on, verification, notes) on public.institutions to anon;
grant select (level, term_kind, regulator, has_syllabus, source_name, source_url, source_checked_on, verification, notes)
  on public.programmes to anon;
grant select (institution_id, regulation, source_name, source_checked_on, published_on, replaces, exam_pattern)
  on public.syllabus_versions to anon;
grant select (credits) on public.subjects to anon;

-- Own subjects of students are private, also for administrators.
drop policy "Signed-in users read" on public.subjects;
drop policy "Visitors read" on public.subjects;
drop policy "Admins add" on public.subjects;
drop policy "Admins edit" on public.subjects;
drop policy "Admins delete" on public.subjects;
create policy "Signed-in users read" on public.subjects for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "Visitors read" on public.subjects for select to anon using (is_active and syllabus_version_id is not null);
create policy "Admins add" on public.subjects for insert to authenticated
  with check (owner_id is null and (select private.has_role('admin')));
create policy "Admins edit" on public.subjects for update to authenticated
  using (owner_id is null and (select private.has_role('admin')));
create policy "Admins delete" on public.subjects for delete to authenticated
  using (owner_id is null and (select private.has_role('admin')));

grant insert (name, short_name, is_active, slug, kind, state, district, website, directory_code, founded, source_name, source_url, source_checked_on, notes),
  update (name, short_name, is_active, slug, kind, state, district, website, directory_code, founded, source_name, source_url, source_checked_on, notes)
  on public.universities to authenticated;
grant insert (university_id, name, kind, management, district, website, directory_code, founded, exam_authority, is_active, source_name, source_url, source_checked_on, notes),
  update (university_id, name, kind, management, district, website, directory_code, founded, exam_authority, is_active, source_name, source_url, source_checked_on, notes)
  on public.institutions to authenticated;
grant insert (university_id, degree, branch, code, semesters, is_active, slug, short_name, area, level, term_kind, regulator, source_name, source_url, source_checked_on, notes),
  update (university_id, degree, branch, code, semesters, is_active, slug, short_name, area, level, term_kind, regulator, source_name, source_url, source_checked_on, notes)
  on public.programmes to authenticated;
grant insert (institution_id, regulation, source_name, source_checked_on, published_on, replaces, exam_pattern),
  update (institution_id, regulation, source_name, source_checked_on, published_on, replaces, exam_pattern)
  on public.syllabus_versions to authenticated;

grant execute on function
  public.save_study_profile(text, uuid, uuid, text, uuid, text, int, boolean, int, uuid[], public.app_language, text, boolean, boolean),
  public.my_curriculum(), public.follow_transition(uuid), public.add_own_subject(text, text), public.remove_own_subject(uuid), public.review_record(text, uuid, public.verification)
  to authenticated;
grant execute on function private.is_checked(public.verification) to anon, authenticated, service_role;

-- What is known about each university ----------------------------------------------------

-- The stage follows from the records themselves. Nobody can type it in.
create function public.academic_coverage() returns table (
  university_id uuid, stage int, colleges bigint, courses bigint, courses_with_syllabus bigint,
  papers bigint, checked_syllabi bigint, question_papers bigint, steps boolean[])
language sql stable set search_path = '' as $$
  with c as (select i.university_id as id, count(*) as n from public.institutions i where i.is_active group by 1),
  p as (select g.university_id as id, count(*) as n, count(*) filter (where g.has_syllabus) as with_syllabus
    from public.programmes g where g.is_active group by 1),
  v as (select g.university_id as id, count(*) filter (where v.verification in ('verified', 'approved')) as checked,
      count(distinct v.programme_id) filter (where v.verification in ('verified', 'approved')) as checked_courses
    from public.syllabus_versions v join public.programmes g on g.id = v.programme_id and g.is_active group by 1),
  s as (select g.university_id as id, count(*) as n, count(*) filter (where exists (
        select 1 from public.subject_question_sets q where q.subject_id = s.id)) as with_questions
    from public.subjects s join public.syllabus_versions v on v.id = s.syllabus_version_id
    join public.programmes g on g.id = v.programme_id and g.is_active where s.is_active group by 1),
  -- Each step is judged on its own: courses can be listed before anyone has verified the university.
  known as (select u.id, coalesce(c.n, 0) as colleges, coalesce(p.n, 0) as courses, coalesce(p.with_syllabus, 0) as with_syllabus,
      coalesce(s.n, 0) as papers, coalesce(v.checked, 0) as checked, coalesce(s.with_questions, 0) as with_questions,
      array[true, u.verification in ('verified', 'approved'), coalesce(c.n, 0) > 0, coalesce(p.n, 0) > 0,
        coalesce(s.n, 0) > 0, coalesce(v.checked, 0) > 0,
        u.verification in ('verified', 'approved') and coalesce(p.n, 0) > 0 and coalesce(v.checked_courses, 0) = p.n
          and coalesce(s.with_questions, 0) > 0] as steps
    from public.universities u
    left join c on c.id = u.id left join p on p.id = u.id left join v on v.id = u.id left join s on s.id = u.id
    where u.is_active)
  select k.id, (select max(n) from unnest(k.steps) with ordinality x (done, n) where x.done)::int,
    k.colleges, k.courses, k.with_syllabus, k.papers, k.checked, k.with_questions, k.steps
  from known k;
$$;
grant execute on function public.academic_coverage() to anon, authenticated;

-- For administrators and for the tutor ----------------------------------------------------

create function private.course_name(p_programme uuid, p_written text, p_short boolean default false) returns text
language sql stable set search_path = '' as $$
  select coalesce((select case when p_short and g.short_name <> '' then g.short_name
      else g.degree || case when g.branch <> '' then ' in ' || g.branch else '' end end
    from public.programmes g where g.id = p_programme), p_written);
$$;
create function private.study_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('stream', private.course_name(e.programme_id, e.programme_name, true),
      'course', private.course_name(e.programme_id, e.programme_name), 'university', u.name,
      'institution', e.institution_name, 'term_kind', coalesce(g.term_kind, 'semester'), 'semester', e.semester,
      'admission_year', e.admission_year, 'batch_year', e.batch_year, 'syllabus', v.label,
      'syllabus_checked', coalesce(private.is_checked(v.verification), false))
    from public.student_enrolments e join public.universities u on u.id = e.university_id
    left join public.programmes g on g.id = e.programme_id
    left join public.syllabus_versions v on v.id = e.syllabus_version_id
    where e.user_id = p_user;
$$;

create or replace function public.admin_user(p_user uuid) returns jsonb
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
      'study', private.study_of(p.id),
      'teacher', (select jsonb_build_object('status', t.status, 'institution', t.institution_name, 'expertise', t.expertise)
        from public.teacher_profiles t where t.user_id = p.id),
      'conversations', (select count(*) from public.learning_sessions s where s.user_id = p.id),
      'quizzes', (select count(*) from public.quiz_attempts a where a.user_id = p.id and a.status = 'graded'),
      'pictures', (select count(*) from public.uploads x where x.user_id = p.id),
      'classes_joined', (select count(*) from public.class_members m where m.student_id = p.id),
      'classes_taught', (select count(*) from public.classes c where c.teacher_id = p.id),
      'reports', (select count(*) from public.content_reports r where r.person_id = p.id),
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

-- The documents that the tutor may quote -----------------------------------------------------------

-- A document belongs to one paper. The same paper of the same university and regulation is taught in
-- several branches, so its documents serve all of them. Without a chosen paper, the papers of the
-- student's own syllabus count. Another university or another version of the syllabus never does.
create index subjects_code_idx on public.subjects (code);
create function private.papers_for(p_user uuid, p_subject uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  with own as (
    select s.code, s.name, v.from_year, v.institution_id, p.university_id
    from public.subjects s join public.syllabus_versions v on v.id = s.syllabus_version_id
    join public.programmes p on p.id = v.programme_id
    -- One value, so that the database can look it up instead of reading all papers.
    where v.id = (select case when p_subject is not null
        then (select x.syllabus_version_id from public.subjects x where x.id = p_subject)
        else (select e.syllabus_version_id from public.student_enrolments e where e.user_id = p_user) end)
      and (p_subject is null or s.id = p_subject)
  )
  select distinct s.id from own o
  join public.subjects s on s.code = o.code and s.name = o.name
  join public.syllabus_versions v on v.id = s.syllabus_version_id and v.from_year = o.from_year
    and v.institution_id is not distinct from o.institution_id
  join public.programmes p on p.id = v.programme_id and p.university_id = o.university_id;
$$;

drop function public.search_knowledge(extensions.vector, text, uuid, int);
create function public.search_knowledge(
  p_embedding extensions.vector(1536), p_query text, p_subject uuid, p_limit int default 6, p_user uuid default null)
returns table (chunk_id uuid, resource_id uuid, title text, source_name text, source_url text,
               trust public.resource_trust, page int, content text, similarity real, paper text)
language sql stable security definer set search_path = '' as $$
  with allowed as (
    select c.id, c.embedding, c.fts from public.document_chunks c
    join public.academic_resources r on r.id = c.resource_id
    where r.status = 'approved' and r.subject_id in (select private.papers_for(p_user, p_subject))
  ),
  by_meaning as (
    select id, row_number() over (order by embedding operator(extensions.<=>) p_embedding) as rank
    from allowed where embedding is not null
    order by embedding operator(extensions.<=>) p_embedding limit 24
  ),
  by_words as (
    select id, row_number() over (order by ts_rank_cd(fts, q) desc) as rank
    from allowed, websearch_to_tsquery('simple', p_query) q
    where fts @@ q order by ts_rank_cd(fts, q) desc limit 24
  ),
  merged as (
    select id, sum(1.0 / (60 + rank)) as score
    from (select * from by_meaning union all select * from by_words) ranked group by id
  )
  select c.id, r.id, r.title, r.source_name, r.source_url, r.trust, c.page, c.content,
    (1 - (c.embedding operator(extensions.<=>) p_embedding))::real, x.name || ' (' || x.code || '), ' || v.label
  from merged m
  join public.document_chunks c on c.id = m.id
  join public.academic_resources r on r.id = c.resource_id
  join public.subjects x on x.id = r.subject_id
  join public.syllabus_versions v on v.id = x.syllabus_version_id
  order by m.score desc limit least(p_limit, 12);
$$;
revoke execute on function public.search_knowledge(extensions.vector, text, uuid, int, uuid) from public, anon, authenticated;
grant execute on function public.search_knowledge(extensions.vector, text, uuid, int, uuid) to service_role;

-- What a paper belongs to, for requests to the AI. A subject that a student added belongs to the
-- course of that student, and nobody else can use it.
create function public.paper_details(p_subject uuid, p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'code', s.code, 'semester', s.semester, 'term_kind', coalesce(p.term_kind, 'semester'),
      'course', private.course_name(p.id, e.programme_name), 'university', u.name, 'syllabus', v.label, 'exam_pattern', v.exam_pattern)
    from public.subjects s left join public.syllabus_versions v on v.id = s.syllabus_version_id
    left join public.student_enrolments e on e.user_id = s.owner_id
    left join public.programmes p on p.id = coalesce(v.programme_id, e.programme_id)
    left join public.universities u on u.id = coalesce(p.university_id, e.university_id)
    where s.id = p_subject and (s.owner_id is null or s.owner_id = p_user);
$$;
revoke execute on function public.paper_details(uuid, uuid) from public, anon, authenticated;
grant execute on function public.paper_details(uuid, uuid) to service_role;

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
    'languages', (select languages from public.platform_settings),
    'study', private.study_of(p_user),
    'subject', (select jsonb_build_object('name', x.name, 'code', x.code, 'semester', x.semester,
        'university', un.short_name, 'version', v.label, 'verified', coalesce(private.is_checked(v.verification), false),
        'page', case when p.slug is not null and exists (select 1 from public.subject_question_sets l where l.subject_id = x.id)
          then p.slug || '/' || v.from_year || '/' || x.code end,
        'units', (select coalesce(jsonb_agg(jsonb_build_object('number', u.number, 'title', u.title, 'content', u.content)
                  order by u.number), '[]') from public.units u where u.subject_id = x.id),
        'topics', case when exists (select 1 from public.units u where u.subject_id = x.id) then '[]'
                  else public.question_topics(x.id) end)
      from public.subjects x left join public.syllabus_versions v on v.id = x.syllabus_version_id
      left join public.programmes p on p.id = v.programme_id left join public.universities un on un.id = p.university_id
      where x.id = s.subject_id and (x.owner_id is null or x.owner_id = p_user)),
    'summary', (select jsonb_build_object('text', summary, 'covers', covers_message_id)
      from public.learning_summaries where session_id = s.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'role', m.role, 'content',
        case m.origin when 'library' then '(No model was free. The student saw matching entries from the question bank.)'
          when 'none' then '(No model was free, so this question is still unanswered.)' else m.content end)
        order by m.id), '[]')
      from (select id, role, content, origin from public.messages where session_id = s.id order by id desc limit 8) m),
    'waiting', (select count(*) from public.messages m where m.session_id = s.id and m.id > coalesce(
      (select covers_message_id from public.learning_summaries where session_id = s.id), 0)),
    'has_sources', exists (select 1 from public.academic_resources r
      where r.status = 'approved' and r.subject_id in (select private.papers_for(p_user, s.subject_id))),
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
