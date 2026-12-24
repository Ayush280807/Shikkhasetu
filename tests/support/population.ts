/**
 * TEST ONLY. Fills the test database with invented people who use every part of the website:
 * a few for the test about privacy, thousands for measuring the speed with full tables.
 */
import type { Database } from './database.ts'

export interface Size {
  students: number
  teachers: number
  /** For each student. */
  sessions: number
  /** In each conversation. */
  messages: number
  /** For each student. */
  quizzes: number
  papers: number
  notifications: number
  requests: number
  /** For everyone together. */
  sharedPapers: number
  bankQuestions: number
  /** For each university. */
  notices: number
  actions: number
}
/** Enough for every kind of record to exist, belonging to different people. */
export const few: Size = {
  students: 8,
  teachers: 2,
  sessions: 2,
  messages: 4,
  quizzes: 2,
  papers: 2,
  notifications: 3,
  requests: 3,
  sharedPapers: 3,
  bankQuestions: 12,
  notices: 6,
  actions: 30,
}

/** People get names such as "student-1", and these rows come out the same every time. */
const uuid = (...parts: string[]) => `md5(concat_ws('/', ${parts.join(', ')}))::uuid`

const people = (s: Size) => `
  insert into auth.users (email, raw_user_meta_data, created_at, last_sign_in_at)
  select role || '-' || n || '@example.test', jsonb_build_object('full_name', initcap(role) || ' ' || n),
    now() - (n * 7919 % 120) * interval '1 day', now() - (n * 104729 % 240) * interval '1 hour'
  from (values ('student', ${s.students}), ('teacher', ${s.teachers}), ('reviewer', 2), ('admin', 2), ('owner', 1)) x (role, many),
    generate_series(1, many) n;
  create temporary table people as
    select split_part(email, '-', 1) as role, split_part(split_part(email, '@', 1), '-', 2)::int as n, id
    from auth.users where email ~ '^(student|teacher|reviewer|admin|owner)-[0-9]+@example.test$';
  create index on people (role, n);
  insert into public.user_roles (user_id, role)
    select id, role::public.app_role from people where role in ('teacher', 'reviewer', 'admin');
  update public.profiles set onboarded_at = created_at, adult_confirmed_at = created_at, terms_accepted_at = created_at;
  update public.learning_preferences set memory_consented_at = now();
  insert into public.teacher_profiles (user_id, institution_name, expertise, message, status)
    select id, 'Example College', 'Computer Science', 'Message of ' || role || ' ' || n,
      case when role = 'teacher' then 'approved' else 'pending' end::public.review_status
    from people where role = 'teacher' or (role = 'student' and n % 20 = 1);
  insert into public.ai_allowances (user_id, per_day) select id, 50 from people where role = 'student' and n % 50 in (1, 2);
  insert into public.notification_preferences (user_id, muted) select id, '{tender}' from people where role = 'student';
`

