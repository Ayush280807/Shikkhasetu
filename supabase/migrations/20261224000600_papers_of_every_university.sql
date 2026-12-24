-- The syllabi and questions of universities other than MAKAUT: what a paper contains, which
-- university it belongs to, and how its examination is built. The records follow in the next files.

-- Official documents often print the marks of an examination but not its length.
create or replace function private.is_exam_pattern(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or coalesce(jsonb_typeof(p) = 'object' and p - array['marks', 'minutes', 'groups', 'source_url'] = '{}'
    and p @@ '$.marks >= 1 && $.marks <= 1000'
    and (not p ? 'minutes' or p @@ '$.minutes >= 10 && $.minutes <= 600')
    and p ->> 'source_url' ~ '^https://\S+$' and char_length(p ->> 'source_url') <= 500
    and case when jsonb_typeof(p -> 'groups') = 'array' then jsonb_array_length(p -> 'groups') between 1 and 10
      and jsonb_array_length(p -> 'groups') = (select count(*) from jsonb_path_query(p, '$.groups[*] ? (
        @.name like_regex "^[^<>]{1,40}$" && @.marks > 0 && @.marks <= 200 && @.ask >= 1 && @.ask <= 100
        && @.answer >= 1 && @.answer <= @.ask)')) end, false);
$$;

-- Visitors ------------------------------------------------------------------------------

-- Titles and topics are facts from public documents, so everyone may read them. The longer text of
-- a unit stays with the people who are signed in. Only administrators write in these tables.
create policy "Visitors read" on public.units for select to anon using (true);
create policy "Visitors read" on public.topics for select to anon using (true);
grant select (id, subject_id, number, title, hours) on public.units to anon;
grant select (id, unit_id, name, position) on public.topics to anon;

-- Many universities teach a paper with the same name, so the list also says which one it is.
drop function public.search_papers(text);
create function public.search_papers(p_query text)
returns table (name text, code text, semester int, slug text, stream text, year int, university text)
language sql stable set search_path = '' as $$
  with wanted as (
    -- The three characters with a special meaning in a pattern are searched for as they are.
    select regexp_replace(left(trim(p_query), 80), '([\\%_])', '\\\1', 'g') as text
  )
  select s.name, s.code, s.semester, p.slug, p.short_name, v.from_year, u.short_name
  from wanted w
  join public.subjects s on s.name ilike '%' || w.text || '%' or s.code ilike w.text || '%'
  join public.syllabus_versions v on v.id = s.syllabus_version_id
  join public.programmes p on p.id = v.programme_id
  join public.universities u on u.id = p.university_id
  where char_length(w.text) >= 2 and p.slug is not null and s.is_active and p.is_active
  order by s.name not ilike w.text || '%', s.name, u.short_name, p.short_name, v.from_year desc, p.slug
  limit 60;
$$;
revoke all on function public.search_papers(text) from public;
grant execute on function public.search_papers(text) to anon, authenticated, service_role;

-- A paper with its units, topics and questions. Some codes contain a slash or a dot, which would
-- mean something else in an address, so there both are written as a hyphen.
--
-- Search engines should list a shared paper only once, so a paper says where it is at home: in the
-- first course of the same university with the same paper. Two papers with different units are two
-- papers, even if their code and name are the same.
create or replace function public.exam_paper(p_stream text, p_year int, p_code text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'code', s.code, 'name', s.name, 'semester', s.semester, 'elective_group', s.elective_group,
    'stream', p.short_name, 'programme', concat_ws(', ', p.degree, nullif(p.branch, '')),
    'university', (select jsonb_build_object('name', u.name, 'short_name', u.short_name, 'slug', u.slug)
      from public.universities u where u.id = p.university_id),
    'version', jsonb_build_object('label', v.label, 'source_url', v.source_url, 'from_year', v.from_year,
      'to_year', v.to_year, 'checked', v.verification in ('verified', 'approved'), 'pattern', v.exam_pattern),
    'home', (
      select p2.slug || '/' || v2.from_year
      from public.subjects s2
      join public.syllabus_versions v2 on v2.id = s2.syllabus_version_id
      join public.programmes p2 on p2.id = v2.programme_id
      cross join lateral (select array(select title from public.units where subject_id = s2.id order by number) as theirs,
        array(select title from public.units where subject_id = s.id order by number) as ours) n
      where s2.code = s.code and s2.name = s.name and s2.is_active and p2.is_active and p2.slug is not null
        and p2.university_id = p.university_id
        and (n.theirs = n.ours or n.theirs = '{}' or n.ours = '{}')
        and array(select set_id from public.subject_question_sets where subject_id = s2.id order by set_id)
          = array(select set_id from public.subject_question_sets where subject_id = s.id order by set_id)
      order by p2.area, p2.branch, v2.from_year, p2.slug
      limit 1),
    'units', (
      select coalesce(jsonb_agg(jsonb_build_object('number', n.number, 'title', n.title, 'hours', n.hours,
        'topics', (select coalesce(jsonb_agg(t.name order by t.position, t.name), '[]')
          from public.topics t where t.unit_id = n.id)) order by n.number), '[]')
      from public.units n where n.subject_id = s.id),
    'sets', (
      select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title,
        'checked', q.verification = 'verified') order by l.position), '[]')
      from public.subject_question_sets l join public.question_sets q on q.id = l.set_id
      where l.subject_id = s.id),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'marks', i.marks, 'topic', i.topic,
        'prompt', i.prompt, 'answer', i.answer, 'is_core', i.is_core)
        order by i.marks, l.position, i.position), '[]')
      from public.subject_question_sets l join public.important_questions i on i.set_id = l.set_id
      where l.subject_id = s.id))
  from public.subjects s
  join public.syllabus_versions v on v.id = s.syllabus_version_id
  join public.programmes p on p.id = v.programme_id
  where p.slug = p_stream and v.from_year = p_year and translate(s.code, '/.', '--') = translate(p_code, '/.', '--')
    and s.is_active and p.is_active
  limit 1;
