-- Previous question papers, and work that goes on in the background.
--
-- A student uploads the pages of a paper. The AI copies the text of scanned pages and marks where
-- every question begins and ends, so the wording always comes from the paper itself. Everything
-- stays private until the student asks to share the paper and a reviewer approves it. The analysis
-- of several papers is counted from these questions and never written by an AI.

-- Reading papers is limited by the number of papers that a person can add, not by the daily requests.
alter table public.ai_requests alter column is_counted
  set expression as (purpose not in ('search', 'summary', 'ingest', 'paper', 'news', 'voice'));

-- Work in the background ---------------------------------------------------------
-- Reading a paper takes longer than one request may last, and has to wait when the AI is busy. The
-- list of work is kept here, so nothing is lost when a page is closed or a server stops.

create table public.background_jobs (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('read_page', 'sort_paper', 'clean_up')),
  -- What the work is about. There is never more than one open job for it.
  key text not null check (char_length(key) <= 200),
  user_id uuid references public.profiles (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'running', 'done', 'failed')),
  attempts int not null default 0,
  run_after timestamptz not null default now(),
  -- Changes each time the job is taken, so that a program that lost it cannot finish it.
  claim uuid,
  started_at timestamptz,
  finished_at timestamptz,
  error text check (char_length(error) <= 200),
  -- What has been done so far. Holds numbers of lines, labels and topics, never whole questions.
  progress jsonb,
  created_at timestamptz not null default now()
);
create unique index background_jobs_open_idx on public.background_jobs (kind, key) where status in ('waiting', 'running');
create index background_jobs_next_idx on public.background_jobs (run_after, id) where status in ('waiting', 'running');
create index background_jobs_user_idx on public.background_jobs (user_id);
create index background_jobs_created_idx on public.background_jobs (created_at desc);

-- One line each time the timer has started the work. It shows whether the timer really runs.
create table public.job_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  done int not null default 0,
  failed int not null default 0
);
create index job_runs_started_idx on public.job_runs (started_at desc);

create function private.add_job(p_kind text, p_key text, p_user uuid, p_wait int default 0) returns void
language sql security definer set search_path = '' as $$
  insert into public.background_jobs (kind, key, user_id, run_after)
  values (p_kind, p_key, p_user, now() + make_interval(secs => p_wait))
  on conflict (kind, key) where status in ('waiting', 'running') do nothing;
$$;

-- Papers -------------------------------------------------------------------------

-- Two papers are about the same subject when their codes agree, however they are written. Without
-- a code the name decides.
create function private.subject_key(p_code text, p_name text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), ''),
    lower(trim(regexp_replace(p_name, '\s+', ' ', 'g'))));
$$;

create table public.past_papers (
  id uuid primary key default gen_random_uuid(),
  -- The student who added it. A shared paper belongs to nobody, so it stays when the account goes.
  user_id uuid references public.profiles (id) on delete cascade,
  university_id uuid not null references public.universities (id) on delete cascade,
  institution_id uuid references public.institutions (id) on delete set null,
  programme_id uuid references public.programmes (id) on delete set null,
  course text not null check (char_length(course) between 2 and 200),
  term int not null check (term between 1 and 12),
  subject_id uuid references public.subjects (id) on delete set null,
  subject_name text not null check (char_length(subject_name) between 2 and 200),
  subject_code text not null default '' check (char_length(subject_code) <= 40),
  subject_key text not null generated always as (private.subject_key(subject_code, subject_name)) stored,
  -- The year in which the examination was held.
  exam_year int not null check (exam_year between 1980 and 2100),
  exam_session text not null default '' check (char_length(exam_session) <= 60),
  full_marks int check (full_marks between 1 and 1000),
  minutes int check (minutes between 5 and 600),
  source_url text check (source_url ~ '^https?://' and char_length(source_url) <= 500),
  status text not null default 'uploading' check (status in ('uploading', 'reading', 'sorting', 'ready', 'failed')),
  problem text check (char_length(problem) <= 300),
  -- True once the AI has divided the paper into questions and given them topics.
  is_sorted boolean not null default false,
  -- Lines of the paper that belong to no question, so that nothing disappears without a word.
  unused text not null default '' check (char_length(unused) <= 8000),
  -- When a person last changed the questions. The AI does not overwrite them after that.
  edited_at timestamptz,
  sharing text not null default 'private' check (sharing in ('private', 'requested', 'approved', 'rejected')),
  verification public.verification not null default 'unverified',
  review_note text not null default '' check (char_length(review_note) <= 1000),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (sharing <> 'approved' or user_id is null)
);
create index past_papers_user_idx on public.past_papers (user_id, created_at desc);
create index past_papers_group_idx on public.past_papers (university_id, subject_key);
create index past_papers_review_idx on public.past_papers (sharing, created_at desc) where sharing <> 'private';
create index past_papers_institution_idx on public.past_papers (institution_id);
create index past_papers_programme_idx on public.past_papers (programme_id);
create index past_papers_subject_idx on public.past_papers (subject_id);
create index past_papers_reviewer_idx on public.past_papers (reviewed_by);

create table public.past_paper_pages (
  paper_id uuid not null references public.past_papers (id) on delete cascade,
  page int not null check (page between 1 and 16),
  -- The picture is the file <paper>/<page>.jpg in the private bucket "papers".
  has_picture boolean not null,
  content text not null default '' check (char_length(content) <= 20000),
  unclear text[] not null default '{}',
  -- file: the text was stored in the PDF, ai: read from the picture, person: typed or corrected
  origin text not null check (origin in ('file', 'ai', 'person')),
  status text not null default 'waiting' check (status in ('waiting', 'read', 'failed')),
  primary key (paper_id, page)
);

create table public.past_questions (
  id uuid primary key default gen_random_uuid(),
  paper_id uuid not null references public.past_papers (id) on delete cascade,
  position int not null,
  page int,
  section text not null default '' check (char_length(section) <= 60),
  number text not null default '' check (char_length(number) <= 30),
  -- The rule of the section as it is printed, such as "Answer any three questions".
  choice text not null default '' check (char_length(choice) <= 500),
  -- Text that several questions share, such as a table or a program.
  context text not null default '' check (char_length(context) <= 4000),
  prompt text not null check (char_length(prompt) between 2 and 6000),
  marks numeric(5, 1) check (marks > 0 and marks <= 200),
  kind text not null default 'theory' check (kind in ('objective', 'definition', 'theory', 'numerical', 'derivation', 'program', 'diagram')),
  topic text not null default '' check (char_length(topic) <= 120),
  topic_id uuid references public.topics (id) on delete set null,
  unit_id uuid references public.units (id) on delete set null,
  difficulty int not null default 2 check (difficulty between 1 and 3),
  is_unsure boolean not null default false,
  unique (paper_id, position) deferrable initially deferred
);
create index past_questions_topic_idx on public.past_questions (topic_id);
create index past_questions_unit_idx on public.past_questions (unit_id);