/** Every second student has a syllabus. The others study elsewhere and named their own subjects. */
const studies = `
  create temporary table studies as
  with versions as (
    select v.id as version_id, v.programme_id, p.university_id, least(p.semesters, 8) as terms,
      row_number() over (order by p.slug = 'cse-aiml' desc, v.id) - 1 as k, count(*) over () as many
    from public.syllabus_versions v join public.programmes p on p.id = v.programme_id
    where v.from_year <= 2025 and coalesce(v.to_year, 9999) >= 2025),
  places as (
    select id, name, row_number() over (order by name) - 1 as k, count(*) over () as many from public.universities)
  select s.id as user_id, s.n, v.version_id, v.programme_id, coalesce(v.university_id, u.id) as university_id,
    case when v.version_id is null then 3 when s.n % 4 = 0 then 3 else 3 + s.n % 3 end as semester
  from people s
    left join versions v on s.n % 2 = 0 and v.k = case when s.n % 4 = 0 then 0 else s.n / 4 % v.many end
    left join places u on s.n % 2 = 1 and u.k = s.n / 2 % u.many
  where s.role = 'student';
  insert into public.student_enrolments (user_id, university_id, programme_id, syllabus_version_id, programme_name,
      institution_name, semester, admission_year)
    select user_id, university_id, programme_id, version_id, case when version_id is null then 'B.Sc. (Honours)' else '' end,
      'Example College', semester, 2025 from studies;
  insert into public.subjects (id, owner_id, semester, code, name)
    select ${uuid(`'own'`, 'x.user_id', 'g')}, x.user_id, 3, 'OWN-' || g, 'Own subject ' || g || ' of student ' || x.n
    from studies x, generate_series(1, 5) g where x.version_id is null;
  insert into public.student_subjects (user_id, subject_id)
    select x.user_id, s.id from studies x cross join lateral (
      select id from public.subjects s where (s.syllabus_version_id = x.version_id and s.semester = x.semester) or s.owner_id = x.user_id
      order by s.code limit 6) s;
  create temporary table lessons as
    select user_id, subject_id, row_number() over (partition by user_id order by subject_id) - 1 as k,
      count(*) over (partition by user_id) as many
    from public.student_subjects;
  create index on lessons (user_id, k);
  insert into public.university_follows (user_id, university_id)
    select x.user_id, u.id from studies x join lateral (
      select id from public.universities where id <> x.university_id order by md5(id::text || x.n) limit 1) u on true;
`

const conversations = (s: Size) => `
  insert into public.learning_sessions (id, user_id, subject_id, mode, title, created_at, updated_at)
    select ${uuid(`'session'`, 'x.user_id', 'g')}, x.user_id, l.subject_id,
      (enum_range(null::public.tutor_mode))[1 + g % 4], 'Conversation ' || g || ' of student ' || x.n, t.at, t.at
    from studies x cross join generate_series(1, ${s.sessions}) g
      left join lessons l on l.user_id = x.user_id and l.k = g % (l.many + 1)
      cross join lateral (select now() - ((x.n * 7919 + g * 104729) % 144000) * interval '1 minute' as at) t;
  create temporary table texts as
    select row_number() over (order by id) - 1 as k, count(*) over () as many, prompt, answer from public.important_questions;
  create index on texts (k);
  insert into public.messages (session_id, user_id, role, content, language, created_at, origin)
    select l.id, l.user_id, case when g % 2 = 1 then 'user' else 'assistant' end,
      case when g % 2 = 1 then t.prompt else left(repeat(t.prompt || ' ' || t.answer || E'\\n\\n', 8), 1200) end,
      'en', l.created_at + g * interval '1 minute', case when g % 2 = 0 then 'ai' end
    from (select *, row_number() over (order by id) as k from public.learning_sessions) l
      cross join generate_series(1, ${s.messages}) g join texts t on t.k = (l.k * 31 + g) % t.many;
  insert into public.learning_summaries (session_id, user_id, subject_id, summary)
    select id, user_id, subject_id, 'Summary of ' || title from public.learning_sessions where title like 'Conversation 1 %';
  insert into public.uploads (id, user_id, storage_path, mime_type, byte_size, extracted_text)
    select ${uuid(`'upload'`, 'user_id', 'g')}, user_id, user_id || '/' || ${uuid(`'upload'`, 'user_id', 'g')} || '.jpg',
      'image/jpeg', 200000, 'Text on picture ' || g || ' of student ' || n from studies, generate_series(1, 3) g;
  insert into storage.objects (bucket_id, name, owner) select 'uploads', storage_path, user_id from public.uploads;
  insert into public.ai_requests (user_id, request_key, purpose, slot, provider, model, status, input_tokens, output_tokens,
      cost_usd, latency_ms, created_at)
    select user_id, 'request-' || g, (array['tutor', 'quiz', 'grade'])[1 + g % 3], 'standard', 'compatible', 'example-model',
      case when g % 20 = 0 then 'failed' else 'ok' end, 1500, 500, 0.0001, 900 + g, now() - ((n * 7919 + g * 104729) % 86400) * interval '1 minute'
    from studies, generate_series(1, ${s.requests}) g;
  insert into private.action_counts (user_id, action, window_start, used)
    select user_id, 'learning_sessions', date_trunc('day', now()), 3 from studies;
`

