-- The tutor always helps. Three writing models stand behind each other, a model that refuses gets
-- a rest instead of being asked again and again, and when none is free the student gets matching
-- entries from the question bank.

-- Models ----------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['public.ai_models', 'private.ai_presets'] loop
    execute format('alter table %s drop constraint ai_models_slot_check', t);
    execute format('alter table %s add constraint ai_models_slot_check check (slot in '
      '(''default'', ''advanced'', ''backup'', ''spare'', ''vision'', ''speech'', ''speech_backup'', ''embedding''))', t);
  end loop;
end $$;

insert into private.ai_presets (preset, slot, provider, model, input_usd, cached_usd, output_usd,
  max_input_tokens, max_output_tokens, min_similarity, is_enabled) values
  -- Every model of the free plan has limits of its own, so a third one means a third more answers.
  -- Checked on 23 December 2026: https://console.groq.com/docs/rate-limits
  ('groq', 'spare', 'compatible', 'qwen/qwen3.8-27b', 0, 0, 0, 3900, 3500, 0, true),
  ('openai', 'spare', 'openai', 'gpt-6-luna', 0.10, 0.01, 0.50, 0, 4000, 0, false);
insert into public.ai_models (slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled)
  select slot, provider, model, input_usd, cached_usd, output_usd,
    max_input_tokens, max_output_tokens, min_similarity, is_enabled
  from private.ai_presets
  where slot = 'spare' and preset = case
    when exists (select 1 from public.ai_models where slot = 'default' and provider = 'openai') then 'openai' else 'groq' end;

-- A model whose limit has been reached, or that is down, is left alone until this time.
create table private.ai_rests (
  provider text not null,
  model text not null,
  until timestamptz not null,
  reason text not null,
  primary key (provider, model)
);
alter table private.ai_rests enable row level security;

create function public.rest_ai_model(p_provider text, p_model text, p_seconds int, p_reason text)
returns void language sql security definer set search_path = '' as $$
  insert into private.ai_rests (provider, model, until, reason)
  values (p_provider, p_model, now() + make_interval(secs => least(greatest(p_seconds, 1), 21600)), left(p_reason, 40))
  on conflict (provider, model) do update set until = excluded.until, reason = excluded.reason;
$$;
grant execute on function public.rest_ai_model(text, text, int, text) to service_role;

-- Problems of the service, which are not the student's fault.
create function private.is_service_failure(p_error text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_error ~ '^(no_key|network|timeout|stream_ended|provider_failed|http_(400|401|403|404|408|429|5[0-9]{2}))$', false);
$$;

-- What the AI has cost in each month. The budget is checked before a request that costs money, and
-- adding up all requests of the month for that would become slower with every one of them.
create table private.ai_spending (
  month date primary key,
  usd numeric not null
);
alter table private.ai_spending enable row level security;
create function private.month_of(p_at timestamptz) returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', p_at at time zone 'Asia/Kolkata')::date;
$$;
insert into private.ai_spending (month, usd)
  select private.month_of(created_at), sum(cost_usd) from public.ai_requests group by 1;
-- Once for each statement, so that many requests at once need only one change. Requests are never
-- deleted: those of a deleted account stay without a name.
create function private.count_spending() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into private.ai_spending as s (month, usd)
      select private.month_of(created_at), sum(cost_usd) from now_there where cost_usd <> 0 group by 1
      on conflict (month) do update set usd = s.usd + excluded.usd;
  else
    insert into private.ai_spending as s (month, usd)
      select private.month_of(n.created_at), sum(n.cost_usd - b.cost_usd) from now_there n join before b on b.id = n.id
        where n.cost_usd <> b.cost_usd group by 1
      on conflict (month) do update set usd = s.usd + excluded.usd;
  end if;
  return null;
end;
$$;
create trigger count_new_spending after insert on public.ai_requests
  referencing new table as now_there for each statement execute function private.count_spending();