-- What a student has saved for later or finished revising.
create table public.question_marks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  question_id uuid not null references public.past_questions (id) on delete cascade,
  is_saved boolean not null default false,
  is_done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
create index question_marks_question_idx on public.question_marks (question_id);
create trigger limit_rows before insert on public.question_marks
  for each row execute function private.limit_rows('1000');
create trigger limit_rows before insert on public.past_questions
  for each row execute function private.limit_rows('300');

-- Who may see and change what ------------------------------------------------------

create function private.can_edit_paper(p_paper uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.past_papers p where p.id = p_paper and case
    when p.sharing in ('private', 'rejected') then p.user_id = (select auth.uid())
    else private.is_reviewer() end);
$$;
create function private.can_read_pages(p_paper uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.past_papers p where p.id = p_paper
    and (p.user_id = (select auth.uid()) or (p.sharing <> 'private' and private.is_reviewer())));
$$;
grant execute on function private.can_edit_paper(uuid), private.can_read_pages(uuid) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['background_jobs', 'job_runs', 'past_papers', 'past_paper_pages', 'past_questions', 'question_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "Active accounts only" on public.%I as restrictive for all to authenticated
      using ((select private.is_active()))', t);
  end loop;
end $$;
call private.guard_part('papers', array['past_papers', 'past_paper_pages', 'past_questions', 'question_marks'],
  array['past_papers', 'question_marks']);

grant select on public.background_jobs, public.job_runs to authenticated;
create policy "Admins read" on public.background_jobs for select to authenticated using ((select private.has_role('admin')));
create policy "Admins read" on public.job_runs for select to authenticated using ((select private.has_role('admin')));

-- Details, status and sharing change only through the functions below.
grant select, delete on public.past_papers to authenticated;
create policy "Read own papers" on public.past_papers for select to authenticated using (user_id = (select auth.uid()));
create policy "Read shared papers" on public.past_papers for select to authenticated using (sharing = 'approved');
create policy "Reviewers read papers to review" on public.past_papers for select to authenticated
  using (sharing <> 'private' and (select private.is_reviewer()));
create policy "Delete own papers" on public.past_papers for delete to authenticated using (user_id = (select auth.uid()));
create policy "Admins delete shared papers" on public.past_papers for delete to authenticated
  using (sharing = 'approved' and (select private.has_role('admin')));

-- Other students see the questions of a shared paper, but not its pages, which can show handwriting.
grant select on public.past_paper_pages to authenticated;
create policy "Read pages" on public.past_paper_pages for select to authenticated using (private.can_read_pages(paper_id));

grant select, delete,
  insert (paper_id, position, page, section, number, choice, context, prompt, marks, kind, topic, difficulty),
  update (position, section, number, choice, context, prompt, marks, kind, topic, difficulty, is_unsure)
  on public.past_questions to authenticated;
-- The rules of past_papers decide which papers a person sees here.
create policy "Read questions" on public.past_questions for select to authenticated
  using (exists (select 1 from public.past_papers p where p.id = paper_id));
create policy "Add questions" on public.past_questions for insert to authenticated with check (private.can_edit_paper(paper_id));
create policy "Correct questions" on public.past_questions for update to authenticated
  using (private.can_edit_paper(paper_id)) with check (private.can_edit_paper(paper_id));
create policy "Delete questions" on public.past_questions for delete to authenticated using (private.can_edit_paper(paper_id));

grant select, insert (question_id, is_saved, is_done), update (is_saved, is_done), delete on public.question_marks to authenticated;
create policy "Own marks" on public.question_marks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and exists (select 1 from public.past_questions q where q.id = question_id));

create function private.check_past_question() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.past_papers;
begin
  if tg_op = 'DELETE' then
    update public.past_papers set edited_at = now() where id = old.paper_id and (select auth.uid()) is not null;
    return null;
  end if;
  if (select auth.uid()) is not null then
    select * into p from public.past_papers where id = new.paper_id;
    new.topic := trim(regexp_replace(new.topic, '\s+', ' ', 'g'));
    -- A person writes only the name of the topic. When the syllabus has it, the two are linked.
    if tg_op = 'INSERT' or new.topic <> old.topic then
      new.topic_id := null;
      new.unit_id := null;
      select coalesce(t.name, w.name), t.id, t.unit_id into new.topic, new.topic_id, new.unit_id
        from (select new.topic as name) w left join (public.topics t join public.units u on u.id = t.unit_id and u.subject_id = p.subject_id)
          on lower(t.name) = lower(w.name) order by t.position limit 1;
    end if;
    if tg_op = 'INSERT' and (select count(*) from public.past_questions where paper_id = new.paper_id) >= 150 then
      raise exception 'A paper can have up to 150 questions.' using errcode = '22023';
    end if;
    update public.past_papers set edited_at = now() where id = new.paper_id;
  end if;
  return new;
end;
$$;
create trigger check_past_question before insert or update on public.past_questions
  for each row execute function private.check_past_question();
create trigger note_deleted_question after delete on public.past_questions
  for each row execute function private.check_past_question();

-- Pages as pictures ------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('papers', 'papers', false, 4194304, array['image/jpeg']);

-- new: may be added now, own: the person's own page, review: waiting for or after a review
create function private.page_access(p_name text) returns text
language sql stable security definer set search_path = '' as $$
  select case
      when p.user_id = (select auth.uid()) then case when p.status = 'uploading' and g.has_picture then 'new' else 'own' end
      when p.sharing <> 'private' and private.is_reviewer() then 'review' end
  from public.past_papers p join public.past_paper_pages g on g.paper_id = p.id
  where p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[1-9][0-9]?\.jpg$'
    and p.id::text || '/' || g.page || '.jpg' = p_name;
