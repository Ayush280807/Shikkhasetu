-- Imports of academic records from CSV or JSON files.
--
-- A file is first tried out: every line is written with all rules of the database, and then
-- everything is taken back. The administrator sees what would be added or changed and which lines
-- have problems, and only then applies it. An import can be undone.

create table public.imports (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('universities', 'colleges', 'courses', 'college_courses', 'syllabi', 'papers', 'units', 'topics', 'rules')),
  file_name text not null default '' check (char_length(file_name) <= 200),
  source_name text not null check (char_length(source_name) between 2 and 200),
  source_url text not null check (source_url ~ '^https?://'),
  status text not null default 'preview' check (status in ('preview', 'applied', 'undone')),
  counts jsonb not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.imports (created_by);
create index on public.imports (created_at desc);
create table public.import_rows (
  import_id uuid not null references public.imports (id) on delete cascade,
  line int not null,
  input jsonb not null,
  -- add, update, same (nothing to do), protected (would change a checked record) or problem
  action text,
  problem text not null default '',
  target_id uuid,
  record jsonb,
  before jsonb,
  primary key (import_id, line)
);
create index on public.import_rows (import_id, action, line);

alter table public.imports enable row level security;
alter table public.import_rows enable row level security;
revoke all on public.imports, public.import_rows from anon, authenticated;
grant select on public.imports, public.import_rows to authenticated;
grant all on public.imports, public.import_rows to service_role;
create policy "Admins read" on public.imports for select to authenticated using ((select private.has_role('admin')));
create policy "Admins read" on public.import_rows for select to authenticated using ((select private.has_role('admin')));

-- An import is one entry in the activity log. Its lines hold every single change.
create or replace function private.audit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  row_data jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  -- What students add for themselves is private and does not belong in the log.
  if (select auth.uid()) is not null and coalesce(current_setting('shikkhasetu.import', true), '') = ''
      and (tg_table_name <> 'subjects' or row_data ->> 'owner_id' is null) then
    perform private.log_activity(tg_table_name || '.' || lower(tg_op), tg_table_name,
      coalesce(row_data ->> 'id', row_data ->> 'question_id', row_data ->> 'set_id'),
      jsonb_strip_nulls(jsonb_build_object('name', left(coalesce(row_data ->> 'name', row_data ->> 'title',
        row_data ->> 'label', row_data ->> 'prompt', row_data ->> 'rule'), 200))));
  end if;
  return null;
end;
$$;

create function private.find_university(p text) returns uuid
language sql stable set search_path = '' as $$
  select id from public.universities where p in (directory_code, short_name, name) or lower(name) = lower(p) or lower(short_name) = lower(p) limit 1;
$$;
create function private.find_course(r jsonb) returns uuid
language sql stable set search_path = '' as $$
  select id from public.programmes where university_id = private.find_university(r ->> 'university')
    and lower(degree) = lower(r ->> 'degree') and lower(branch) = lower(coalesce(r ->> 'branch', ''));
$$;
create function private.find_syllabus(r jsonb, p_field text default 'syllabus') returns uuid
language sql stable set search_path = '' as $$
  select id from public.syllabus_versions where programme_id = private.find_course(r) and lower(label) = lower(r ->> p_field);
$$;
create function private.find_paper(r jsonb) returns uuid
language sql stable set search_path = '' as $$
  select id from public.subjects where syllabus_version_id = private.find_syllabus(r) and lower(code) = lower(r ->> 'paper');
