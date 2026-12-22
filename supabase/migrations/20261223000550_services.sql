-- Functions used only by the backend (Edge Functions). No signed-in user can call these.

-- Everything the tutor needs, in one round trip. Learning memory is included only with consent.
create function public.tutor_context(p_user uuid, p_session uuid)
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
    'subject', (select jsonb_build_object('name', x.name, 'code', x.code, 'semester', x.semester,
        'university', un.short_name, 'version', v.label, 'verified', v.verification = 'verified',
        'units', (select coalesce(jsonb_agg(jsonb_build_object('number', u.number, 'title', u.title, 'content', u.content)
                  order by u.number), '[]') from public.units u where u.subject_id = x.id))
      from public.subjects x join public.syllabus_versions v on v.id = x.syllabus_version_id
      join public.programmes p on p.id = v.programme_id join public.universities un on un.id = p.university_id
      where x.id = s.subject_id),
    'summary', (select jsonb_build_object('text', summary, 'covers', covers_message_id)
      from public.learning_summaries where session_id = s.id),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'role', m.role, 'content', m.content) order by m.id), '[]')
      from (select id, role, content from public.messages where session_id = s.id order by id desc limit 8) m),
    'waiting', (select count(*) from public.messages m where m.session_id = s.id and m.id > coalesce(
      (select covers_message_id from public.learning_summaries where session_id = s.id), 0)),
    'has_sources', exists (select 1 from public.academic_resources r
      where r.status = 'approved' and (s.subject_id is null or r.subject_id = s.subject_id)),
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