$$;
grant execute on function private.page_access(text) to authenticated;
create policy "Read pages of papers" on storage.objects for select to authenticated
  using (bucket_id = 'papers' and (select private.may_use('papers')) and private.page_access(name) is not null);
create policy "Add pages to a new paper" on storage.objects for insert to authenticated
  with check (bucket_id = 'papers' and (select private.may_use('papers')) and private.page_access(name) = 'new');
create policy "Delete pages of own papers" on storage.objects for delete to authenticated
  using (bucket_id = 'papers' and (select private.may_use('papers')) and (private.page_access(name) in ('new', 'own')
    or (private.page_access(name) = 'review' and (select private.has_role('admin')))));

-- Adding a paper ---------------------------------------------------------------------

-- Checks that university, college, course and subject belong together, and takes the official names.
create function private.clean_paper(p jsonb) returns public.past_papers
language plpgsql stable security definer set search_path = '' as $$
declare
  r public.past_papers;
  s record;
begin
  select x.* into r from jsonb_populate_record(null::public.past_papers, jsonb_build_object(
    'university_id', nullif(p ->> 'university_id', ''), 'institution_id', nullif(p ->> 'institution_id', ''),
    'programme_id', nullif(p ->> 'programme_id', ''), 'subject_id', nullif(p ->> 'subject_id', ''),
    'course', p ->> 'course', 'term', p -> 'term', 'subject_name', p ->> 'subject_name',
    'subject_code', upper(trim(coalesce(p ->> 'subject_code', ''))), 'exam_year', p -> 'exam_year',
    'exam_session', trim(coalesce(p ->> 'exam_session', '')), 'full_marks', p -> 'full_marks', 'minutes', p -> 'minutes',
    'source_url', nullif(trim(p ->> 'source_url'), ''))) x;
  if not exists (select 1 from public.universities where id = r.university_id and is_active) then
    raise exception 'Choose the university.' using errcode = '22023';
  end if;
  if r.institution_id is not null and not exists (
      select 1 from public.institutions where id = r.institution_id and university_id = r.university_id) then
    raise exception 'That college does not belong to this university.' using errcode = '22023';
  end if;
  if r.programme_id is not null then
    if not exists (select 1 from public.programmes where id = r.programme_id and university_id = r.university_id) then
      raise exception 'That course does not belong to this university.' using errcode = '22023';
    end if;
    r.course := private.course_name(r.programme_id, '');
  end if;
  r.course := trim(regexp_replace(coalesce(r.course, ''), '\s+', ' ', 'g'));
  if r.subject_id is not null then
    select x.name, x.code, x.owner_id, v.programme_id into s
      from public.subjects x left join public.syllabus_versions v on v.id = x.syllabus_version_id
      where x.id = r.subject_id and (x.owner_id is null or x.owner_id = (select auth.uid()));
    if not found or (s.owner_id is null and s.programme_id is distinct from r.programme_id) then
      raise exception 'Choose a subject of this course.' using errcode = '22023';
    end if;
    r.subject_name := s.name;
    r.subject_code := s.code;
  end if;
  r.subject_name := trim(regexp_replace(coalesce(r.subject_name, ''), '\s+', ' ', 'g'));
  if char_length(r.course) < 2 or char_length(r.subject_name) < 2 then
    raise exception 'Write the names of the course and the subject.' using errcode = '22023';
  end if;
  if r.exam_year is null or r.exam_year not between 1980 and extract(year from now())::int + 1 then
    raise exception 'Write the year of the examination.' using errcode = '22023';
  end if;
  return r;
end;
$$;

