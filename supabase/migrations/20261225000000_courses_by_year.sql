-- Courses that are taught by the year, such as physiotherapy, and courses with fewer than eight
-- semesters. A syllabus now says how long its course is, and a paper says how its course counts.

drop function public.search_papers(text);
create function public.search_papers(p_query text)
returns table (name text, code text, semester int, slug text, stream text, year int, university text, term_kind text)
language sql stable set search_path = '' as $$
  with wanted as (
    -- The three characters with a special meaning in a pattern are searched for as they are.
    select regexp_replace(left(trim(p_query), 80), '([\\%_])', '\\\1', 'g') as text
  )
  select s.name, s.code, s.semester, p.slug, p.short_name, v.from_year, u.short_name, p.term_kind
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

-- As before, and with the way in which the course counts.
create or replace function public.exam_paper(p_stream text, p_year int, p_code text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', s.id, 'code', s.code, 'name', s.name, 'semester', s.semester, 'term_kind', p.term_kind, 'elective_group', s.elective_group,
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

-- Loading -------------------------------------------------------------------------------

-- As before. A course can also bring its length: "terms", and "termKind" for semesters or years.
create or replace function private.load_syllabi(p jsonb) returns void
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
      semesters = coalesce((c.data ->> 'terms')::int, semesters, 8),
      term_kind = coalesce(c.data ->> 'termKind', term_kind) where id = course;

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