/** Practice of each student, and the shared question bank. The first answer is always right. */
const practice = (s: Size) => `
  create temporary table exercises as
    select x.user_id, x.n, g, l.subject_id, ${uuid(`'quiz'`, 'x.user_id', 'g')} as quiz_id,
      ${uuid(`'attempt'`, 'x.user_id', 'g')} as attempt_id, now() - ((x.n * 104729 + g * 7919) % 144000) * interval '1 minute' as at
    from studies x cross join generate_series(1, ${s.quizzes}) g join lessons l on l.user_id = x.user_id and l.k = g % l.many;
  insert into public.quizzes (id, owner_id, subject_id, title, kind, created_at)
    select quiz_id, user_id, subject_id, 'Practice ' || g || ' of student ' || n, 'practice', at from exercises;
  insert into public.questions (id, subject_id, kind, difficulty, prompt, options, origin, in_bank, owner_id, created_at)
    select ${uuid(`'question'`, 'quiz_id', 'q')}, subject_id, 'mcq', 1 + q % 3, 'Question ' || q || ' in practice ' || g || ' of student ' || n,
      '["First", "Second", "Third", "Fourth"]', 'ai', false, user_id, at from exercises, generate_series(1, 5) q;
  insert into public.quiz_questions (quiz_id, question_id, position)
    select quiz_id, ${uuid(`'question'`, 'quiz_id', 'q')}, q from exercises, generate_series(1, 5) q;
  insert into public.quiz_attempts (id, quiz_id, user_id, status, started_at, submitted_at, score, max_score)
    select attempt_id, quiz_id, user_id, 'graded', at, at + interval '9 minutes', 1 + n % 5, 5 from exercises where g > 1 or n % 2 = 0;
  insert into public.quiz_attempts (id, quiz_id, user_id, max_score) select attempt_id, quiz_id, user_id, 5 from exercises where g = 1 and n % 2 = 1;
  insert into public.attempt_answers (attempt_id, question_id, option, score, max_score, graded_by)
    select a.id, q.question_id, 0, 1, 1, 'auto' from public.quiz_attempts a join public.quiz_questions q on q.quiz_id = a.quiz_id;
  insert into public.topic_progress (user_id, topic_id, answered, points, max_points, last_practised_at)
    select l.user_id, t.id, 4, 3, 4, now() from lessons l join public.units u on u.subject_id = l.subject_id join public.topics t on t.unit_id = u.id;
  insert into public.questions (id, subject_id, topic_id, kind, difficulty, prompt, options, origin, source, in_bank, owner_id)
    select ${uuid(`'bank'`, 'g')}, u.subject_id, t.id, 'mcq', 1 + g % 3, 'Question ' || g || ' of the bank about ' || t.name,
      '["First", "Second", "Third", "Fourth"]', 'dataset', 'Example', g % 6 > 0, case when g % 6 = 5 then p.id end
    from generate_series(1, ${s.bankQuestions}) g
      join (select *, row_number() over (order by id) - 1 as k, count(*) over () as many from public.topics) t on t.k = g % t.many
      join public.units u on u.id = t.unit_id join people p on p.role = 'teacher' and p.n = 1;
  insert into public.question_answers (question_id, correct_option, explanation)
    select id, 0, 'Explanation of: ' || prompt from public.questions on conflict do nothing;
`