-- Creates an empty paper. The browser then adds the pictures and calls start_paper. A page is
-- {"content": "...", "has_picture": true}, with an empty content when the picture has to be read.
create function public.create_paper(p_details jsonb, p_pages jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  is_staff boolean := private.has_role('teacher') or private.is_reviewer();
  s public.platform_settings;
  r public.past_papers;
  new_id uuid;
begin
  select * into s from public.platform_settings;
  if not private.is_active() or not exists (select 1 from public.profiles where id = me and onboarded_at is not null) then
    raise exception 'Set up your profile first.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_pages) is distinct from 'array' or jsonb_array_length(p_pages) not between 1 and 16 then
    raise exception 'A paper can have 1 to 16 pages.' using errcode = '22023';
  end if;
  r := private.clean_paper(p_details);
  if (select count(*) from public.past_papers where user_id = me) >= (case when is_staff then 1000 else s.papers_kept end) then
    raise exception 'You have reached the number of papers that you can keep. Delete one that you no longer need.' using errcode = '22023';
  end if;
  perform private.require_limit('papers', case when is_staff then 100 else s.papers_per_day end, interval '1 day');
  -- Every page that has to be read costs one request to the AI, which everyone shares.
  perform private.require_limit('paper_pages', case when is_staff then 400 else s.paper_pages_per_day end, interval '1 day')
    from jsonb_array_elements(p_pages) g where trim(coalesce(g ->> 'content', '')) = '';

  insert into public.past_papers (user_id, university_id, institution_id, programme_id, course, term, subject_id,
      subject_name, subject_code, exam_year, exam_session, full_marks, minutes, source_url)
    values (me, r.university_id, r.institution_id, r.programme_id, r.course, r.term, r.subject_id,
      r.subject_name, r.subject_code, r.exam_year, r.exam_session, r.full_marks, r.minutes, r.source_url)
    returning id into new_id;
  insert into public.past_paper_pages (paper_id, page, has_picture, content, origin, status)
    select new_id, g.page, coalesce((g.value ->> 'has_picture')::boolean, false), trim(coalesce(g.value ->> 'content', '')),
      case when trim(coalesce(g.value ->> 'content', '')) = '' then 'ai' when g.value ->> 'has_picture' = 'true' then 'file' else 'person' end,
      case when trim(coalesce(g.value ->> 'content', '')) = '' then 'waiting' else 'read' end
    from jsonb_array_elements(p_pages) with ordinality g (value, page);
  if exists (select 1 from public.past_paper_pages where paper_id = new_id and content = '' and not has_picture) then
    raise exception 'A page has neither a picture nor text.' using errcode = '22023';
  end if;
  return new_id;
end;
$$;

-- When nothing is left to read, the questions can be found.
create function private.pages_done(p_paper uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.past_papers;
begin
  select * into p from public.past_papers where id = p_paper for update;
  if p.status <> 'reading' or exists (select 1 from public.past_paper_pages where paper_id = p_paper and status = 'waiting') then
    return;
  end if;
  if exists (select 1 from public.past_paper_pages where paper_id = p_paper and content <> '') then
    update public.past_papers set status = 'sorting', problem = null where id = p_paper;
    perform private.add_job('sort_paper', p_paper::text, p.user_id);
  else
    update public.past_papers set status = 'failed',
      problem = 'No page could be read. Add sharper pictures, or open a page and type its text.' where id = p_paper;
  end if;
end;
$$;

create function public.start_paper(p_paper uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  perform 1 from public.past_papers where id = p_paper and user_id = me and status = 'uploading' for update;
  if not found or not private.may_use('papers') then
    raise exception 'This paper was not found.' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.past_paper_pages g where g.paper_id = p_paper and g.has_picture and not exists (
      select 1 from storage.objects o where o.bucket_id = 'papers' and o.name = p_paper::text || '/' || g.page || '.jpg')) then
    raise exception 'Some pages did not arrive. Please upload the paper again.' using errcode = '22023';
  end if;
  update public.past_papers set status = 'reading' where id = p_paper;
  perform private.add_job('read_page', p_paper::text || '/' || page, me)
    from public.past_paper_pages where paper_id = p_paper and status = 'waiting' order by page;
  perform private.pages_done(p_paper);
end;
$$;

create function public.save_paper_details(p_paper uuid, p_details jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.past_papers;
begin
  if not private.may_use('papers') or not private.can_edit_paper(p_paper) then
    raise exception 'You cannot change this paper.' using errcode = '42501';
  end if;
  r := private.clean_paper(p_details);
  update public.past_papers set university_id = r.university_id, institution_id = r.institution_id, programme_id = r.programme_id,
    course = r.course, term = r.term, subject_id = r.subject_id, subject_name = r.subject_name, subject_code = r.subject_code,
    exam_year = r.exam_year, exam_session = r.exam_session, full_marks = r.full_marks, minutes = r.minutes, source_url = r.source_url
    where id = p_paper;
  -- Topics belong to a subject. The names stay, the links to another syllabus do not.
  update public.past_questions q set topic_id = null, unit_id = null where q.paper_id = p_paper and q.topic_id is not null
    and not exists (select 1 from public.topics t join public.units u on u.id = t.unit_id where t.id = q.topic_id and u.subject_id = r.subject_id);
end;
$$;

-- The person's own reading of a page. It also helps when the AI could not read it.
create function public.save_page_text(p_paper uuid, p_page int, p_content text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_use('papers') or not private.can_edit_paper(p_paper) then
    raise exception 'You cannot change this paper.' using errcode = '42501';
  end if;
  update public.past_paper_pages set content = trim(p_content), origin = 'person', status = 'read', unclear = '{}'
    where paper_id = p_paper and page = p_page;
  if not found then
    raise exception 'This page was not found.' using errcode = 'P0002';
  end if;
  update public.background_jobs set status = 'done', finished_at = now()
    where kind = 'read_page' and key = p_paper::text || '/' || p_page and status = 'waiting';
  perform private.pages_done(p_paper);
end;
$$;

-- Lets the AI read one page again, add missing topics, or find all questions of the paper again.
create function public.read_paper_again(p_paper uuid, p_page int default null, p_topics boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.past_papers;
begin
  select * into p from public.past_papers where id = p_paper for update;
  if p.id is null or p.status = 'uploading' or not private.may_use('papers') or not private.can_edit_paper(p_paper) then
    raise exception 'You cannot change this paper.' using errcode = '42501';
  end if;
  perform private.require_limit('read_again', 40, interval '1 day');
  if p_page is not null then
    update public.past_paper_pages set status = 'waiting' where paper_id = p_paper and page = p_page and has_picture;
    if not found then
      raise exception 'There is no picture of this page.' using errcode = '22023';
    end if;
    perform private.add_job('read_page', p_paper::text || '/' || p_page, coalesce(p.user_id, (select auth.uid())));
  else
    -- With a date of editing the wording stays, and only questions without a topic get one.
    update public.past_papers set status = case when p_topics then status else 'sorting' end, problem = null, is_sorted = false,
      edited_at = case when p_topics then now() end where id = p_paper;
    perform private.add_job('sort_paper', p_paper::text, coalesce(p.user_id, (select auth.uid())));
  end if;
end;
$$;

-- For the server -----------------------------------------------------------------------

create function public.save_paper_page(p_paper uuid, p_page int, p_content text, p_unclear text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.past_paper_pages set content = left(p_content, 20000), unclear = p_unclear, origin = 'ai',
      status = case when p_content = '' then 'failed' else 'read' end
    where paper_id = p_paper and page = p_page and status = 'waiting';
  perform private.pages_done(p_paper);
end;
$$;

create function public.paper_to_sort(p_paper uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'university', u.name, 'course', p.course, 'subject', p.subject_name, 'code', p.subject_code, 'edited', p.edited_at is not null,
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('page', g.page, 'content', g.content) order by g.page), '[]')
      from public.past_paper_pages g where g.paper_id = p.id and g.content <> ''),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'number', x.number, 'title', x.title) order by x.number), '[]')
      from public.units x where x.subject_id = p.subject_id),
    'topics', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'unit_id', t.unit_id) order by x.number, t.position), '[]')
      from public.topics t join public.units x on x.id = t.unit_id where x.subject_id = p.subject_id),
    'usual', case when p.subject_id is null then '[]' else public.question_topics(p.subject_id) end,
    -- Names that were used for this subject before, so that the same topic always has the same name.
    'used', (select coalesce(jsonb_agg(n.topic), '[]') from (
      select q.topic, count(*) as n from public.past_questions q join public.past_papers o on o.id = q.paper_id
      where o.university_id = p.university_id and o.subject_key = p.subject_key and o.id <> p.id and q.topic <> ''
        and (o.sharing = 'approved' or o.user_id = p.user_id)
      group by q.topic order by n desc, q.topic limit 60) n),
    'questions', (select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'text', left(q.context || ' ' || q.prompt, 600)) order by q.position), '[]')
      from public.past_questions q where q.paper_id = p.id and q.topic = ''))
  from public.past_papers p join public.universities u on u.id = p.university_id where p.id = p_paper;