-- Saves a question and its answer together, so a conversation never holds half an exchange.
create function public.save_exchange(p_user uuid, p_session uuid, p_question text, p_answer text,
  p_language public.app_language, p_citations jsonb, p_incomplete boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
declare answer_id bigint;
begin
  if not exists (select 1 from public.learning_sessions where id = p_session and user_id = p_user) then
    raise exception 'Conversation not found.' using errcode = 'P0002';
  end if;
  insert into public.messages (session_id, user_id, role, content, language)
    values (p_session, p_user, 'user', p_question, p_language);
  insert into public.messages (session_id, user_id, role, content, language, citations, is_incomplete)
    values (p_session, p_user, 'assistant', p_answer, p_language, p_citations, p_incomplete) returning id into answer_id;
  update public.learning_sessions
    set updated_at = now(),
        title = case when title = 'New conversation' then left(regexp_replace(trim(p_question), '\s+', ' ', 'g'), 80) else title end
    where id = p_session;
  return answer_id;
end;
$$;

-- Saves AI-written questions, and optionally a quiz made from them.
create function public.save_generated_questions(p_user uuid, p_subject uuid, p_topic uuid, p_difficulty int,
  p_questions jsonb, p_quiz jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  q record;
  new_id uuid;
  ids uuid[] := '{}';
  quiz uuid;
begin
  if p_topic is not null and not exists (select 1 from public.topics t join public.units u on u.id = t.unit_id
      where t.id = p_topic and u.subject_id = p_subject) then
    raise exception 'That topic is not part of this subject.' using errcode = '22023';
  end if;
  for q in select * from jsonb_to_recordset(p_questions) as x(kind public.question_kind, prompt text, options jsonb,
      correct_option int, hint text, model_answer text, explanation text, points int, topic_id uuid) loop
    insert into public.questions (subject_id, topic_id, kind, difficulty, prompt, options, hint, points, origin, owner_id)
    values (p_subject, coalesce(p_topic, q.topic_id), q.kind, p_difficulty, q.prompt, q.options, q.hint, q.points, 'ai', p_user)
    returning id into new_id;
    insert into public.question_answers (question_id, correct_option, model_answer, explanation)
    values (new_id, q.correct_option, q.model_answer, q.explanation);
    ids := ids || new_id;
  end loop;
  if p_quiz is not null then
    insert into public.quizzes (owner_id, subject_id, title, kind, time_limit_minutes)
    values (p_user, p_subject, p_quiz ->> 'title', p_quiz ->> 'kind', (p_quiz ->> 'minutes')::int) returning id into quiz;
    insert into public.quiz_questions (quiz_id, question_id, position)
      select quiz, u.id, u.ord from unnest(ids) with ordinality as u(id, ord);
  end if;
  return jsonb_build_object('question_ids', to_jsonb(ids), 'quiz_id', quiz);
end;
$$;

-- Document processing ---------------------------------------------------------

-- Takes the next piece of work. The lock stops two workers from processing the same document.
create function public.claim_ingestion(p_resource uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.ingestion_jobs;
begin
  select * into j from public.ingestion_jobs
    where step <> 'done' and (p_resource is null or resource_id = p_resource)
      and (locked_until is null or locked_until < now()) and attempts < 5
    order by updated_at for update skip locked limit 1;
  if j.resource_id is null then return null; end if;
  update public.ingestion_jobs set locked_until = now() + interval '3 minutes' where resource_id = j.resource_id;
  return jsonb_build_object('resource_id', j.resource_id, 'step', j.step);
end;
$$;

create function public.save_chunks(p_resource uuid, p_chunks jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.document_chunks where resource_id = p_resource;
  insert into public.document_chunks (resource_id, position, page, content)
    select p_resource, x.position, x.page, x.content
    from jsonb_to_recordset(p_chunks) as x(position int, page int, content text);
  update public.ingestion_jobs set step = 'embed', attempts = 0, last_error = null, locked_until = null,
    total_count = jsonb_array_length(p_chunks), done_count = 0, updated_at = now() where resource_id = p_resource;
end;
$$;

create function public.save_embeddings(p_resource uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare left_over int;
begin
  -- Matching on the text as well means a vector is never stored for text that was edited meanwhile.
  update public.document_chunks c set embedding = x.embedding::extensions.vector(1536)
    from jsonb_to_recordset(p_items) as x(id uuid, content text, embedding text)
    where c.id = x.id and c.resource_id = p_resource and c.content = x.content;
  select count(*) into left_over from public.document_chunks where resource_id = p_resource and embedding is null;
  update public.ingestion_jobs set attempts = 0, last_error = null, locked_until = null, updated_at = now(),
    done_count = total_count - left_over, step = case when left_over = 0 then 'done' else 'embed' end
    where resource_id = p_resource;
  if left_over = 0 then
    update public.academic_resources set status = 'review' where id = p_resource and status in ('processing', 'failed');
  end if;
end;
$$;

create function public.fail_ingestion(p_resource uuid, p_error text)
returns void language plpgsql security definer set search_path = '' as $$
declare tries int;
begin
  update public.ingestion_jobs set attempts = attempts + 1, last_error = left(p_error, 300), locked_until = null,
    updated_at = now() where resource_id = p_resource returning attempts into tries;
  if tries >= 5 then
    update public.academic_resources set status = 'failed' where id = p_resource;
  end if;
end;
$$;

create function public.retry_ingestion(p_resource uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  update public.ingestion_jobs set attempts = 0, last_error = null, locked_until = null, updated_at = now()
    where resource_id = p_resource and step <> 'done';
  update public.academic_resources set status = 'processing' where id = p_resource and status = 'failed';
end;
$$;

-- Stops the only administrator from deleting their account and locking everyone out.
create function public.can_delete_account(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.user_roles where user_id = p_user and role = 'admin')
    or (select count(*) from public.user_roles where role = 'admin') > 1;
$$;

grant execute on function public.tutor_context(uuid, uuid),
  public.save_exchange(uuid, uuid, text, text, public.app_language, jsonb, boolean),
  public.save_generated_questions(uuid, uuid, uuid, int, jsonb, jsonb),
  public.claim_ingestion(uuid), public.save_chunks(uuid, jsonb), public.save_embeddings(uuid, jsonb),
  public.fail_ingestion(uuid, text), public.can_delete_account(uuid) to service_role;
grant execute on function public.retry_ingestion(uuid) to authenticated;
