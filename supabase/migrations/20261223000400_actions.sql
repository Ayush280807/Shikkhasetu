-- Functions behind quizzes, classes, submissions and reports. Each checks permission itself.

create function private.finish_grading(p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.quiz_attempts;
begin
  select * into a from public.quiz_attempts where id = p_attempt for update;
  if a.status = 'graded' or exists (
    select 1 from public.attempt_answers where attempt_id = p_attempt and score is null) then
    return;
  end if;
  update public.quiz_attempts
    set status = 'graded', score = (select sum(score) from public.attempt_answers where attempt_id = p_attempt)
    where id = p_attempt;
  insert into public.topic_progress as t (user_id, topic_id, answered, points, max_points)
    select a.user_id, q.topic_id, count(*), sum(x.score), sum(x.max_score)
    from public.attempt_answers x join public.questions q on q.id = x.question_id
    where x.attempt_id = p_attempt and q.topic_id is not null group by q.topic_id
  on conflict (user_id, topic_id) do update set answered = t.answered + excluded.answered,
    points = t.points + excluded.points, max_points = t.max_points + excluded.max_points, last_practised_at = now();
end;
$$;

create function public.start_attempt(p_quiz uuid, p_assignment uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
  minutes int;
begin
  if not private.is_active() or not private.can_take_quiz(p_quiz) then
    raise exception 'You cannot open this quiz.' using errcode = '42501';
  end if;
  if p_assignment is not null and not exists (
    select 1 from public.assignments a where a.id = p_assignment and a.quiz_id = p_quiz
      and a.is_published and private.belongs_to(a.class_id)) then
    raise exception 'This assignment is not available.' using errcode = '42501';
  end if;
  -- Reopening a quiz continues the unfinished attempt, so the timer cannot be reset.
  select id into new_id from public.quiz_attempts
    where quiz_id = p_quiz and user_id = me and assignment_id is not distinct from p_assignment
      and (status = 'in_progress' or p_assignment is not null)
    order by started_at desc limit 1;
  if new_id is not null then
    return new_id;
  end if;
  select time_limit_minutes into minutes from public.quizzes where id = p_quiz;
  insert into public.quiz_attempts (quiz_id, user_id, assignment_id, deadline)
  values (p_quiz, me, p_assignment, now() + make_interval(mins => minutes)) returning id into new_id;
  return new_id;
end;
$$;

create function public.submit_attempt(p_attempt uuid, p_answers jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.quiz_attempts;
begin
  select * into a from public.quiz_attempts where id = p_attempt and user_id = (select auth.uid()) for update;
  if a.id is null or not private.is_active() then
    raise exception 'Attempt not found.' using errcode = '42501';
  end if;
  if a.status <> 'in_progress' then
    return a.status;
  end if;

  insert into public.attempt_answers (attempt_id, question_id, option, response, max_score, score, graded_by)
  select a.id, q.id, g.option, left(coalesce(g.response, ''), 10000), q.points,
    case
      when q.kind = 'mcq' then case when g.option = k.correct_option then q.points else 0 end
      when trim(coalesce(g.response, '')) = '' then 0
    end,
    case when q.kind = 'mcq' or trim(coalesce(g.response, '')) = '' then 'auto' end
  from public.quiz_questions qq
  join public.questions q on q.id = qq.question_id
  join public.question_answers k on k.question_id = q.id
  left join jsonb_to_recordset(p_answers) as g(question_id uuid, option int, response text) on g.question_id = q.id
  where qq.quiz_id = a.quiz_id
  on conflict do nothing;

  update public.quiz_attempts
    set status = 'grading', submitted_at = now(),
        is_late = coalesce(now() > a.deadline + interval '1 minute', false),
        max_score = (select sum(max_score) from public.attempt_answers where attempt_id = a.id)
    where id = a.id;
  if a.assignment_id is not null then
    insert into public.assignment_submissions (assignment_id, student_id, attempt_id)
    values (a.assignment_id, a.user_id, a.id) on conflict do nothing;
  end if;
  perform private.finish_grading(a.id);
  return (select status from public.quiz_attempts where id = a.id);
end;
$$;

-- Everything needed to show a quiz. Answers are included only after submission.
create function public.get_attempt(p_attempt uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  a public.quiz_attempts;
  is_teacher boolean;
begin
  select * into a from public.quiz_attempts where id = p_attempt;
  is_teacher := a.assignment_id is not null and exists (
    select 1 from public.assignments s where s.id = a.assignment_id and private.teaches(s.class_id));
  if a.id is null or not private.is_active() or not (a.user_id = (select auth.uid()) or is_teacher) then
    raise exception 'Attempt not found.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'id', a.id, 'status', a.status, 'started_at', a.started_at, 'deadline', a.deadline,
    'submitted_at', a.submitted_at, 'is_late', a.is_late, 'score', a.score, 'max_score', a.max_score,
    'assignment_id', a.assignment_id, 'is_teacher', is_teacher,
    'quiz', (select jsonb_build_object('id', z.id, 'title', z.title, 'kind', z.kind, 'subject', s.name)
             from public.quizzes z join public.subjects s on s.id = z.subject_id where z.id = a.quiz_id),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'options', q.options, 'hint', q.hint,
          'points', q.points, 'origin', q.origin, 'checked', q.in_bank, 'topic', t.name
        ) || case when a.submitted_at is null then '{}'::jsonb else jsonb_build_object(
          'correct_option', k.correct_option, 'model_answer', k.model_answer, 'explanation', k.explanation,
          'option', x.option, 'response', x.response, 'score', x.score, 'feedback', x.feedback, 'graded_by', x.graded_by)
        end order by qq.position), '[]')
      from public.quiz_questions qq
      join public.questions q on q.id = qq.question_id
      join public.question_answers k on k.question_id = q.id
      left join public.topics t on t.id = q.topic_id
      left join public.attempt_answers x on x.attempt_id = a.id and x.question_id = q.id
      where qq.quiz_id = a.quiz_id));