$$;

-- Replaces the questions of a paper. One that was there before keeps its number in the database,
-- and with it what the student saved or finished.
create function public.save_paper_questions(p_paper uuid, p_questions jsonb, p_unused text, p_full_marks int, p_minutes int, p_by_ai boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  p public.past_papers;
  q record;
  old_id uuid;
  kept uuid[] := '{}';
begin
  select * into p from public.past_papers where id = p_paper for update;
  if p.id is null or p.edited_at is not null then return; end if;
  for q in select g.position, x.* from jsonb_array_elements(p_questions) with ordinality g (value, position)
      cross join lateral jsonb_to_record(g.value) as x (page int, section text, number text, choice text, context text, prompt text,
        marks numeric, kind text, topic text, topic_id uuid, unit_id uuid, difficulty int, is_unsure boolean) order by g.position loop
    select o.id into old_id from public.past_questions o where o.paper_id = p_paper and o.id <> all (kept)
      and ((o.section = q.section and o.number = q.number and q.number <> '') or o.prompt = q.prompt)
      order by o.prompt = q.prompt desc, o.position limit 1;
    if old_id is null then
      insert into public.past_questions (paper_id, position, prompt) values (p_paper, q.position, q.prompt) returning id into old_id;
    end if;
    kept := kept || old_id;
    update public.past_questions set position = q.position, page = q.page, section = q.section, number = q.number, choice = q.choice,
      context = q.context, prompt = q.prompt, marks = q.marks, kind = q.kind, topic = q.topic, topic_id = q.topic_id,
      unit_id = q.unit_id, difficulty = q.difficulty, is_unsure = q.is_unsure where id = old_id;
  end loop;
  delete from public.past_questions where paper_id = p_paper and id <> all (kept);
  update public.past_papers set status = case when cardinality(kept) = 0 then 'failed' else 'ready' end, is_sorted = p_by_ai, unused = p_unused,
    full_marks = coalesce(full_marks, p_full_marks), minutes = coalesce(minutes, p_minutes),
    problem = case when cardinality(kept) = 0 then 'No questions were found. Check the text of the pages, or add the questions yourself.' end
    where id = p_paper;
end;
$$;

-- Topics for questions that a person has written or corrected. The wording stays as it is.
create function public.save_question_topics(p_paper uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.past_questions q set kind = x.kind, topic = x.topic, topic_id = x.topic_id, unit_id = x.unit_id, difficulty = x.difficulty
    from jsonb_to_recordset(p_items) as x (id uuid, kind text, topic text, topic_id uuid, unit_id uuid, difficulty int)
    where q.id = x.id and q.paper_id = p_paper and q.topic = '';
  update public.past_papers set status = 'ready', problem = null,
    is_sorted = not exists (select 1 from public.past_questions where paper_id = p_paper and topic = '') where id = p_paper;
end;
$$;

-- What a job that cannot be done leaves behind. The student can still do the work by hand.
create function private.job_failed(j public.background_jobs) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if j.kind = 'read_page' then
    update public.past_paper_pages set status = case when content = '' then 'failed' else 'read' end
      where paper_id = split_part(j.key, '/', 1)::uuid and page = split_part(j.key, '/', 2)::int and status = 'waiting';
    perform private.pages_done(split_part(j.key, '/', 1)::uuid);
  elsif j.kind = 'sort_paper' then
    update public.past_papers set
      status = case when exists (select 1 from public.past_questions where paper_id = past_papers.id) then 'ready' else 'failed' end,
      problem = 'The questions could not be sorted by topic. Try again later, or add the topics yourself.'
      where id = j.key::uuid;
  end if;
end;
$$;

create function private.close_job(p_id bigint, p_error text) returns void
language plpgsql security definer set search_path = '' as $$
declare j public.background_jobs;
begin
  update public.background_jobs set status = case when p_error is null then 'done' else 'failed' end, finished_at = now(),
    error = left(p_error, 200), progress = null where id = p_id returning * into j;
  if p_error is not null then perform private.job_failed(j); end if;
end;
$$;

-- Work for a closed part of the website, and during maintenance, stays in the list until later.
create function private.job_waits(p_kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_settings where maintenance
    or case when p_kind in ('read_page', 'sort_paper') then 'papers' when p_kind = 'check_source' then 'news' end = any (closed));
$$;

-- Takes the next piece of work, for one person or for anyone. A program that was stopped in the
-- middle leaves its job behind, and after a few minutes someone else takes it over.
create function public.claim_job(p_user uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j public.background_jobs;
begin
  loop
    select * into j from public.background_jobs
      where ((status = 'waiting' and run_after <= now()) or (status = 'running' and started_at < now() - interval '4 minutes'))
        and (p_user is null or user_id = p_user) and not private.job_waits(kind)
      order by run_after, id for update skip locked limit 1;
    if j.id is null then return null; end if;
    exit when j.attempts < 5;
    perform private.close_job(j.id, coalesce(j.error, 'stopped'));
  end loop;
  update public.background_jobs set status = 'running', attempts = attempts + 1, started_at = now(), claim = gen_random_uuid()
    where id = j.id returning * into j;
  return jsonb_build_object('id', j.id, 'kind', j.kind, 'key', j.key, 'user', j.user_id, 'claim', j.claim, 'progress', j.progress);
end;
$$;

-- p_wait: try again after so many seconds. Without it the job is over, well or with an error.
-- Waiting for a free model does not count as an attempt.
create function public.finish_job(p_claim uuid, p_error text default null, p_wait int default null, p_counted boolean default true,
  p_progress jsonb default null)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.background_jobs;
begin
  select * into j from public.background_jobs where claim = p_claim and status = 'running' for update;
  if j.id is null then return; end if;
  if p_wait is null then
    perform private.close_job(j.id, p_error);
  else
    update public.background_jobs set status = 'waiting', run_after = now() + make_interval(secs => least(greatest(p_wait, 0), 86400)),
      attempts = attempts - case when p_counted then 0 else 1 end, error = left(p_error, 200), progress = coalesce(p_progress, progress)
      where id = j.id;
  end if;
end;
$$;
create index background_jobs_claim_idx on public.background_jobs (claim);

-- Uploads that were never finished. Their files are removed by the server first.
create function public.stale_papers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'pages', (select count(*) from public.past_paper_pages g where g.paper_id = p.id))), '[]')
  from (select id from public.past_papers where status = 'uploading' and created_at < now() - interval '1 day' order by created_at limit 50) p;