const classes = `
  create temporary table rooms as
    select ${uuid(`'class'`, 'p.id', 'g')} as id, p.id as teacher_id, p.n as teacher, g, row_number() over (order by p.n, g) - 1 as k,
      count(*) over () as many, (select subject_id from public.units limit 1) as subject_id
    from people p, generate_series(1, 2) g where p.role = 'teacher';
  insert into public.classes (id, teacher_id, subject_id, name) select id, teacher_id, subject_id, 'Class ' || g || ' of teacher ' || teacher from rooms;
  insert into public.class_members (class_id, student_id)
    select r.id, x.user_id from studies x join rooms r on r.k = x.n % r.many or (x.n % 3 = 0 and r.k = (x.n + 1) % r.many);
  insert into public.class_announcements (class_id, body) select id, 'Announcement ' || x || ' in class ' || k from rooms, generate_series(1, 4) x;
  insert into public.class_resources (class_id, title, body) select id, 'Material ' || x || ' in class ' || k, 'Text' from rooms, generate_series(1, 4) x;
  insert into public.quizzes (id, owner_id, subject_id, title, kind, time_limit_minutes)
    select ${uuid(`'test'`, 'id')}, teacher_id, subject_id, 'Test in class ' || k, 'test', 30 from rooms;
  insert into public.quiz_questions (quiz_id, question_id, position)
    select ${uuid(`'test'`, 'r.id')}, q.id, q.k from rooms r, (
      select id, row_number() over (order by id) as k from public.questions where in_bank order by id limit 5) q;
  create temporary table drafts as select p.id as teacher_id, p.n, ${uuid(`'draft'`, 'p.id')} as id, r.subject_id
    from people p join rooms r on r.teacher_id = p.id and r.g = 1;
  insert into public.quizzes (id, owner_id, subject_id, title, kind) select id, teacher_id, subject_id, 'Draft of teacher ' || n, 'worksheet' from drafts;
  insert into public.questions (id, subject_id, kind, difficulty, prompt, origin, in_bank, owner_id)
    select id, subject_id, 'short', 2, 'Draft question of teacher ' || n, 'author', false, teacher_id from drafts;
  insert into public.question_answers (question_id, model_answer) select id, 'Draft answer of teacher ' || n from drafts;
  insert into public.quiz_questions (quiz_id, question_id, position) select id, id, 1 from drafts;
  insert into public.assignments (id, class_id, quiz_id, title, instructions, due_at, is_published)
    select ${uuid(`'assignment'`, 'id', 'x')}, id, case when x = 1 then ${uuid(`'test'`, 'id')} end, 'Work ' || x || ' in class ' || k, 'Instructions',
      now() + interval '7 days', x < 4 from rooms, generate_series(1, 4) x;
  insert into public.quiz_attempts (id, quiz_id, user_id, assignment_id, status, submitted_at, score, max_score)
    select ${uuid(`'class attempt'`, 'a.id', 'm.student_id')}, a.quiz_id, m.student_id, a.id, 'graded', now(), 4, 5
    from public.assignments a join public.class_members m on m.class_id = a.class_id where a.quiz_id is not null;
  insert into public.attempt_answers (attempt_id, question_id, option, score, max_score, graded_by)
    select a.id, q.question_id, 0, 1, 1, 'auto' from public.quiz_attempts a join public.quiz_questions q on q.quiz_id = a.quiz_id where a.assignment_id is not null;
  insert into public.assignment_submissions (assignment_id, student_id, attempt_id, content)
    select a.id, m.student_id, case when a.quiz_id is not null then ${uuid(`'class attempt'`, 'a.id', 'm.student_id')} end,
      case when a.quiz_id is null then 'Work handed in by ' || m.student_id else '' end
    from public.assignments a join public.class_members m on m.class_id = a.class_id where a.is_published;
`