$$;
create function private.must_have(p_id uuid, p_what text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  if p_id is null then raise exception '% was not found. Import it first, or correct the spelling.', p_what using errcode = '22023'; end if;
  return p_id;
end;
$$;

-- What a line means: the table, the values to write, and the record that already exists.
create function private.read_import_line(p_kind text, r jsonb, out in_table text, out record jsonb, out target uuid)
language plpgsql stable set search_path = '' as $$
declare
  pick text[];
  parent jsonb := '{}';
begin
  case p_kind
    when 'universities' then
      in_table := 'universities';
      pick := '{name,short_name,slug,kind,state,district,website,directory_code,founded,notes}';
      select id into target from public.universities u where u.directory_code = r ->> 'directory_code'
        or lower(u.name) = lower(r ->> 'name') or lower(u.short_name) = lower(r ->> 'short_name') limit 1;
    when 'colleges' then
      in_table := 'institutions';
      pick := '{name,kind,management,district,website,directory_code,founded,exam_authority,notes}';
      parent := jsonb_build_object('university_id', private.must_have(private.find_university(r ->> 'university'), 'The university'));
      select id into target from public.institutions i where i.directory_code = r ->> 'directory_code'
        or (i.university_id = (parent ->> 'university_id')::uuid and lower(i.name) = lower(r ->> 'name')
          and lower(i.district) = lower(coalesce(r ->> 'district', ''))) limit 1;
    when 'courses' then
      in_table := 'programmes';
      pick := '{degree,branch,code,semesters,short_name,area,level,term_kind,regulator,notes}';
      parent := jsonb_build_object('university_id', private.must_have(private.find_university(r ->> 'university'), 'The university'));
      target := private.find_course(r);
    when 'college_courses' then
      in_table := 'institution_programmes';
      pick := '{}';
      parent := jsonb_build_object(
        'institution_id', private.must_have((select id from public.institutions i where i.directory_code = r ->> 'college'
          or (i.university_id = private.find_university(r ->> 'university') and lower(i.name) = lower(r ->> 'college')) limit 1), 'The college'),
        'programme_id', private.must_have(private.find_course(r), 'The course'));
      select id into target from public.institution_programmes
        where institution_id = (parent ->> 'institution_id')::uuid and programme_id = (parent ->> 'programme_id')::uuid;
    when 'syllabi' then
      in_table := 'syllabus_versions';
      pick := '{label,official_code,from_year,to_year,regulation,published_on,source_status,notes}';
      parent := jsonb_build_object('programme_id', private.must_have(private.find_course(r), 'The course'));
      target := private.find_syllabus(r, 'label');
    when 'papers' then
      in_table := 'subjects';
      pick := '{semester,code,name,elective_group,credits,notes}';
      parent := jsonb_build_object('syllabus_version_id', private.must_have(private.find_syllabus(r), 'The syllabus'));
      select id into target from public.subjects where syllabus_version_id = (parent ->> 'syllabus_version_id')::uuid
        and lower(code) = lower(r ->> 'code');
    when 'units' then
      in_table := 'units';
      pick := '{number,title,content,hours}';
      parent := jsonb_build_object('subject_id', private.must_have(private.find_paper(r), 'The paper'));
      select id into target from public.units where subject_id = (parent ->> 'subject_id')::uuid and number::text = r ->> 'number';
    when 'topics' then
      in_table := 'topics';
      pick := '{name,position}';
      parent := jsonb_build_object('unit_id', private.must_have((select id from public.units
        where subject_id = private.find_paper(r) and number::text = r ->> 'unit'), 'The unit'));
      select id into target from public.topics where unit_id = (parent ->> 'unit_id')::uuid and lower(name) = lower(r ->> 'name');
    when 'rules' then
      in_table := 'curriculum_transitions';
      pick := '{kind,from_year,to_year,from_semester,rule,published_on}';
      parent := jsonb_build_object('from_version', private.must_have(private.find_syllabus(r, 'from_syllabus'), 'The first syllabus'),
        'to_version', case when r ? 'to_syllabus' then private.must_have(private.find_syllabus(r, 'to_syllabus'), 'The second syllabus') end);
      select id into target from public.curriculum_transitions where from_version = (parent ->> 'from_version')::uuid and rule = r ->> 'rule';
  end case;
  select jsonb_object_agg(key, value) into record from jsonb_each(r) where key = any (pick);
  record := parent || coalesce(record, '{}');
end;
$$;

-- Tries an import, or carries it out. The lines run one after the other, so a line may use a
-- record that an earlier line adds.
create function private.run_import(p_import uuid, p_try boolean, p_change_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  job public.imports;
  l record;
  t record;
  cols text;
  has_source boolean;
  old jsonb;
  typed jsonb;
  fresh jsonb;
  results jsonb[] := '{}';
  seen uuid[] := '{}';
  step text;
  target uuid;
  before jsonb;
begin
  select * into job from public.imports where id = p_import;
  perform set_config('shikkhasetu.import', p_import::text, true);
  begin
    for l in select line, input from public.import_rows where import_id = p_import order by line loop
      begin
        before := null;
        t := private.read_import_line(job.kind, l.input);
        target := t.target;
        if target = any (seen) then
          raise exception 'An earlier line is about the same record.' using errcode = '22023';
        end if;
        has_source := t.in_table in ('universities', 'institutions', 'programmes', 'syllabus_versions', 'curriculum_transitions');
        -- As the database would store it, so "4" and 4.0 are the same value.
        execute format('select to_jsonb(x) from jsonb_populate_record(null::public.%I, $1) x', t.in_table) into typed using t.record;
        select jsonb_object_agg(key, typed -> key) into fresh from jsonb_object_keys(t.record) key;
        if target is null then
          step := 'add';
        else
          execute format('select to_jsonb(x) from public.%I x where id = $1', t.in_table) into old using target;
          select coalesce(jsonb_object_agg(key, value), '{}') into fresh from jsonb_each(fresh)
            where coalesce(value #>> '{}', '') <> coalesce(old ->> key, '');
          step := case when fresh = '{}' then 'same'
            when private.is_checked((old ->> 'verification')::public.verification) and not p_change_checked then 'protected'
            else 'update' end;
          select coalesce(jsonb_object_agg(key, old -> key), '{}') into before from jsonb_object_keys(fresh) key;
        end if;
        if step in ('add', 'update') then
          if has_source then
            fresh := fresh || jsonb_build_object('source_name', job.source_name, 'source_url', job.source_url, 'verification', 'imported')
              || case when t.in_table = 'curriculum_transitions' then '{}' else jsonb_build_object('source_checked_on', current_date) end;
            if step = 'update' then
              select before || jsonb_object_agg(key, old -> key) into before
                from unnest(array['source_name', 'source_url', 'source_checked_on', 'verification', 'verified_by', 'verified_at']) key where old ? key;
              fresh := fresh || '{"verified_by": null, "verified_at": null}';
            end if;
          end if;
          select string_agg(quote_ident(key), ', ') into cols from jsonb_object_keys(fresh) key;
          if step = 'add' then
            execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1) returning id', t.in_table, cols)
              into target using fresh;
          else
            execute format('update public.%1$I x set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where id = $2', t.in_table, cols)
              using fresh, target;
          end if;
        end if;
        seen := seen || target;
        results := results || jsonb_build_object('line', l.line, 'action', step, 'problem', '', 'target', target, 'record', fresh, 'before', before);
      exception when others then
        results := results || jsonb_build_object('line', l.line, 'action', 'problem', 'problem',
          case when sqlstate in ('22023') then sqlerrm
            when sqlstate = '23502' then 'A required value is missing.'
            when sqlstate = '23505' then 'Another record already has one of these values.'
            when sqlstate = '23514' then 'A value is not allowed: ' || sqlerrm
            when sqlstate like '22%' then 'A value has the wrong form: ' || sqlerrm
            else sqlerrm end);
      end;
    end loop;
    if p_try then raise exception using errcode = 'PTTRY'; end if;
  exception when sqlstate 'PTTRY' then null;
  end;
  perform set_config('shikkhasetu.import', '', true);
  update public.import_rows r set action = x.d ->> 'action', problem = left(x.d ->> 'problem', 400),
      record = nullif(x.d -> 'record', 'null'), before = nullif(x.d -> 'before', 'null'),
      -- In a trial the new record has been taken back, so its number means nothing.
      target_id = case when p_try and x.d ->> 'action' = 'add' then null else (x.d ->> 'target')::uuid end
    from unnest(results) x (d) where r.import_id = p_import and r.line = (x.d ->> 'line')::int;
  update public.imports set counts = (select jsonb_object_agg(action, n) from (
      select action, count(*) as n from public.import_rows where import_id = p_import group by 1) c) where id = p_import;
end;
$$;

create function public.start_import(p_kind text, p_rows jsonb, p_file text, p_source_name text, p_source_url text) returns uuid
language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare new_id uuid;
begin
  perform private.require_role('admin');
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 2000 then
    raise exception 'A file can have between 1 and 2000 lines. Split a longer one.' using errcode = '22023';
  end if;
  if not private.within_limit((select auth.uid()), 'import', 60, interval '1 hour') then
    raise exception 'Too many imports in one hour. Please wait a little.' using errcode = 'PT429';
  end if;
  insert into public.imports (kind, file_name, source_name, source_url, created_by)
    values (p_kind, left(coalesce(p_file, ''), 200), trim(p_source_name), trim(p_source_url), (select auth.uid())) returning id into new_id;
  insert into public.import_rows (import_id, line, input)
    select new_id, n, (select coalesce(jsonb_object_agg(lower(trim(f.key)), v.value), '{}')
        from jsonb_each_text(case when jsonb_typeof(x.item) = 'object' then x.item else '{}' end) f,
          lateral (select nullif(trim(regexp_replace(f.value, '[ \t]+', ' ', 'g')), '') as value) v where v.value is not null)
    from jsonb_array_elements(p_rows) with ordinality x (item, n);
  perform private.run_import(new_id, true, false);
  -- Trials that nobody carried out do not have to be kept.
  delete from public.imports where status = 'preview' and created_at < now() - interval '7 days';
  return new_id;
end;
$$;

create function public.apply_import(p_import uuid, p_change_checked boolean default false) returns jsonb
language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare result jsonb;
begin
  perform private.require_role('admin');
  perform 1 from public.imports where id = p_import and status = 'preview' for update;
  if not found then
    raise exception 'This import has already been applied, or it no longer exists.' using errcode = 'P0002';
  end if;
  perform private.run_import(p_import, false, p_change_checked);
  update public.imports set status = 'applied', finished_at = now() where id = p_import returning counts || jsonb_build_object('kind', kind) into result;
  perform private.log_activity('import.apply', 'imports', p_import::text, result);
  return result;
end;
$$;

-- Takes back what an import added and changed. It stops when something else already uses it.
create function public.undo_import(p_import uuid) returns void
language plpgsql security definer set search_path = '' set statement_timeout = '60s' as $$
declare
  job public.imports;
  l record;
  in_table text;
  cols text;
begin
  perform private.require_role('admin');
  select * into job from public.imports where id = p_import and status = 'applied' for update;
  if job.id is null then
    raise exception 'This import is not active.' using errcode = 'P0002';
  end if;
  in_table := case job.kind when 'colleges' then 'institutions' when 'courses' then 'programmes'
    when 'college_courses' then 'institution_programmes' when 'syllabi' then 'syllabus_versions'
    when 'papers' then 'subjects' when 'rules' then 'curriculum_transitions' else job.kind end;
  -- Deleting a course or a paper would also delete what others have added to it since.
  if (job.kind = 'courses' and exists (select 1 from public.import_rows r join public.syllabus_versions v on v.programme_id = r.target_id
        where r.import_id = p_import and r.action = 'add'))
    or (job.kind = 'universities' and exists (select 1 from public.import_rows r where r.import_id = p_import and r.action = 'add'
        and (exists (select 1 from public.programmes g where g.university_id = r.target_id)
          or exists (select 1 from public.institutions i where i.university_id = r.target_id))))
    or (job.kind = 'syllabi' and exists (select 1 from public.import_rows r join public.subjects s on s.syllabus_version_id = r.target_id
        where r.import_id = p_import and r.action = 'add'))
    or (job.kind = 'papers' and exists (select 1 from public.import_rows r where r.import_id = p_import and r.action = 'add'
        and (exists (select 1 from public.units u where u.subject_id = r.target_id)
          or exists (select 1 from public.student_subjects m where m.subject_id = r.target_id)
          or exists (select 1 from public.academic_resources a where a.subject_id = r.target_id)))) then
    raise exception 'Other records already belong to this import. Undo or delete those first.' using errcode = '23503';
  end if;
  perform set_config('shikkhasetu.import', p_import::text, true);
  for l in select * from public.import_rows where import_id = p_import and action in ('add', 'update') order by line desc loop
    if l.action = 'add' then
      execute format('delete from public.%I where id = $1', in_table) using l.target_id;
    else
      select string_agg(quote_ident(key), ', ') into cols from jsonb_object_keys(l.before) key;
      execute format('update public.%1$I x set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where id = $2', in_table, cols)
        using l.before, l.target_id;
    end if;
  end loop;
  perform set_config('shikkhasetu.import', '', true);
  update public.imports set status = 'undone', finished_at = now() where id = p_import;
  perform private.log_activity('import.undo', 'imports', p_import::text, job.counts);
exception when foreign_key_violation or restrict_violation then
  if sqlerrm like 'Other records%' then raise; end if;
  raise exception 'Students or other records already use something from this import, so it cannot be undone.' using errcode = '23503';
end;
$$;
grant execute on function public.start_import(text, jsonb, text, text, text), public.apply_import(uuid, boolean), public.undo_import(uuid) to authenticated;