$$;

create function public.start_job_run() returns bigint language sql security definer set search_path = '' as $$
  insert into public.job_runs default values returning id;
$$;
create function public.finish_job_run(p_id bigint, p_done int, p_failed int) returns void
language sql security definer set search_path = '' as $$
  update public.job_runs set finished_at = now(), done = p_done, failed = p_failed where id = p_id;
$$;

do $$
declare f text;
begin
  foreach f in array array['save_paper_page(uuid, int, text, text[])', 'paper_to_sort(uuid)',
    'save_paper_questions(uuid, jsonb, text, int, int, boolean)', 'save_question_topics(uuid, jsonb)', 'claim_job(uuid)',
    'finish_job(uuid, text, int, boolean, jsonb)', 'stale_papers()', 'start_job_run()', 'finish_job_run(bigint, int, int)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

-- Sharing ------------------------------------------------------------------------------

create function public.share_paper(p_paper uuid, p_share boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.past_papers;
begin
  select * into p from public.past_papers where id = p_paper and user_id = (select auth.uid()) for update;
  if p.id is null or not private.may_use('papers') then
    raise exception 'This paper was not found.' using errcode = 'P0002';
  end if;
  if p_share then
    if p.status <> 'ready' then
      raise exception 'Wait until the questions of this paper have been found.' using errcode = '22023';
    end if;
    perform private.require_limit('share_paper', 30, interval '1 day');
  end if;
  update public.past_papers set sharing = case when p_share then 'requested' else 'private' end, review_note = '' where id = p_paper;
end;
$$;

-- Approval gives the paper to everyone who studies the subject. It no longer belongs to a person.
create function public.review_paper(p_paper uuid, p_approve boolean, p_official boolean default false, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare p public.past_papers;
begin
  perform private.require_reviewer();
  select * into p from public.past_papers where id = p_paper and sharing <> 'private' for update;
  if p.id is null then
    raise exception 'This paper was not found.' using errcode = 'P0002';
  end if;
  if p_approve then
    if p_official and p.source_url is null then
      raise exception 'Add the official address of this paper first.' using errcode = '22023';
    end if;
    if p.status <> 'ready' then
      raise exception 'Wait until the questions of this paper have been found.' using errcode = '22023';
    end if;
    update public.past_papers set sharing = 'approved', user_id = null, review_note = trim(coalesce(p_note, '')),
      verification = case when p_official then 'verified' else 'approved' end::public.verification,
      subject_id = (select s.id from public.subjects s where s.id = p.subject_id and s.owner_id is null),
      reviewed_by = (select auth.uid()), reviewed_at = now() where id = p_paper;
  else
    if p.sharing <> 'requested' then
      raise exception 'Only a paper that waits for a review can be turned down.' using errcode = '22023';
    end if;
    if char_length(trim(coalesce(p_note, ''))) < 3 then
      raise exception 'Tell the student why.' using errcode = '22023';
    end if;
    update public.past_papers set sharing = 'rejected', review_note = trim(p_note), reviewed_by = (select auth.uid()), reviewed_at = now()
      where id = p_paper;
  end if;
  perform private.log_activity(case when p_approve then 'paper.approve' else 'paper.reject' end, 'past_papers', p_paper::text,
    jsonb_build_object('name', p.subject_name || ', ' || p.exam_year));
end;
$$;

create function private.log_paper_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is not null then
    perform private.log_activity('paper.delete', 'past_papers', old.id::text,
      jsonb_build_object('name', old.subject_name || ', ' || old.exam_year));
  end if;
  return null;
end;
$$;
create trigger log_paper_delete after delete on public.past_papers for each row
  when (old.sharing = 'approved') execute function private.log_paper_delete();

-- Which papers belong together -------------------------------------------------------------
-- A group is one subject of one university. Papers of different universities never meet.

-- The students who wrote this examination, by their year of admission. In a course with semesters,
-- the third semester of the batch of 2025 ends in 2026.
create function private.exam_batch(p public.past_papers) returns int
language sql stable set search_path = '' as $$
  select p.exam_year - case when (select g.term_kind from public.programmes g where g.id = p.programme_id) = 'year' then p.term else p.term / 2 end;
$$;

-- Every subject of the student, and every other subject for which the student has added a paper.
create function public.paper_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id where private.may_use('papers')),
  mine as (
    select distinct on (e.university_id, private.subject_key(s.code, s.name)) e.university_id, private.subject_key(s.code, s.name) as key,
      s.id as subject_id, s.name, s.code, s.semester
    from me join public.student_enrolments e on e.user_id = me.id
    join public.student_subjects m on m.user_id = me.id join public.subjects s on s.id = m.subject_id
  ),
  own as (select p.* from me join public.past_papers p on p.user_id = me.id),
  keys as (select university_id, key from mine union select university_id, subject_key from own),
  papers as (
    select o.university_id, o.subject_key, o.subject_name, o.subject_code, o.term, o.exam_year, o.status, true as is_own from own o
    union all
    select p.university_id, p.subject_key, p.subject_name, p.subject_code, p.term, p.exam_year, p.status, false
      from keys k join public.past_papers p on p.university_id = k.university_id and p.subject_key = k.key and p.sharing = 'approved'
  )
  select coalesce(jsonb_agg(jsonb_build_object('university_id', k.university_id, 'university', u.short_name, 'key', k.key,
      'subject_id', m.subject_id, 'name', coalesce(m.name, c.name), 'code', coalesce(m.code, c.code), 'term', coalesce(m.semester, c.term),
      'ready', c.ready, 'own', c.own, 'years', coalesce(c.years, '{}'))
      order by m.subject_id is null, coalesce(m.semester, c.term), coalesce(m.name, c.name)), '[]')
  from keys k join public.universities u on u.id = k.university_id
  left join mine m on m.university_id = k.university_id and m.key = k.key
  left join lateral (
    select min(p.subject_name) as name, min(p.subject_code) as code, min(p.term) as term, count(*) filter (where p.status = 'ready') as ready,
      count(*) filter (where p.is_own) as own, array_agg(distinct p.exam_year) filter (where p.status = 'ready') as years
    from papers p where p.university_id = k.university_id and p.subject_key = k.key) c on true;
$$;

-- Everything that is needed to compare the papers of one subject, except the questions themselves.
-- same_syllabus says whether the students of that examination followed the syllabus of this student:
-- true, false, or null when one of the two is not known.
create function public.paper_group(p_university uuid, p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select (select auth.uid()) as id where private.may_use('papers')),
  papers as (
    select p.*, p.user_id is not null as is_own, private.version_for(p.programme_id, p.institution_id, private.exam_batch(p)) as version
    from me join public.past_papers p on p.university_id = p_university and p.subject_key = p_key
      and (p.user_id = me.id or p.sharing = 'approved')
  ),
  mine as (
    select s.id, s.name, s.code, s.semester, s.syllabus_version_id
    from me join public.student_enrolments e on e.user_id = me.id and e.university_id = p_university
    join public.student_subjects m on m.user_id = me.id join public.subjects s on s.id = m.subject_id and private.subject_key(s.code, s.name) = p_key
    limit 1
  ),
  subject as (
    select coalesce((select id from mine), (select p.subject_id from papers p where p.subject_id is not null limit 1)) as id
  ),
  followed as (select v.* from mine join public.syllabus_versions v on v.id = mine.syllabus_version_id)
  select jsonb_build_object(
    'university', (select jsonb_build_object('id', u.id, 'name', u.name, 'short_name', u.short_name) from public.universities u where u.id = p_university),
    'subject', (select jsonb_build_object('id', (select id from mine), 'name', coalesce((select name from mine), min(p.subject_name)),
        'code', coalesce((select code from mine), min(p.subject_code)), 'term', coalesce((select semester from mine), min(p.term))) from papers p),
    'syllabus', (select jsonb_build_object('label', f.label, 'pattern', f.exam_pattern, 'checked', private.is_checked(f.verification)) from followed f),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'number', x.number, 'title', x.title,
          'topics', (select coalesce(jsonb_agg(t.name order by t.position), '[]') from public.topics t where t.unit_id = x.id)) order by x.number), '[]')
        from public.units x where x.subject_id = (select id from subject)),
    'usual_topics', case when (select id from subject) is null then '[]' else public.question_topics((select id from subject)) end,
    'papers', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'is_own', p.is_own, 'course', p.course, 'term', p.term,
          'exam_year', p.exam_year, 'exam_session', p.exam_session, 'full_marks', p.full_marks, 'minutes', p.minutes, 'status', p.status,
          'is_sorted', p.is_sorted, 'verification', p.verification, 'source_url', p.source_url,
          'syllabus', v.label, 'same_syllabus', v.from_year = f.from_year and v.institution_id is not distinct from f.institution_id,
          'questions', (select count(*) from public.past_questions q where q.paper_id = p.id),
          'unsure', (select count(*) from public.past_questions q where q.paper_id = p.id and q.is_unsure))
          order by p.exam_year desc, p.exam_session, p.created_at), '[]')
        from papers p left join public.syllabus_versions v on v.id = p.version left join followed f on true))
  from me where exists (select 1 from papers) or exists (select 1 from mine);