/** The pictures of a paper lie in a folder with the number of the paper. */
const papers = (s: Size) => `
  insert into public.past_papers (id, user_id, university_id, programme_id, course, term, subject_id, subject_name, exam_year, status, sharing, created_at)
    select ${uuid(`'paper'`, 'x.user_id', 'g')}, x.user_id, x.university_id, x.programme_id, 'B.Tech', x.semester, l.subject_id,
      'Subject ' || g % 3, 2015 + g % 9, case when g = 1 then 'reading' else 'ready' end,
      case when g = 2 and x.n % 10 = 1 then 'requested' when g = 2 and x.n % 10 = 2 then 'rejected' else 'private' end,
      now() - (g * 7919 + x.n) % 100 * interval '1 day'
    from studies x cross join generate_series(1, ${s.papers}) g join lessons l on l.user_id = x.user_id and l.k = 0;
  insert into public.past_papers (id, university_id, course, term, subject_name, exam_year, status, sharing, verification)
    select ${uuid(`'shared paper'`, 'g')}, x.university_id, 'B.Tech', 3, 'Subject ' || g % 40, 2015 + g % 9, 'ready', 'approved', 'verified'
    from generate_series(1, ${s.sharedPapers}) g join studies x on x.n = 1 + g % ${s.students};
  insert into public.past_paper_pages (paper_id, page, has_picture, content, origin, status)
    select id, x, true, 'Text of page ' || x || ' of paper ' || id, 'file', 'read' from public.past_papers, generate_series(1, 2) x;
  insert into storage.objects (bucket_id, name, owner)
    select 'papers', p.id || '/' || g.page || '.jpg', p.user_id from public.past_papers p join public.past_paper_pages g on g.paper_id = p.id;
  insert into public.past_questions (id, paper_id, position, page, section, number, prompt, marks, kind, topic, difficulty)
    select ${uuid(`'past question'`, 'p.id', 'x')}, p.id, x, 1 + x / 8, 'Group ' || chr(65 + x / 6), x::text, 'Question ' || x || ' of paper ' || p.id,
      case when x < 6 then 1 else 5 end, 'theory', 'Topic ' || x % 7, 1 + x % 3 from public.past_papers p, generate_series(1, 12) x;
  insert into public.question_marks (user_id, question_id, is_saved)
    select p.user_id, q.id, true from public.past_papers p join public.past_questions q on q.paper_id = p.id where p.user_id is not null and q.position < 4;
`

const news = (s: Size) => `
  insert into public.news_items (id, university_id, source_id, title, description, url, category, published_on, status, is_open)
    select ${uuid(`'notice'`, 'u.id', 'g')}, u.id, (select w.id from public.news_sources w where w.university_id = u.id limit 1),
      'Notice ' || g || ' of ' || u.short_name, 'Text of the notice', 'https://www.example.ac.in/' || u.slug || '/' || g,
      (array['exam_notice', 'result', 'admission'])[1 + g % 3], current_date - g % 300,
      (array['verified', 'approved', 'archived', 'collected', 'collected', 'rejected'])[1 + g % 6], g % 6 = 3
    from public.universities u, generate_series(1, ${s.notices}) g;
  insert into public.news_marks (user_id, item_id, is_saved, is_read)
    select x.user_id, ${uuid(`'notice'`, 'x.university_id', 'g')}, g = 1, true from studies x, generate_series(1, 2) g;
  insert into public.notifications (user_id, kind, ref, title, link, is_read, created_at)
    select x.user_id, 'news', ${uuid(`'notice'`, 'x.university_id', 'g % 6 + 1')} || case when g > 6 then '-' || g else '' end, 'Notice for student ' || x.n,
      '/app/news', g % 4 > 0, now() - (g * 7919 % 2400) * interval '1 hour' from studies x, generate_series(1, ${s.notifications}) g;
  insert into public.source_checks (source_id, outcome, found, added, milliseconds)
    select id, 'same', 20, 0, 800 from public.news_sources, generate_series(1, 3);
  insert into public.curriculum_transitions (from_version, kind, from_year, to_year, rule, source_url, verification)
    select id, 'backlog', 2020, 2024, 'An invented rule for the tests, in state ' || state, 'https://www.example.ac.in/rule', state::public.verification
    from (select id from public.syllabus_versions order by id limit 1) v, (values ('imported'), ('verified')) x (state);
`

