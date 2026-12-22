-- Academic structure and the knowledge base.
-- "Branch" is part of a programme, and "semester" is a number on a subject: separate
-- tables for them would add joins without adding information.

create type public.verification as enum ('unverified', 'verified');

create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 200),
  short_name text not null unique check (char_length(short_name) between 2 and 40),
  is_active boolean not null default true
);

create table public.institutions (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 200),
  unique (university_id, name)
);

create table public.programmes (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  degree text not null check (char_length(degree) between 2 and 60),
  branch text not null default '' check (char_length(branch) <= 200),
  code text not null default '' check (char_length(code) <= 30),
  semesters int not null check (semesters between 1 and 12),
  is_active boolean not null default true,
  unique (university_id, degree, branch)
);

create table public.syllabus_versions (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete cascade,
  label text not null check (char_length(label) between 2 and 120),
  -- Admission years this version applies to. A null end means it is still current.
  from_year int not null check (from_year between 2000 and 2100),
  to_year int check (to_year >= from_year),
  source_url text not null check (source_url ~ '^https?://'),
  source_status text not null default '',
  notes text not null default '',
  verification public.verification not null default 'unverified',
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  unique (programme_id, label)
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  syllabus_version_id uuid not null references public.syllabus_versions (id) on delete cascade,
  semester int not null check (semester between 1 and 12),
  code text not null check (char_length(code) between 1 and 40),
  name text not null check (char_length(name) between 2 and 200),
  notes text not null default '',
  is_active boolean not null default true,
  unique (syllabus_version_id, code)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  number int not null check (number between 1 and 50),
  title text not null check (char_length(title) between 2 and 200),
  content text not null default '',
  hours int check (hours between 0 and 200),
  unique (subject_id, number)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references public.units (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 200),
  position int not null default 0,
  unique (unit_id, name)
);
create index topics_unit_idx on public.topics (unit_id, position);

create table public.student_enrolments (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  syllabus_version_id uuid not null references public.syllabus_versions (id) on delete restrict,
  institution_name text not null check (char_length(institution_name) between 2 and 160),
  semester int not null check (semester between 1 and 12),
  admission_year int not null check (admission_year between 2000 and 2100),
  updated_at timestamptz not null default now()
);
create index student_enrolments_version_idx on public.student_enrolments (syllabus_version_id);

create table public.student_subjects (
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  primary key (user_id, subject_id)
);
create index student_subjects_subject_idx on public.student_subjects (subject_id);

-- Knowledge base -------------------------------------------------------------

create type public.resource_status as enum ('processing', 'review', 'approved', 'rejected', 'failed');
create type public.resource_trust as enum ('official', 'teacher', 'open_resource');

create table public.academic_resources (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  unit_id uuid references public.units (id) on delete set null,
  title text not null check (char_length(title) between 3 and 200),
  trust public.resource_trust not null,
  source_name text not null check (char_length(source_name) between 2 and 200),
  source_url text check (source_url ~ '^https?://'),
  licence text not null check (char_length(licence) between 2 and 300),
  permission_confirmed boolean not null check (permission_confirmed),
  content_version int not null default 1 check (content_version > 0),
  storage_path text,
  byte_size bigint not null check (byte_size between 1 and 26214400),
  -- Stops the same file being imported twice for one subject.
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  status public.resource_status not null default 'processing',
  review_note text not null default '' check (char_length(review_note) <= 500),
  uploaded_by uuid references public.profiles (id) on delete set null,
  reviewed_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (subject_id, sha256)
);
create index academic_resources_status_idx on public.academic_resources (status, created_at desc);

create table public.document_pages (
  resource_id uuid not null references public.academic_resources (id) on delete cascade,
  page int not null check (page between 1 and 2000),
  content text not null check (char_length(content) <= 40000),
  used_ocr boolean not null default false,
  primary key (resource_id, page)
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.academic_resources (id) on delete cascade,
  position int not null,
  page int not null,
  content text not null check (char_length(content) between 1 and 8000),
  embedding extensions.vector(1536),
  -- "simple" keeps words as written, so one index serves English, Bengali and Hindi.
  fts tsvector generated always as (to_tsvector('simple', content)) stored,
  unique (resource_id, position)
);
create index document_chunks_fts_idx on public.document_chunks using gin (fts);
create index document_chunks_embedding_idx on public.document_chunks
  using hnsw (embedding extensions.vector_cosine_ops);
create index document_chunks_todo_idx on public.document_chunks (resource_id, position) where embedding is null;