$$;

-- Practice ---------------------------------------------------------------------------------

alter table public.questions drop constraint questions_origin_check;
alter table public.questions add constraint questions_origin_check check (origin in ('ai', 'author', 'dataset', 'paper'));

-- Makes a quiz from questions of previous papers, in the given order. Such a question has no model
-- answer, because the paper has none, so the AI solves it before it marks an answer.
create function public.create_paper_practice(p_questions uuid[], p_title text, p_minutes int default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  is_reviewer boolean := private.is_reviewer();
  g record;
  q record;
  subject uuid;
  quiz uuid;
  new_id uuid;
begin
  if not private.may_use('papers') then
    raise exception 'You cannot use question papers at the moment.' using errcode = '42501';
  end if;
  if cardinality(p_questions) is null or cardinality(p_questions) not between 1 and 60 then
    raise exception 'Choose 1 to 60 questions.' using errcode = '22023';
  end if;
  select count(*) as n, count(distinct (p.university_id, p.subject_key)) as groups, min(p.university_id::text)::uuid as university_id,
      min(p.subject_key) as key, min(p.subject_name) as name, min(p.subject_code) as code, min(p.term) as term,
      min(p.subject_id::text)::uuid as subject_id
    into g from public.past_questions x join public.past_papers p on p.id = x.paper_id
    where x.id = any (p_questions) and (p.user_id = me or p.sharing = 'approved' or (is_reviewer and p.sharing <> 'private'));
  if g.n <> cardinality(p_questions) or g.groups <> 1 then
    raise exception 'Choose questions of one subject, from papers that you can see.' using errcode = '22023';
  end if;
  -- The subject in the student's own list, or else the one of the paper, or else a new one that only
  -- this student has.
  select s.id into subject from public.student_enrolments e join public.student_subjects m on m.user_id = e.user_id
    join public.subjects s on s.id = m.subject_id
    where e.user_id = me and e.university_id = g.university_id and private.subject_key(s.code, s.name) = g.key limit 1;
  if subject is null then
    select id into subject from public.subjects where id = g.subject_id and (owner_id is null or owner_id = me);
  end if;
  if subject is null then
    insert into public.subjects (owner_id, semester, code, name) values (me, g.term, g.code, g.name)
      on conflict (owner_id, lower(name)) do update set code = excluded.code returning id into subject;
  end if;
  insert into public.quizzes (owner_id, subject_id, title, kind, time_limit_minutes)
    values (me, subject, left(trim(p_title), 160), case when p_minutes is null then 'practice' else 'test' end, p_minutes) returning id into quiz;
  for q in select x.*, u.place, p.exam_year, p.exam_session from unnest(p_questions) with ordinality u (id, place)
      join public.past_questions x on x.id = u.id join public.past_papers p on p.id = x.paper_id order by u.place loop
    insert into public.questions (subject_id, topic_id, kind, difficulty, prompt, points, origin, source, owner_id)
      values (subject, (select t.id from public.topics t join public.units n on n.id = t.unit_id where t.id = q.topic_id and n.subject_id = subject),
        case when q.kind = 'program' then 'code' when coalesce(q.marks, 5) > 5 then 'long' else 'short' end::public.question_kind,
        q.difficulty, left(concat_ws(E'\n\n', nullif(q.context, ''), rpad(q.prompt, 5)), 4000),
        least(greatest(round(coalesce(q.marks, 5)), 1), 20), 'paper',
        concat_ws(', ', nullif(q.exam_session, '') || ' ' || q.exam_year, case when q.exam_session = '' then q.exam_year::text end, 'question ' || nullif(q.number, '')), me)
      returning id into new_id;
    insert into public.question_answers (question_id) values (new_id);
    insert into public.quiz_questions (quiz_id, question_id, position) values (quiz, new_id, q.place);
  end loop;
  return quiz;
end;
$$;

-- For the tutor: what the papers that this student can see have asked in this subject.
create function public.past_papers_for(p_user uuid, p_subject uuid, p_query text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with papers as (
    select p.id, p.exam_year, p.exam_session from public.subjects s
    join public.student_enrolments e on e.user_id = p_user
    join public.past_papers p on p.university_id = e.university_id and p.subject_key = private.subject_key(s.code, s.name)
      and p.status = 'ready' and (p.user_id = p_user or p.sharing = 'approved') and private.is_part_open('papers')
    where s.id = p_subject and (s.owner_id is null or s.owner_id = p_user)
  ),
  wanted as (
    select to_tsquery('english', string_agg(quote_literal(w), ' | ')) as words
    from unnest(tsvector_to_array(to_tsvector('english', left(p_query, 500)))) w
  )
  select case when exists (select 1 from papers) then jsonb_build_object(
    'papers', (select count(*) from papers),
    'years', (select jsonb_agg(distinct exam_year order by exam_year) from papers),
    'topics', (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
      select q.topic as name, count(distinct q.paper_id) as papers from public.past_questions q join papers p on p.id = q.paper_id
      where q.topic <> '' group by q.topic order by 2 desc, sum(q.marks) desc nulls last, 1 limit 10) t),
    'questions', (select coalesce(jsonb_agg(to_jsonb(f) - 'rank'), '[]') from (
      select trim(p.exam_session || ' ' || p.exam_year) as exam, q.number, q.marks, left(q.prompt, 400) as prompt,
        ts_rank(to_tsvector('english', q.prompt || ' ' || q.topic), w.words) as rank
      from wanted w join public.past_questions q on to_tsvector('english', q.prompt || ' ' || q.topic) @@ w.words
      join papers p on p.id = q.paper_id order by rank desc, p.exam_year desc limit 4) f)) end;
$$;
revoke execute on function public.past_papers_for(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.past_papers_for(uuid, uuid, text) to service_role;

grant execute on function public.create_paper(jsonb, jsonb), public.start_paper(uuid), public.save_paper_details(uuid, jsonb),
  public.save_page_text(uuid, int, text), public.read_paper_again(uuid, int, boolean), public.share_paper(uuid, boolean),
  public.review_paper(uuid, boolean, boolean, text), public.paper_groups(), public.paper_group(uuid, text),
  public.create_paper_practice(uuid[], text, int) to authenticated;

-- The timer ----------------------------------------------------------------------------------
-- While a student watches, the page itself keeps the work going. The timer does it for everyone
-- else: once a minute it looks whether something is waiting, and only then wakes the server.

create table private.backend (
  id boolean primary key default true check (id),
  -- Only an address of the hosting service is possible, so the timer can never be sent elsewhere.
  url text check (url ~ '^https://[a-z0-9]{10,40}\.supabase\.co$')
);
alter table private.backend enable row level security;
insert into private.backend default values;

-- The server tells the database its own address when a member of staff opens the administration.
create function public.register_backend(p_url text) returns void
language sql security definer set search_path = '' as $$
  update private.backend set url = p_url where url is distinct from p_url and p_url ~ '^https://[a-z0-9]{10,40}\.supabase\.co$';
$$;

create function private.job_secret() returns text
language plpgsql stable security definer set search_path = '' as $$
declare found text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = ''shikkhasetu_jobs''' into found;
  return found;
end;
$$;
-- Comparing digests takes the same time however many letters agree.
create function public.check_job_secret(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(char_length(p_secret) between 32 and 200
    and sha256(convert_to(p_secret, 'UTF8')) = sha256(convert_to(private.job_secret(), 'UTF8')), false);
$$;
do $$
declare f text;
begin
  foreach f in array array['register_backend(text)', 'check_job_secret(text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

create function private.call_jobs() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  address text := (select url from private.backend);
  secret text;
begin
  if address is null or not exists (select 1 from public.background_jobs
        where (status = 'waiting' and run_after <= now()) or (status = 'running' and started_at < now() - interval '4 minutes'))
      or exists (select 1 from public.job_runs where finished_at is null and started_at > now() - interval '2 minutes') then
    return false;
  end if;
  secret := private.job_secret();
  if secret is null then return false; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 10000)'
    using address || '/functions/v1/jobs', '{}'::jsonb, jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', secret);
  return true;
end;
$$;

-- Once a day: unfinished uploads, and records of work that nobody needs any more.
create function private.plan_clean_up() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.add_job('clean_up', current_date::text, null);
  -- After two weeks without a free model nobody waits for the result any more.
  perform private.close_job(id, 'too_old') from public.background_jobs where status = 'waiting' and created_at < now() - interval '14 days';
  delete from public.background_jobs where status in ('done', 'failed') and finished_at < now() - interval '30 days';
  delete from public.job_runs where started_at < now() - interval '30 days';
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where start_time < now() - interval ''3 days''';
  end if;
end;
$$;

-- Returns false where the hosting service has no timer, as in the tests.
create function private.start_timer() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if to_regprocedure('cron.schedule(text, text, text)') is null or to_regclass('vault.decrypted_secrets') is null then return false; end if;
  if private.job_secret() is null then
    execute 'select vault.create_secret($1, ''shikkhasetu_jobs'', ''Lets the timer start the work in the background'')'
      using replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  end if;
  execute 'select cron.schedule(''shikkhasetu-jobs'', ''* * * * *'', ''select private.call_jobs()'')';
  execute 'select cron.schedule(''shikkhasetu-clean-up'', ''17 21 * * *'', ''select private.plan_clean_up()'')';
  return true;
end;
$$;
do $$
begin
  if (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) = 2 then
    create extension if not exists pg_cron with schema pg_catalog;
    create extension if not exists pg_net with schema extensions;
  end if;
  perform private.start_timer();
end $$;
