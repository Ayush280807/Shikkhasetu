-- Tutor conversations, learning memory, questions, quizzes and attempts.

create type public.tutor_mode as enum ('explain', 'practice', 'test', 'revise');

create table public.learning_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  mode public.tutor_mode not null default 'explain',
  title text not null default 'New conversation' check (char_length(title) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index learning_sessions_user_idx on public.learning_sessions (user_id, updated_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.learning_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 40000),
  language public.app_language not null default 'en',
  citations jsonb not null default '[]',
  -- True when the answer was cut off, so the page can say so.
  is_incomplete boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_session_idx on public.messages (session_id, id desc);

-- Compact notes about a conversation, used instead of resending all of it.
create table public.learning_summaries (
  session_id uuid primary key references public.learning_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  summary text not null check (char_length(summary) <= 4000),
  covers_message_id bigint not null default 0,
  updated_at timestamptz not null default now()
);
create index learning_summaries_user_idx on public.learning_summaries (user_id, updated_at desc);

create table public.topic_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  topic_id uuid not null references public.topics (id) on delete cascade,
  answered int not null default 0,
  points numeric(8, 2) not null default 0,
  max_points numeric(8, 2) not null default 0,
  last_practised_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  byte_size bigint not null check (byte_size between 1 and 8388608),
  extracted_text text check (char_length(extracted_text) <= 20000),
  unclear_parts jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index uploads_user_idx on public.uploads (user_id, created_at desc);

-- Questions ------------------------------------------------------------------

create type public.question_kind as enum ('mcq', 'short', 'long', 'code');

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  topic_id uuid references public.topics (id) on delete set null,
  kind public.question_kind not null,
  difficulty int not null default 2 check (difficulty between 1 and 3),
  prompt text not null check (char_length(prompt) between 5 and 4000),
  options jsonb not null default '[]',
  hint text not null default '' check (char_length(hint) <= 1000),
  points int not null default 1 check (points between 1 and 20),
  origin text not null check (origin in ('ai', 'author', 'dataset')),
  -- For imported questions: where they came from and the licence that allows using them.
  source text not null default '' check (char_length(source) <= 500),
  -- Bank questions were approved by an administrator and can be used by everyone. They have
  -- no owner, so they stay when the person who wrote them deletes their account.
  in_bank boolean not null default false,
  owner_id uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (case when kind = 'mcq' then jsonb_array_length(options) between 2 and 6 else jsonb_array_length(options) = 0 end)
);
create index questions_bank_idx on public.questions (subject_id, topic_id, difficulty) where in_bank;
create index questions_owner_idx on public.questions (owner_id, created_at desc);

-- Answers are in their own table so that reading a question can never reveal its answer.
create table public.question_answers (
  question_id uuid primary key references public.questions (id) on delete cascade,
  correct_option int check (correct_option between 0 and 5),
  model_answer text not null default '' check (char_length(model_answer) <= 8000),
  explanation text not null default '' check (char_length(explanation) <= 8000)
);

create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  kind text not null check (kind in ('practice', 'test', 'worksheet')),
  time_limit_minutes int check (time_limit_minutes between 1 and 300),
  created_at timestamptz not null default now()
);
create index quizzes_owner_idx on public.quizzes (owner_id, created_at desc);

create table public.quiz_questions (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  -- A question that is still used in a quiz cannot be deleted on its own.
  question_id uuid not null references public.questions (id) deferrable initially deferred,
  position int not null,
  primary key (quiz_id, question_id)
);
create index quiz_questions_question_idx on public.quiz_questions (question_id);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  assignment_id uuid,
  status text not null default 'in_progress' check (status in ('in_progress', 'grading', 'graded')),
  started_at timestamptz not null default now(),
  deadline timestamptz,
  submitted_at timestamptz,
  is_late boolean not null default false,
  score numeric(8, 2),
  max_score numeric(8, 2)
);
create index quiz_attempts_user_idx on public.quiz_attempts (user_id, started_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);

create table public.attempt_answers (
  attempt_id uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) deferrable initially deferred,
  option int,
  response text not null default '' check (char_length(response) <= 10000),
  score numeric(6, 2),
  max_score numeric(6, 2) not null,
  feedback text not null default '',
  graded_by text check (graded_by in ('auto', 'ai', 'teacher')),
  primary key (attempt_id, question_id)
);