/** Records of the team, documents, reports and background work. */
const work = (s: Size) => `
  insert into public.content_reports (reporter_id, message_id, excerpt, reason)
    select m.user_id, m.id, left(m.content, 200), 'This answer looks wrong' from (
      select distinct on (user_id) * from public.messages where role = 'assistant' order by user_id, id) m join people p on p.id = m.user_id where p.n % 3 = 1;
  insert into public.content_reports (reporter_id, question_id, reason)
    select p.id, q.id, 'This question looks wrong' from people p, (select id from public.questions where in_bank limit 1) q where p.role = 'student' and p.n % 5 = 2;
  insert into public.content_reports (reporter_id, person_id, class_id, reason)
    select m.student_id, r.teacher_id, r.id, 'A report about the teacher' from rooms r join lateral (
      select student_id from public.class_members where class_id = r.id order by student_id limit 1) m on true;
  insert into public.activity_logs (actor_id, action, entity, entity_id, created_at)
    select p.id, 'update', 'subjects', g::text, now() - (g * 7919 % 100000) * interval '1 minute'
    from generate_series(1, ${s.actions}) g join (select id, row_number() over (order by role, n) - 1 as k, count(*) over () as many
      from people where role in ('admin', 'reviewer', 'owner')) p on p.k = g % p.many;
  insert into public.background_jobs (kind, key, user_id, status)
    select 'read_page', id || '/1', user_id, case when status = 'reading' then 'waiting' else 'done' end from public.past_papers where user_id is not null;
  insert into public.job_runs (finished_at, done, failed) select now(), 5, 0 from generate_series(1, 5);
  insert into public.academic_resources (id, subject_id, title, trust, source_name, licence, permission_confirmed, byte_size, sha256, status, uploaded_by)
    select ${uuid(`'document'`, 'g')}, (select subject_id from public.units limit 1), 'Document ' || g, 'teacher', 'Example', 'CC BY 4.0', true, 1000,
      md5(g::text) || md5(g::text), case when g % 2 = 1 then 'approved' else 'review' end::public.resource_status,
      (select id from people where role = 'admin' and n = 1) from generate_series(1, 4) g;
  insert into storage.objects (bucket_id, name) select 'documents', id || '.pdf' from public.academic_resources;
  insert into public.document_pages (resource_id, page, content) select id, x, 'Text of a page' from public.academic_resources, generate_series(1, 5) x;
  insert into public.document_chunks (resource_id, position, page, content, embedding)
    select r.id, x, 1, 'Part ' || x || ' of ' || r.title, v.embedding from public.academic_resources r cross join generate_series(1, 10) x
      cross join lateral (select array_agg(sin(i * x)::real)::extensions.vector(1536) as embedding from generate_series(1, 1536) i) v;
  insert into public.ingestion_jobs (resource_id) select id from public.academic_resources on conflict do nothing;
  insert into public.imports (id, kind, source_name, source_url, created_by)
    select ${uuid(`'import'`, 'n')}, 'courses', 'Example', 'https://www.example.ac.in/list', id from people where role = 'admin';
  insert into public.import_rows (import_id, line, input, action) select id, x, '{"degree": "B.Sc."}', 'add' from public.imports, generate_series(1, 5) x;
  insert into public.exam_answers (question_id, language, answer, model)
    select id, 'en', 'An answer that was already written', 'example-model' from public.important_questions order by id limit 20;
`

/** Returns the person with this name, such as "student-1". The owner is "owner-1". */
export async function populate(d: Database, size: Size = few) {
  for (const part of [
    people(size),
    studies,
    conversations(size),
    practice(size),
    classes,
    papers(size),
    news(size),
    work(size),
  ])
    await d.db.exec(part)
  const rows = await d.setup<{ name: string; id: string }>(
    `select role || '-' || n as name, id from people`,
  )
  await d.db.exec('drop table people, studies, lessons, texts, exercises, rooms, drafts')
  const ids = new Map(rows.map((row) => [row.name, row.id]))
  const person = (name: string) => {
    const id = ids.get(name)
    if (!id) throw new Error(`Nobody is called ${name}`)
    return id
  }
  await d.makeOwner(person('owner-1'))
  return person
}