end;
$$;

-- Called by the AI service after it has marked written answers.
create function public.record_ai_grades(p_attempt uuid, p_grades jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.attempt_answers x
    set score = least(greatest(g.score, 0), x.max_score), feedback = left(g.feedback, 4000), graded_by = 'ai'
    from jsonb_to_recordset(p_grades) as g(question_id uuid, score numeric, feedback text)
    where x.attempt_id = p_attempt and x.question_id = g.question_id and x.score is null;
  perform private.finish_grading(p_attempt);
end;
$$;

-- A teacher can mark a written answer, or correct a mark given by the AI.
create function public.grade_answer(p_attempt uuid, p_question uuid, p_score numeric, p_feedback text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.quiz_attempts a join public.assignments s on s.id = a.assignment_id
    where a.id = p_attempt and a.submitted_at is not null and private.teaches(s.class_id)) then
    raise exception 'You cannot mark this attempt.' using errcode = '42501';
  end if;
  update public.attempt_answers
    set score = least(greatest(p_score, 0), max_score), feedback = left(p_feedback, 4000), graded_by = 'teacher'
    where attempt_id = p_attempt and question_id = p_question;
  update public.quiz_attempts set score = (select sum(score) from public.attempt_answers where attempt_id = p_attempt)
    where id = p_attempt and status = 'graded';
  perform private.finish_grading(p_attempt);
end;
$$;

create function public.create_practice(p_subject uuid, p_topic uuid, p_difficulty int, p_count int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  new_id uuid;
  picked uuid[];
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  picked := array(
    select q.id from public.questions q
    where q.in_bank and q.subject_id = p_subject and (p_topic is null or q.topic_id = p_topic)
      and (p_difficulty is null or q.difficulty = p_difficulty)
    order by random() limit least(greatest(p_count, 1), 20));
  if cardinality(picked) = 0 then
    raise exception 'The question bank has nothing for this choice yet.' using errcode = 'P0002';
  end if;
  insert into public.quizzes (owner_id, subject_id, title, kind)
    select me, s.id, 'Practice: ' || coalesce((select name from public.topics where id = p_topic), s.name), 'practice'
    from public.subjects s where s.id = p_subject returning id into new_id;
  insert into public.quiz_questions (quiz_id, question_id, position)
    select new_id, u.id, u.ord from unnest(picked) with ordinality as u(id, ord);
  return new_id;
end;
$$;

create function public.save_question(p_question jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  is_admin boolean := private.has_role('admin');
  r record;
  new_id uuid;
begin
  if not (is_admin or private.has_role('teacher')) then
    raise exception 'Only teachers can write questions.' using errcode = '42501';
  end if;
  select * into r from jsonb_to_record(p_question) as x(id uuid, subject_id uuid, topic_id uuid,
    kind public.question_kind, difficulty int, prompt text, options jsonb, hint text, points int,
    correct_option int, model_answer text, explanation text, in_bank boolean);
  if r.kind = 'mcq' and (r.correct_option is null or r.correct_option < 0
      or r.correct_option >= jsonb_array_length(coalesce(r.options, '[]'))) then
    raise exception 'Choose which option is correct.' using errcode = '22023';
  end if;
  if r.id is null then
    insert into public.questions (subject_id, topic_id, kind, difficulty, prompt, options, hint, points, origin, owner_id, in_bank)
    values (r.subject_id, r.topic_id, r.kind, r.difficulty, trim(r.prompt), coalesce(r.options, '[]'),
      coalesce(r.hint, ''), r.points, 'author',
      case when not (is_admin and coalesce(r.in_bank, false)) then me end, is_admin and coalesce(r.in_bank, false))
    returning id into new_id;
  else
    if exists (select 1 from public.attempt_answers where question_id = r.id) then
      raise exception 'Students have already answered this question, so it cannot be changed.' using errcode = '22023';
    end if;
    update public.questions set topic_id = r.topic_id, kind = r.kind, difficulty = r.difficulty,
        prompt = trim(r.prompt), options = coalesce(r.options, '[]'), hint = coalesce(r.hint, ''), points = r.points,
        in_bank = case when is_admin then coalesce(r.in_bank, in_bank) else in_bank end,
        owner_id = case when is_admin and r.in_bank then null else owner_id end
      where id = r.id and (owner_id = me or (is_admin and (in_bank or owner_id is null))) returning id into new_id;
    if new_id is null then
      raise exception 'You cannot edit this question.' using errcode = '42501';
    end if;
  end if;
  insert into public.question_answers (question_id, correct_option, model_answer, explanation)
  values (new_id, case when r.kind = 'mcq' then r.correct_option end, coalesce(r.model_answer, ''), coalesce(r.explanation, ''))
  on conflict (question_id) do update set correct_option = excluded.correct_option,
    model_answer = excluded.model_answer, explanation = excluded.explanation;
  return new_id;
end;
$$;

-- Adds questions from an external dataset as drafts. Nothing reaches students until an
-- administrator approves it. Returns how many were new.
create function public.import_questions(p_subject uuid, p_source text, p_questions jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  r record;
  new_id uuid;
  added int := 0;
begin
  perform private.require_role('admin');
  if char_length(trim(p_source)) < 5 then
    raise exception 'Name the source and its licence.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_questions) not between 1 and 500 then
    raise exception 'Import between 1 and 500 questions at a time.' using errcode = '22023';
  end if;
  for r in select * from jsonb_to_recordset(p_questions) as x(topic_id uuid, kind public.question_kind, difficulty int,
      prompt text, options jsonb, correct_option int, hint text, model_answer text, explanation text, points int) loop
    continue when exists (select 1 from public.questions q
      where q.subject_id = p_subject and q.owner_id is null and lower(q.prompt) = lower(trim(r.prompt)));
    insert into public.questions (subject_id, topic_id, kind, difficulty, prompt, options, hint, points, origin, source)
    values (p_subject, r.topic_id, r.kind, r.difficulty, trim(r.prompt), r.options, r.hint, r.points, 'dataset', trim(p_source))
    returning id into new_id;
    insert into public.question_answers (question_id, correct_option, model_answer, explanation)
    values (new_id, r.correct_option, r.model_answer, r.explanation);
    added := added + 1;
  end loop;
  perform private.log_activity('questions.import', 'subject', p_subject::text,
    jsonb_build_object('added', added, 'source', trim(p_source)));
  return added;
end;
$$;

create function public.save_quiz(p_id uuid, p_subject uuid, p_title text, p_kind text, p_minutes int, p_questions uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  new_id uuid := p_id;
begin
  perform private.require_role('teacher');
  if coalesce(cardinality(p_questions), 0) = 0 then
    raise exception 'Add at least one question.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_questions) u(id) left join public.questions q on q.id = u.id
             where q.id is null or not (q.in_bank or q.owner_id = me)) then
    raise exception 'One of these questions is not available to you.' using errcode = '42501';
  end if;
  if new_id is null then
    insert into public.quizzes (owner_id, subject_id, title, kind, time_limit_minutes)
    values (me, p_subject, trim(p_title), p_kind, p_minutes) returning id into new_id;
  else
    if exists (select 1 from public.quiz_attempts where quiz_id = new_id) then
      raise exception 'Students have started this quiz, so it cannot be changed.' using errcode = '22023';
    end if;
    update public.quizzes set title = trim(p_title), kind = p_kind, time_limit_minutes = p_minutes
      where id = new_id and owner_id = me;
    if not found then
      raise exception 'You cannot edit this quiz.' using errcode = '42501';
    end if;
    delete from public.quiz_questions where quiz_id = new_id;
  end if;
  insert into public.quiz_questions (quiz_id, question_id, position)
    select new_id, u.id, u.ord from unnest(p_questions) with ordinality as u(id, ord) on conflict do nothing;
  return new_id;
end;
$$;

-- Classes --------------------------------------------------------------------

create function public.join_class(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare found_class public.classes;
begin
  if not private.is_active() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  select * into found_class from public.classes where join_code = upper(trim(p_code)) and not is_archived;
  if found_class.id is null then
    raise exception 'No class uses that code. Check it with your teacher.' using errcode = 'P0002';
  end if;
  if found_class.teacher_id = (select auth.uid()) then
    raise exception 'You teach this class.' using errcode = '22023';
  end if;
  insert into public.class_members (class_id, student_id) values (found_class.id, (select auth.uid()))
    on conflict do nothing;
  return found_class.id;
end;
$$;

create function public.submit_assignment(p_assignment uuid, p_content text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() or not exists (
    select 1 from public.assignments a where a.id = p_assignment and a.is_published
      and a.quiz_id is null and private.belongs_to(a.class_id)) then
    raise exception 'This assignment is not available.' using errcode = '42501';
  end if;
  if char_length(trim(p_content)) = 0 then
    raise exception 'Write your answer before submitting.' using errcode = '22023';
  end if;
  insert into public.assignment_submissions as s (assignment_id, student_id, content)
  values (p_assignment, (select auth.uid()), trim(p_content))
  on conflict (assignment_id, student_id) do update set content = excluded.content, submitted_at = now()
    where s.reviewed_at is null;
  if not found then
    raise exception 'Your teacher has already reviewed this work.' using errcode = '22023';
  end if;
end;
$$;

create function public.review_submission(p_submission uuid, p_mark numeric, p_feedback text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.assignment_submissions s
    set mark = p_mark, feedback = trim(p_feedback), reviewed_at = now()
    from public.assignments a
    where s.id = p_submission and a.id = s.assignment_id and private.teaches(a.class_id);
  if not found then
    raise exception 'You cannot review this submission.' using errcode = '42501';
  end if;
end;
$$;

-- A teacher sees names and results for work set in this class, and nothing else.
create function public.class_report(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.teaches(p_class) then
    raise exception 'You do not teach this class.' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'students', (
      select coalesce(jsonb_agg(x order by x.full_name), '[]') from (
        select p.id, p.full_name, m.joined_at,
          (select count(*) from public.assignment_submissions s join public.assignments a on a.id = s.assignment_id
            where a.class_id = p_class and s.student_id = p.id) as submitted,
          (select round(100 * sum(t.score) / nullif(sum(t.max_score), 0)) from public.quiz_attempts t
            join public.assignments a on a.id = t.assignment_id
            where a.class_id = p_class and t.user_id = p.id and t.status = 'graded') as quiz_percent
        from public.class_members m join public.profiles p on p.id = m.student_id where m.class_id = p_class) x),
    'topics', (
      select coalesce(jsonb_agg(y order by y.percent), '[]') from (
        select tp.name, count(*) as answers, round(100 * sum(x.score) / nullif(sum(x.max_score), 0)) as percent
        from public.attempt_answers x
        join public.quiz_attempts t on t.id = x.attempt_id and t.status = 'graded'
        join public.assignments a on a.id = t.assignment_id and a.class_id = p_class
        join public.questions q on q.id = x.question_id
        join public.topics tp on tp.id = q.topic_id group by tp.name) y),
    'assignments', (select count(*) from public.assignments where class_id = p_class and is_published));
end;
$$;

create function public.assignment_submissions_list(p_assignment uuid)
returns table (id uuid, student_id uuid, full_name text, submitted_at timestamptz, content text, attempt_id uuid,
               attempt_status text, score numeric, max_score numeric, mark numeric, feedback text, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.assignments a where a.id = p_assignment and private.teaches(a.class_id)) then
    raise exception 'You do not teach this class.' using errcode = '42501';
  end if;
  return query
    select s.id, s.student_id, p.full_name, s.submitted_at, s.content, s.attempt_id, t.status, t.score, t.max_score,
      s.mark, s.feedback, s.reviewed_at
    from public.assignment_submissions s
    join public.profiles p on p.id = s.student_id
    left join public.quiz_attempts t on t.id = s.attempt_id
    where s.assignment_id = p_assignment order by s.submitted_at;
end;
$$;

-- Reports --------------------------------------------------------------------

create function public.report_content(p_reason text, p_message bigint default null, p_question uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare text_copy text;
begin
  if p_message is not null then
    select content into text_copy from public.messages where id = p_message and user_id = (select auth.uid());
  elsif p_question is not null and (private.can_see_question(p_question) or private.has_role('teacher')) then
    select prompt into text_copy from public.questions where id = p_question;
  end if;
  if text_copy is null or not private.is_active() then
    raise exception 'You cannot report this.' using errcode = '42501';
  end if;
  insert into public.content_reports (reporter_id, message_id, question_id, excerpt, reason)
  values ((select auth.uid()), p_message, p_question, left(text_copy, 4000), trim(p_reason));
end;
$$;

create function public.resolve_report(p_report uuid, p_resolution text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.content_reports set status = 'resolved', resolution = trim(p_resolution),
    resolved_by = (select auth.uid()) where id = p_report;
  perform private.log_activity('report.resolve', 'report', p_report::text);
end;
$$;

-- Dashboards -----------------------------------------------------------------

create function public.student_dashboard()
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'sessions', (select coalesce(jsonb_agg(x), '[]') from (
      select s.id, s.title, s.mode, s.updated_at, sub.name as subject from public.learning_sessions s
      left join public.subjects sub on sub.id = s.subject_id
      where s.user_id = (select auth.uid()) order by s.updated_at desc limit 4) x),
    'subjects', (select coalesce(jsonb_agg(x order by x.name), '[]') from (
      select sub.id, sub.name, sub.code, count(t.id) as topics, count(p.topic_id) as practised,
        round(100 * sum(p.points) / nullif(sum(p.max_points), 0)) as percent
      from public.student_subjects ss join public.subjects sub on sub.id = ss.subject_id
      left join public.units u on u.subject_id = sub.id left join public.topics t on t.unit_id = u.id
      left join public.topic_progress p on p.topic_id = t.id and p.user_id = ss.user_id
      where ss.user_id = (select auth.uid()) group by sub.id) x),
    'weak_topics', (select coalesce(jsonb_agg(x), '[]') from (
      select t.id, t.name, u.subject_id, round(100 * p.points / nullif(p.max_points, 0)) as percent, p.last_practised_at
      from public.topic_progress p join public.topics t on t.id = p.topic_id join public.units u on u.id = t.unit_id
      where p.user_id = (select auth.uid()) and p.answered >= 3 and p.points < 0.6 * p.max_points
      order by p.points / p.max_points limit 5) x),
    'assignments', (select coalesce(jsonb_agg(x), '[]') from (
      select a.id, a.title, a.due_at, c.name as class_name from public.assignments a
      join public.classes c on c.id = a.class_id
      join public.class_members m on m.class_id = c.id and m.student_id = (select auth.uid())
      where a.is_published and not exists (select 1 from public.assignment_submissions s
        where s.assignment_id = a.id and s.student_id = (select auth.uid()))
      order by a.due_at nulls last limit 5) x),
    'totals', (select jsonb_build_object(
      'conversations', (select count(*) from public.learning_sessions where user_id = (select auth.uid())),
      'quizzes', (select count(*) from public.quiz_attempts where user_id = (select auth.uid()) and status = 'graded'),
      'questions', (select coalesce(sum(answered), 0) from public.topic_progress where user_id = (select auth.uid())))));
$$;

grant execute on function
  public.start_attempt(uuid, uuid), public.submit_attempt(uuid, jsonb), public.get_attempt(uuid),
  public.grade_answer(uuid, uuid, numeric, text), public.create_practice(uuid, uuid, int, int),
  public.save_question(jsonb), public.import_questions(uuid, text, jsonb), public.save_quiz(uuid, uuid, text, text, int, uuid[]),
  public.join_class(text), public.submit_assignment(uuid, text), public.review_submission(uuid, numeric, text),
  public.class_report(uuid), public.assignment_submissions_list(uuid),
  public.report_content(text, bigint, uuid), public.resolve_report(uuid, text), public.student_dashboard()
  to authenticated;
grant execute on function public.record_ai_grades(uuid, jsonb) to service_role;