-- Teaching -------------------------------------------------------------------

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  join_code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index classes_teacher_idx on public.classes (teacher_id, created_at desc);

create table public.class_members (
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_members_student_idx on public.class_members (student_id);

create table public.class_announcements (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index class_announcements_class_idx on public.class_announcements (class_id, created_at desc);

create table public.class_resources (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 160),
  body text not null default '' check (char_length(body) <= 20000),
  url text check (url ~ '^https?://'),
  created_at timestamptz not null default now()
);
create index class_resources_class_idx on public.class_resources (class_id, created_at desc);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  quiz_id uuid references public.quizzes (id) deferrable initially deferred,
  title text not null check (char_length(title) between 2 and 160),
  instructions text not null default '' check (char_length(instructions) <= 5000),
  due_at timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create index assignments_class_idx on public.assignments (class_id, created_at desc);
create index assignments_quiz_idx on public.assignments (quiz_id);
alter table public.quiz_attempts add constraint quiz_attempts_assignment_fk
  foreign key (assignment_id) references public.assignments (id) on delete cascade;
create unique index quiz_attempts_one_per_assignment on public.quiz_attempts (assignment_id, user_id)
  where assignment_id is not null;

create table public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  attempt_id uuid references public.quiz_attempts (id) on delete cascade,
  content text not null default '' check (char_length(content) <= 20000),
  submitted_at timestamptz not null default now(),
  mark numeric(6, 2) check (mark between 0 and 100),
  feedback text not null default '' check (char_length(feedback) <= 4000),
  reviewed_at timestamptz,
  unique (assignment_id, student_id)
);
create index assignment_submissions_student_idx on public.assignment_submissions (student_id);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  message_id bigint references public.messages (id) on delete set null,
  question_id uuid references public.questions (id) on delete set null,
  -- A copy of only the reported text, so an admin never needs the rest of a conversation.
  excerpt text not null default '',
  reason text not null check (char_length(reason) between 3 and 1000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolution text not null default '' check (char_length(resolution) <= 1000),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index content_reports_status_idx on public.content_reports (status, created_at desc);

-- Permission helpers ---------------------------------------------------------

create function private.teaches(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role('teacher') and exists (
    select 1 from public.classes where id = p_class and teacher_id = (select auth.uid()));
$$;
create function private.belongs_to(p_class uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.class_members where class_id = p_class and student_id = (select auth.uid()));
$$;
create function private.can_take_quiz(p_quiz uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.quizzes where id = p_quiz and owner_id = (select auth.uid()))
    or exists (
      select 1 from public.assignments a
      join public.class_members m on m.class_id = a.class_id
      where a.quiz_id = p_quiz and a.is_published and m.student_id = (select auth.uid()));
$$;
create function private.can_see_question(p_question uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.quiz_questions q where q.question_id = p_question and private.can_take_quiz(q.quiz_id));
$$;
grant execute on function private.teaches(uuid), private.belongs_to(uuid),
  private.can_take_quiz(uuid), private.can_see_question(uuid) to authenticated;

-- Row Level Security ---------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['learning_sessions', 'messages', 'learning_summaries', 'topic_progress', 'uploads',
    'questions', 'question_answers', 'quizzes', 'quiz_questions', 'quiz_attempts', 'attempt_answers',
    'classes', 'class_members', 'class_announcements', 'class_resources', 'assignments',
    'assignment_submissions', 'content_reports'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

grant select, delete, insert (subject_id, mode, title), update (title, mode, subject_id) on public.learning_sessions to authenticated;
create policy "Own sessions" on public.learning_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Messages are written only by the tutor service, so nobody can forge an AI answer.
grant select on public.messages to authenticated;
create policy "Read own messages" on public.messages for select to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.learning_summaries, public.topic_progress to authenticated;
create policy "Read own summaries" on public.learning_summaries for select to authenticated using (user_id = (select auth.uid()));
create policy "Delete own summaries" on public.learning_summaries for delete to authenticated using (user_id = (select auth.uid()));
create policy "Read own progress" on public.topic_progress for select to authenticated using (user_id = (select auth.uid()));
create policy "Delete own progress" on public.topic_progress for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete, insert (storage_path, mime_type, byte_size) on public.uploads to authenticated;
create policy "Own uploads" on public.uploads for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and storage_path like (select auth.uid())::text || '/%');

grant select, delete on public.questions to authenticated;
create policy "Read permitted questions" on public.questions for select to authenticated
  using (owner_id = (select auth.uid())
    -- Administrators see shared content, but not the private practice of students.
    or ((in_bank or owner_id is null) and (select private.has_role('admin')))
    or (in_bank and (select private.has_role('teacher'))) or private.can_see_question(id));
create policy "Delete own questions" on public.questions for delete to authenticated
  using (owner_id = (select auth.uid()) or ((in_bank or owner_id is null) and (select private.has_role('admin'))));

grant select on public.question_answers to authenticated;
create policy "Teachers and admins read answers" on public.question_answers for select to authenticated
  using (((select private.has_role('admin')) or (select private.has_role('teacher'))) and exists (
    select 1 from public.questions q where q.id = question_id and (q.in_bank or q.owner_id = (select auth.uid())
      or (q.owner_id is null and (select private.has_role('admin'))))));

grant select, delete on public.quizzes to authenticated;
create policy "Read permitted quizzes" on public.quizzes for select to authenticated using (private.can_take_quiz(id));
create policy "Delete own quizzes" on public.quizzes for delete to authenticated using (owner_id = (select auth.uid()));
grant select on public.quiz_questions to authenticated;
create policy "Read permitted quiz questions" on public.quiz_questions for select to authenticated
  using (private.can_take_quiz(quiz_id));

grant select on public.quiz_attempts, public.attempt_answers to authenticated;
create policy "Read own attempts" on public.quiz_attempts for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own answers" on public.attempt_answers for select to authenticated
  using (exists (select 1 from public.quiz_attempts a where a.id = attempt_id and a.user_id = (select auth.uid())));

grant select, delete, insert (name, subject_id), update (name, subject_id, is_archived) on public.classes to authenticated;
create policy "Read own classes" on public.classes for select to authenticated
  using (teacher_id = (select auth.uid()) or private.belongs_to(id));
create policy "Teachers create classes" on public.classes for insert to authenticated
  with check (teacher_id = (select auth.uid()) and (select private.has_role('teacher')));
create policy "Teachers edit their classes" on public.classes for update to authenticated
  using (private.teaches(id)) with check (teacher_id = (select auth.uid()));
create policy "Teachers delete their classes" on public.classes for delete to authenticated using (private.teaches(id));

grant select, delete on public.class_members to authenticated;
create policy "Read memberships" on public.class_members for select to authenticated
  using (student_id = (select auth.uid()) or private.teaches(class_id));
create policy "Leave or remove" on public.class_members for delete to authenticated
  using (student_id = (select auth.uid()) or private.teaches(class_id));

grant select, delete, insert (class_id, body) on public.class_announcements to authenticated;
grant select, delete, insert (class_id, title, body, url) on public.class_resources to authenticated;
do $$
declare t text;
begin
  foreach t in array array['class_announcements', 'class_resources'] loop
    execute format('create policy "Class reads" on public.%I for select to authenticated using (private.belongs_to(class_id) or private.teaches(class_id))', t);
    execute format('create policy "Teacher adds" on public.%I for insert to authenticated with check (private.teaches(class_id))', t);
    execute format('create policy "Teacher deletes" on public.%I for delete to authenticated using (private.teaches(class_id))', t);
  end loop;
end $$;

grant select, delete, insert (class_id, quiz_id, title, instructions, due_at, is_published),
  update (title, instructions, due_at, is_published) on public.assignments to authenticated;
create policy "Read assignments" on public.assignments for select to authenticated
  using ((is_published and private.belongs_to(class_id)) or private.teaches(class_id));
create policy "Teachers add assignments" on public.assignments for insert to authenticated
  with check (private.teaches(class_id) and (quiz_id is null or exists (
    select 1 from public.quizzes q where q.id = quiz_id and q.owner_id = (select auth.uid()))));
create policy "Teachers edit assignments" on public.assignments for update to authenticated using (private.teaches(class_id));
create policy "Teachers delete assignments" on public.assignments for delete to authenticated using (private.teaches(class_id));

grant select on public.assignment_submissions to authenticated;
create policy "Read submissions" on public.assignment_submissions for select to authenticated
  using (student_id = (select auth.uid()) or exists (
    select 1 from public.assignments a where a.id = assignment_id and private.teaches(a.class_id)));

grant select on public.content_reports to authenticated;
create policy "Read reports" on public.content_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.has_role('admin')));