create table public.ingestion_jobs (
  resource_id uuid primary key references public.academic_resources (id) on delete cascade,
  step text not null default 'chunk' check (step in ('chunk', 'embed', 'done')),
  done_count int not null default 0,
  total_count int not null default 0,
  attempts int not null default 0,
  last_error text,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- Row Level Security ---------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['universities', 'institutions', 'programmes', 'syllabus_versions',
                           'subjects', 'units', 'topics'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "Signed-in users read" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "Admins add" on public.%I for insert to authenticated with check ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins edit" on public.%I for update to authenticated using ((select private.has_role(''admin'')))', t);
    execute format('create policy "Admins delete" on public.%I for delete to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;

  foreach t in array array['academic_resources', 'document_pages', 'document_chunks', 'ingestion_jobs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Admins read" on public.%I for select to authenticated using ((select private.has_role(''admin'')))', t);
  end loop;
end $$;

-- Verification is a review action with its own function, not an ordinary edit.
revoke insert, update on public.syllabus_versions from authenticated;
grant insert (programme_id, label, from_year, to_year, source_url, source_status, notes),
      update (label, from_year, to_year, source_url, source_status, notes)
  on public.syllabus_versions to authenticated;

grant select, delete on public.academic_resources to authenticated;
grant select on public.document_pages, public.ingestion_jobs to authenticated;
grant select (id, resource_id, position, page, content), update (content) on public.document_chunks to authenticated;
create policy "Admins delete" on public.academic_resources for delete to authenticated
  using ((select private.has_role('admin')));
create policy "Admins correct text" on public.document_chunks for update to authenticated
  using ((select private.has_role('admin')));
create policy "Signed-in users read approved sources" on public.academic_resources for select to authenticated
  using (status = 'approved');

alter table public.student_enrolments enable row level security;
alter table public.student_subjects enable row level security;
grant select on public.student_enrolments, public.student_subjects to authenticated;
create policy "Read own enrolment" on public.student_enrolments for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Read own subjects" on public.student_subjects for select to authenticated
  using (user_id = (select auth.uid()));

-- Changing the text of a chunk makes its embedding wrong, so clear it and re-queue the job.
create function private.chunk_edited() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.content is distinct from old.content then
    new.embedding = null;
    update public.ingestion_jobs set step = 'embed', updated_at = now() where resource_id = new.resource_id;
    update public.academic_resources set status = 'processing', approved_at = null where id = new.resource_id;
    perform private.log_activity('document.edit_text', 'resource', new.resource_id::text,
      jsonb_build_object('chunk', new.position));
  end if;
  return new;
end;
$$;
create trigger document_chunks_edited before update of content on public.document_chunks
  for each row execute function private.chunk_edited();

-- Admin edits to academic structure are recorded.
create function private.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if (select auth.uid()) is not null then
    perform private.log_activity(tg_table_name || '.' || lower(tg_op), tg_table_name, row_data ->> 'id',
      jsonb_strip_nulls(jsonb_build_object('name', coalesce(row_data ->> 'name', row_data ->> 'title', row_data ->> 'label'))));
  end if;
  return null;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['universities', 'institutions', 'programmes', 'syllabus_versions',
                           'subjects', 'units', 'topics'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit_change()', t);
  end loop;
end $$;
create trigger audit after delete on public.academic_resources
  for each row execute function private.audit_change();

-- "Verified" describes the text that was checked. Any later change removes the mark, so
-- edited text is never shown as verified until someone checks it again.
create function private.syllabus_changed() returns trigger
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
    where id = version and verification = 'verified';
  return null;
end;
$$;
create trigger unverify after insert or update or delete on public.subjects
  for each row execute function private.syllabus_changed();
create trigger unverify after insert or update or delete on public.units
  for each row execute function private.syllabus_changed();
create trigger unverify after insert or update or delete on public.topics
  for each row execute function private.syllabus_changed();

create function private.version_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.label, new.from_year, new.to_year, new.source_url) is distinct from (old.label, old.from_year, old.to_year, old.source_url) then
    new.verification = 'unverified';
    new.verified_by = null;
    new.verified_at = null;
  end if;
  return new;
end;
$$;
create trigger unverify before update on public.syllabus_versions
  for each row execute function private.version_changed();

-- Actions --------------------------------------------------------------------

-- Used by onboarding and by profile settings. The syllabus version is chosen from the
-- admission year here, so a student never has to know which version applies.
-- p_confirmed: the person ticked "I am 18 or over and accept the terms". Needed only once.
create function public.save_academic_profile(
  p_full_name text, p_programme uuid, p_institution text, p_admission_year int,
  p_semester int, p_subjects uuid[], p_language public.app_language, p_level text,
  p_confirmed boolean, p_memory boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  version uuid;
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
  if p_semester > (select semesters from public.programmes where id = p_programme) then
    raise exception 'That semester is not part of this programme.' using errcode = '22023';
  end if;

  select v.id into version from public.syllabus_versions v
    join public.programmes p on p.id = v.programme_id and p.is_active
    where v.programme_id = p_programme and p_admission_year >= v.from_year
      and (v.to_year is null or p_admission_year <= v.to_year)
    order by v.from_year desc limit 1;
  if version is null then
    raise exception 'We do not have a syllabus for that programme and admission year yet.' using errcode = 'P0002';
  end if;

  update public.profiles
    set full_name = trim(p_full_name),
        adult_confirmed_at = coalesce(adult_confirmed_at, now()),
        terms_accepted_at = coalesce(terms_accepted_at, now()),
        onboarded_at = coalesce(onboarded_at, now())
    where id = me;
  insert into public.student_enrolments (user_id, syllabus_version_id, institution_name, semester, admission_year)
  values (me, version, trim(p_institution), p_semester, p_admission_year)
  on conflict (user_id) do update set syllabus_version_id = excluded.syllabus_version_id,
    institution_name = excluded.institution_name, semester = excluded.semester,
    admission_year = excluded.admission_year, updated_at = now();
  delete from public.student_subjects where user_id = me;
  insert into public.student_subjects (user_id, subject_id)
    select me, s.id from public.subjects s
    where s.id = any (p_subjects) and s.syllabus_version_id = version and s.is_active;
  update public.learning_preferences
    set language = p_language, level = p_level,
        memory_consented_at = case when p_memory then coalesce(memory_consented_at, now()) end
    where user_id = me;
end;
$$;

create function public.verify_syllabus(p_version uuid, p_verified boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.syllabus_versions
    set verification = case when p_verified then 'verified' else 'unverified' end::public.verification,
        verified_by = case when p_verified then (select auth.uid()) end,
        verified_at = case when p_verified then now() end
    where id = p_version;
  perform private.log_activity(
    case when p_verified then 'syllabus.verify' else 'syllabus.unverify' end, 'syllabus_versions', p_version::text);
end;
$$;

-- Creates a document with its extracted pages and queues it for processing.
create function public.create_resource(p_resource jsonb, p_pages jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  perform private.require_role('admin');
  if jsonb_array_length(p_pages) = 0 then
    raise exception 'No readable text was found in this document.' using errcode = '22023';
  end if;
  insert into public.academic_resources (subject_id, unit_id, title, trust, source_name, source_url, licence,
    permission_confirmed, storage_path, byte_size, sha256, uploaded_by, content_version)
  select r.subject_id, r.unit_id, trim(r.title), r.trust, trim(r.source_name), nullif(trim(r.source_url), ''),
    trim(r.licence), r.permission_confirmed, r.storage_path, r.byte_size, r.sha256, (select auth.uid()),
    1 + (select count(*) from public.academic_resources a
         where a.subject_id = r.subject_id and lower(a.title) = lower(trim(r.title)))::int
  from jsonb_to_record(p_resource) as r(subject_id uuid, unit_id uuid, title text, trust public.resource_trust,
    source_name text, source_url text, licence text, permission_confirmed boolean, storage_path text,
    byte_size bigint, sha256 text)
  returning id into new_id;
  insert into public.document_pages (resource_id, page, content, used_ocr)
    select new_id, p.page, p.content, coalesce(p.used_ocr, false)
    from jsonb_to_recordset(p_pages) as p(page int, content text, used_ocr boolean)
    where char_length(trim(p.content)) > 0;
  insert into public.ingestion_jobs (resource_id) values (new_id);
  perform private.log_activity('document.upload', 'resource', new_id::text,
    jsonb_build_object('name', p_resource ->> 'title'));
  return new_id;
end;
$$;

create function public.review_resource(p_resource uuid, p_approve boolean, p_note text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  if p_approve and exists (
    select 1 from public.document_chunks where resource_id = p_resource and embedding is null
  ) then
    raise exception 'This document is still being processed.' using errcode = '22023';
  end if;
  update public.academic_resources
    set status = case when p_approve then 'approved' else 'rejected' end::public.resource_status,
        review_note = trim(p_note), reviewed_by = (select auth.uid()),
        approved_at = case when p_approve then now() end
    where id = p_resource and status in ('review', 'approved', 'rejected');
  if not found then
    raise exception 'This document is not ready for review.' using errcode = '22023';
  end if;
  perform private.log_activity(
    case when p_approve then 'document.approve' else 'document.reject' end, 'resource', p_resource::text);
end;
$$;

-- Hybrid search: combines meaning (vectors) and exact words, then merges the two rankings
-- with reciprocal rank fusion. Only approved documents can ever be returned.
create function public.search_knowledge(
  p_embedding extensions.vector(1536), p_query text, p_subject uuid, p_limit int default 6)
returns table (chunk_id uuid, resource_id uuid, title text, source_name text, source_url text,
               trust public.resource_trust, page int, content text, similarity real)
language sql stable set search_path = '' as $$
  with allowed as (
    select c.id, c.embedding, c.fts from public.document_chunks c
    join public.academic_resources r on r.id = c.resource_id
    where r.status = 'approved' and (p_subject is null or r.subject_id = p_subject)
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
    (1 - (c.embedding operator(extensions.<=>) p_embedding))::real
  from merged m
  join public.document_chunks c on c.id = m.id
  join public.academic_resources r on r.id = c.resource_id
  order by m.score desc limit least(p_limit, 12);
$$;

grant execute on function
  public.save_academic_profile(text, uuid, text, int, int, uuid[], public.app_language, text, boolean, boolean),
  public.verify_syllabus(uuid, boolean),
  public.create_resource(jsonb, jsonb),
  public.review_resource(uuid, boolean, text) to authenticated;
grant execute on function public.search_knowledge(extensions.vector, text, uuid, int) to service_role;