create trigger count_changed_spending after update on public.ai_requests
  referencing old table as before new table as now_there for each statement execute function private.count_spending();

drop function public.begin_ai_request(uuid, text, text, text, int);
-- p_skip holds the slots that have already refused this request.
create function public.begin_ai_request(p_user uuid, p_key text, p_purpose text, p_slot text, p_input int,
  p_skip text[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  l public.ai_limits;
  m public.ai_models;
  used record;
  spoken record;
  spent numeric;
  estimate numeric;
  new_id bigint;
  chain text[];
  rest record;
  today timestamptz := date_trunc('day', now(), 'Asia/Kolkata');
  own_limit int;
begin
  -- The requests of one person are counted one after the other.
  perform pg_advisory_xact_lock(724001, hashtext(p_user::text));
  -- Staff need no study profile, for example to process documents.
  if not exists (select 1 from public.profiles p where p.id = p_user and p.status = 'active'
      and (p.onboarded_at is not null
        or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role::text in ('reviewer', 'admin')))) then
    return jsonb_build_object('error', 'account');
  end if;
  select * into l from public.ai_limits;
  if not l.is_enabled then return jsonb_build_object('error', 'disabled'); end if;
  if p_purpose = any (l.paused) then return jsonb_build_object('error', 'paused'); end if;
  select per_day into own_limit from public.ai_allowances where user_id = p_user;
  if own_limit = 0 then return jsonb_build_object('error', 'blocked'); end if;
  if own_limit is not null then
    l.per_day := own_limit;
    l.per_month := greatest(l.per_month, own_limit * 31);
  end if;
  if exists (select 1 from public.ai_requests where user_id = p_user and request_key = p_key) then
    return jsonb_build_object('error', 'duplicate');
  end if;

  -- A failed request gives the daily request back. When the student's own input was the reason, it
  -- still used the AI service, so a day has room for only a certain number of those.
  select count(*) filter (where created_at > now() - interval '1 minute' and not private.is_service_failure(error_code)) as minute,
         min(created_at) filter (where created_at > now() - interval '1 minute' and not private.is_service_failure(error_code)) as oldest,
         count(*) filter (where created_at >= today and status <> 'failed') as day,
         count(*) filter (where created_at >= today and status = 'failed' and not private.is_service_failure(error_code)) as failures,
         count(*) filter (where created_at >= today and status <> 'failed' and slot = 'advanced') as advanced,
         count(*) filter (where status <> 'failed') as month
    into used from public.ai_requests
    where user_id = p_user and is_counted and created_at >= date_trunc('month', now(), 'Asia/Kolkata') - interval '1 minute';
  -- Summaries of notices are the work of a reviewer, not their studies.
  if p_purpose = 'news' and (select count(*) from public.ai_requests
      where user_id = p_user and purpose = 'news' and created_at >= today) >= 100 then
    return jsonb_build_object('error', 'day');
  end if;
  -- A spoken question becomes a written one, which is counted then. So recordings have limits of
  -- their own: 6 in a minute, 60 a day and 20 minutes of speech a day.
  if p_purpose = 'voice' then
    select count(*) filter (where created_at > now() - interval '1 minute') as minute,
           count(*) filter (where created_at >= today) as day,
           coalesce(sum(audio_seconds) filter (where created_at >= today), 0) as seconds
      into spoken from public.ai_requests
      where user_id = p_user and purpose = 'voice' and created_at >= today - interval '1 minute'
        and not private.is_service_failure(error_code);
    if spoken.minute >= 6 then return jsonb_build_object('error', 'minute', 'wait', 60); end if;
    if spoken.day >= 60 or spoken.seconds >= 1200 then return jsonb_build_object('error', 'spoken'); end if;
  end if;
  if p_purpose not in ('search', 'summary', 'ingest', 'paper', 'news', 'voice') then
    if used.minute >= l.per_minute then
      return jsonb_build_object('error', 'minute', 'wait', ceil(61 - extract(epoch from now() - used.oldest)));
    end if;
    if used.day >= l.per_day then return jsonb_build_object('error', 'day'); end if;
    if used.failures >= greatest(l.per_day, 10) then return jsonb_build_object('error', 'failures'); end if;
    if used.month >= l.per_month then return jsonb_build_object('error', 'month'); end if;
  end if;

  -- The wanted model comes first, then the others that can do the same work. A test by an
  -- administrator is about one model only, even while it rests.
  chain := case
    when p_purpose = 'test' then array[p_slot]
    when p_slot = 'advanced' and used.advanced < l.advanced_per_day then array['advanced', 'default', 'backup', 'spare']
    when p_slot in ('default', 'advanced') then array['default', 'backup', 'spare']
    when p_slot = 'speech' then array['speech', 'speech_backup']
    when p_slot = 'vision' and not exists (select 1 from public.ai_models where slot = 'vision' and is_enabled) then array['default']
    else array[p_slot] end;
  select x.* into m from unnest(chain) with ordinality c (slot, place)
    join public.ai_models x on x.slot = c.slot
    where x.is_enabled and x.slot <> all (p_skip)
      and (p_purpose = 'test' or not exists (
        select 1 from private.ai_rests r where r.provider = x.provider and r.model = x.model and r.until > now()))
    order by c.place limit 1;
  if m.slot is null then
    select r.until, r.reason into rest from public.ai_models x
      join private.ai_rests r on r.provider = x.provider and r.model = x.model and r.until > now()
      where x.slot = any (chain) and x.is_enabled order by r.until limit 1;
    if rest.until is null and cardinality(p_skip) = 0 then return jsonb_build_object('error', 'disabled'); end if;
    return jsonb_build_object('error', 'busy', 'reason', rest.reason,
      'wait', ceil(extract(epoch from rest.until - now())));
  end if;

  -- Longer input than the model takes is shortened before it is sent.
  estimate := (least(p_input, coalesce(nullif(m.max_input_tokens, 0), p_input)) * m.input_usd
    + m.max_output_tokens * m.output_usd) / 1000000;
  -- For speech the input is its length in seconds, and the price is for an hour of it.
  if m.slot like 'speech%' then estimate := p_input * m.input_usd / 3600; end if;
  -- A free model may answer even when the money for this month has been used. Requests that cost
  -- something wait for each other for a moment, so that together they cannot exceed the budget.
  if estimate > 0 then
    perform pg_advisory_xact_lock(724001);
    select usd into spent from private.ai_spending where month = private.month_of(now());
    if coalesce(spent, 0) + estimate > l.monthly_budget_usd then return jsonb_build_object('error', 'budget'); end if;
  end if;

  insert into public.ai_requests (user_id, request_key, purpose, slot, provider, model, cost_usd)
  values (p_user, p_key, p_purpose, m.slot, m.provider, m.model, estimate) returning id into new_id;
  return jsonb_build_object('id', new_id, 'model', to_jsonb(m));
end;
$$;

drop function public.finish_ai_request(bigint, text, text, int, int, int, numeric, int);
create function public.finish_ai_request(p_id bigint, p_status text, p_error text, p_input int, p_cached int,
  p_output int, p_cost numeric, p_latency int, p_seconds numeric default 0)
returns void language plpgsql security definer set search_path = '' as $$
declare done public.ai_requests;
begin
  update public.ai_requests set status = p_status, error_code = p_error,
    -- A failed request gives its key back, so the same action can be tried again.
    request_key = case when p_status = 'failed' then request_key || ':failed:' || id else request_key end, input_tokens = p_input,
    cached_tokens = p_cached, output_tokens = p_output, cost_usd = p_cost, latency_ms = p_latency,
    audio_seconds = greatest(p_seconds, 0)
  where id = p_id and status = 'started' returning * into done;
  -- A model that answers, for example in a test after its key was added, is available again.
  if p_status = 'ok' then
    delete from private.ai_rests where provider = done.provider and model = done.model;
  end if;
end;
$$;
grant execute on function public.begin_ai_request(uuid, text, text, text, int, text[]),
  public.finish_ai_request(bigint, text, text, int, int, int, numeric, int, numeric) to service_role;

-- Which models answer right now, for the administrator.
create function public.admin_ai_models() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return (select coalesce(jsonb_agg(jsonb_build_object('slot', m.slot, 'until', r.until, 'reason', r.reason,
      'answers_24h', (select count(*) from public.ai_requests q where q.slot = m.slot
        and q.status in ('ok', 'incomplete') and q.created_at > now() - interval '1 day'))), '[]')
    from public.ai_models m
    left join private.ai_rests r on r.provider = m.provider and r.model = m.model and r.until > now());
end;
$$;
grant execute on function public.admin_ai_models() to authenticated;

-- Answers from the question bank ----------------------------------------------

-- Who wrote an answer: the AI, a ready sentence such as a greeting, or our question bank. With
-- "none", no model was free and the bank had nothing that fits.
alter table public.messages add column origin text check (origin in ('ai', 'template', 'library', 'none'));

drop function public.save_exchange(uuid, uuid, text, text, public.app_language, jsonb, boolean);
create function public.save_exchange(p_user uuid, p_session uuid, p_question text, p_answer text,
  p_language public.app_language, p_citations jsonb, p_incomplete boolean, p_origin text default 'ai')
returns bigint language plpgsql security definer set search_path = '' as $$
declare answer_id bigint;
begin
  if not exists (select 1 from public.learning_sessions where id = p_session and user_id = p_user) then
    raise exception 'Conversation not found.' using errcode = 'P0002';
  end if;
  insert into public.messages (session_id, user_id, role, content, language)
    values (p_session, p_user, 'user', p_question, p_language);
  insert into public.messages (session_id, user_id, role, content, language, citations, is_incomplete, origin)
    values (p_session, p_user, 'assistant', p_answer, p_language, p_citations, p_incomplete, p_origin) returning id into answer_id;
  update public.learning_sessions
    set updated_at = now(),
        title = case when title = 'New conversation' then left(regexp_replace(trim(p_question), '\s+', ' ', 'g'), 80) else title end
    where id = p_session;
  return answer_id;
end;
$$;

-- The question behind the last reply of a conversation, if the AI still has to answer it.
create function public.open_question(p_user uuid, p_session uuid, p_message bigint)
returns text language sql stable security definer set search_path = '' as $$
  select q.content from public.messages a
    cross join lateral (select m.role, m.content from public.messages m
      where m.session_id = a.session_id and m.id < a.id order by m.id desc limit 1) q
    where a.id = p_message and a.session_id = p_session and a.user_id = p_user
      and a.origin in ('library', 'none') and q.role = 'user'
      and not exists (select 1 from public.messages n where n.session_id = a.session_id and n.id > a.id);
$$;
-- The full answer takes the place of the reply from the question bank.
create function public.replace_answer(p_user uuid, p_message bigint, p_answer text,
  p_language public.app_language, p_citations jsonb, p_incomplete boolean)
returns bigint language plpgsql security definer set search_path = '' as $$
begin
  update public.messages set content = p_answer, language = p_language, citations = p_citations,
      is_incomplete = p_incomplete, origin = 'ai'
    where id = p_message and user_id = p_user and origin in ('library', 'none');
  if not found then raise exception 'This question has been answered already.' using errcode = 'P0002'; end if;
  return p_message;
end;
$$;
grant execute on function public.save_exchange(uuid, uuid, text, text, public.app_language, jsonb, boolean, text),
  public.open_question(uuid, uuid, bigint),
  public.replace_answer(uuid, bigint, text, public.app_language, jsonb, boolean) to service_role;

-- Words are reduced to their stem, so "sorting" finds "sort".
alter table public.important_questions add column fts tsvector generated always as (
  setweight(to_tsvector('english', topic || ' ' || prompt), 'A') || setweight(to_tsvector('english', answer), 'C')) stored;
create index important_questions_fts_idx on public.important_questions using gin (fts);

-- The entries of the question bank that fit a question best. Rare words say more about a question
-- than common ones, so they weigh more, and entries that share too little are left out: no answer is
-- better than one about something else. Words that are nowhere in the bank count too, unless the
-- question mixes in Bengali or Hindi words (p_mixed).
create function public.library_search(p_subject uuid, p_query text, p_mixed boolean default false, p_limit int default 3)
returns jsonb language sql stable security definer set search_path = '' as $$
  with words as (
    select quote_literal(w) as w, ln((select count(*) + 1 from public.important_questions)::numeric
      / (1 + (select count(*) from public.important_questions q where q.fts @@ quote_literal(w)::tsquery))) as weight,
      exists (select 1 from public.important_questions q where q.fts @@ quote_literal(w)::tsquery) as known
    from unnest(tsvector_to_array(to_tsvector('english', left(p_query, 1500)))) w
    where char_length(w) > 1 and w <> all (tsvector_to_array(to_tsvector('english',
      'explain explanation describe define definition give example simple simply small short brief note write tell
       please help understand mean meaning detail step work question mark answer solve find state discuss list name
       main important use make show want need know teach exam topic problem thing way one two difference differentiate
       distinguish compare comparison versus vs prepare draw outline derive calculate compute prove good best many much
       like get let say come go take become question type kind different various student')))
  ),
  counted as (select w, weight from words where known or not p_mixed),
  found as (
    select q.id, q.set_id, q.topic, q.marks, q.prompt, q.answer,
      sum(c.weight * case when q.fts @@ (c.w || ':A')::tsquery then 1 else 0.4 end) / (select sum(weight) from counted) as share
    from counted c join public.important_questions q on q.fts @@ c.w::tsquery
    group by q.id
  )
  select coalesce(jsonb_agg(to_jsonb(x) - 'rank' order by x.rank desc), '[]') from (
    select f.topic, f.marks, f.prompt, f.answer, s.title, s.verification = 'verified' as checked,
      f.share + case when o.set_id is null then 0 else 0.15 end as rank
    from found f join public.question_sets s on s.id = f.set_id
    left join public.subject_question_sets o on o.set_id = f.set_id and o.subject_id = p_subject
    where f.share >= 0.5
    order by rank desc, f.marks, f.id limit least(greatest(p_limit, 1), 10)) x;
$$;
grant execute on function public.library_search(uuid, text, boolean, int) to service_role;

-- The tutor's view of a conversation. An answer from the question bank is only mentioned, and the
-- web address of the paper lets the tutor point to its ready questions.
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
    'subject', (select jsonb_build_object('name', x.name, 'code', x.code, 'semester', x.semester,
        'university', un.short_name, 'version', v.label, 'verified', v.verification = 'verified',
        'page', case when p.slug is not null and exists (select 1 from public.subject_question_sets l where l.subject_id = x.id)
          then p.slug || '/' || v.from_year || '/' || x.code end,
        'units', (select coalesce(jsonb_agg(jsonb_build_object('number', u.number, 'title', u.title, 'content', u.content)
                  order by u.number), '[]') from public.units u where u.subject_id = x.id),
        'topics', case when exists (select 1 from public.units u where u.subject_id = x.id) then '[]'
                  else public.question_topics(x.id) end)
      from public.subjects x join public.syllabus_versions v on v.id = x.syllabus_version_id
      join public.programmes p on p.id = v.programme_id join public.universities un on un.id = p.university_id
      where x.id = s.subject_id),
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