$$;

-- The tutor sees the topics of a unit where its text has not been added, and links to the page of the
-- paper with the code as addresses write it. The rest is as before.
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
          then p.slug || '/' || v.from_year || '/' || translate(x.code, '/.', '--') end,
        'units', (select coalesce(jsonb_agg(jsonb_build_object('number', u.number, 'title', u.title,
                    'content', coalesce(nullif(u.content, ''), (select string_agg(t.name, '; ' order by t.position)
                      from public.topics t where t.unit_id = u.id), ''))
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

-- Loading -------------------------------------------------------------------------------

-- Both functions are only for migrations. No role of the website can call them.
create function private.load_question_sets(p jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.question_sets (slug, title)
    select x.slug, x.title from jsonb_to_recordset(p) as x(slug text, title text);
  insert into public.important_questions (set_id, position, marks, topic, prompt, answer, is_core)
    select s.id, q.position, (q.value ->> 'marks')::int, q.value ->> 'topic', q.value ->> 'prompt',
      q.value ->> 'answer', (q.value ->> 'core')::boolean
    from jsonb_array_elements(p) x
    join public.question_sets s on s.slug = x.value ->> 'slug'
    cross join lateral jsonb_array_elements(x.value -> 'questions') with ordinality as q(value, position);
end;
$$;

-- One syllabus can belong to two degrees, such as the B.A. and the B.Sc. in Geography. Each of them
-- gets its own copy, so that one can change later without the other.
create function private.load_syllabi(p jsonb) returns void
language plpgsql set search_path = '' as $$
declare
  uni uuid;
  c record;
  course uuid;
  version uuid;
begin
  select id into strict uni from public.universities where directory_code = p ->> 'university';
  for c in
    select x.value as data, g.value ->> 'degree' as degree, g.value ->> 'branch' as branch, g.value ->> 'slug' as slug
    from jsonb_array_elements(p -> 'courses') with ordinality x(value, position)
    cross join lateral jsonb_array_elements(x.value -> 'programmes') with ordinality g(value, position)
    order by x.position, g.position
  loop
    select id into course from public.programmes
      where university_id = uni and degree = c.degree and branch = c.branch;
    if course is null then
      -- A course that is missing by mistake must not appear twice under two spellings.
      if not (c.data ->> 'isNew')::boolean then
        raise exception 'The course % % is not in the list.', c.degree, c.branch;
      end if;
      insert into public.programmes (university_id, degree, branch, semesters, source_name, source_url, source_checked_on, notes)
        values (uni, c.degree, c.branch, 8, 'Syllabus published by the university', c.data ->> 'source', (c.data ->> 'day')::date,
          'The university has published a syllabus for this course. No college reported it to the national directory.')
        returning id into course;
    end if;
    update public.programmes set slug = c.slug, short_name = c.data ->> 'short', area = c.data ->> 'area',
      semesters = coalesce(semesters, 8) where id = course;

    insert into public.syllabus_versions (programme_id, label, from_year, to_year, source_url, source_name,
        source_checked_on, source_status, regulation, notes, exam_pattern)
      values (course, c.data ->> 'label', (c.data ->> 'from')::int, (c.data ->> 'to')::int, c.data ->> 'source',
        'Syllabus published by the university', (c.data ->> 'day')::date, 'Read from the official document',
        c.data ->> 'regulation', c.data ->> 'notes', nullif(c.data -> 'pattern', 'null'))
      returning id into version;
    insert into public.subjects (syllabus_version_id, semester, code, name, elective_group, notes)
      select version, x.semester, x.code, x.name, x."group",
        case when x.source <> c.data ->> 'source' then 'Official document: ' || x.source else '' end
      from jsonb_to_recordset(c.data -> 'papers') as x(semester int, code text, name text, "group" text, source text);
    insert into public.subject_question_sets (subject_id, set_id, position)
      select s.id, q.id, e.position
      from jsonb_array_elements(c.data -> 'papers') x
      join public.subjects s on s.syllabus_version_id = version and s.code = x.value ->> 'code'
      cross join lateral jsonb_array_elements_text(x.value -> 'sets') with ordinality as e(slug, position)
      -- A set that does not exist stops everything here, because the column cannot be empty.
      left join public.question_sets q on q.slug = e.slug;
    insert into public.units (subject_id, number, title, hours)
      select s.id, (n.value ->> 0)::int, n.value ->> 1, (n.value ->> 2)::int
      from jsonb_array_elements(c.data -> 'papers') x
      join public.subjects s on s.syllabus_version_id = version and s.code = x.value ->> 'code'
      cross join lateral jsonb_array_elements(x.value -> 'units') as n;
    insert into public.topics (unit_id, name, position)
      select u.id, t.name, t.position
      from jsonb_array_elements(c.data -> 'papers') x
      join public.subjects s on s.syllabus_version_id = version and s.code = x.value ->> 'code'
      cross join lateral jsonb_array_elements(x.value -> 'units') as n
      join public.units u on u.subject_id = s.id and u.number = (n.value ->> 0)::int
      cross join lateral jsonb_array_elements_text(n.value -> 3) with ordinality as t(name, position);
  end loop;
end;
$$;
revoke all on function private.load_question_sets(jsonb), private.load_syllabi(jsonb) from public, anon, authenticated, service_role;
