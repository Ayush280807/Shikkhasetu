-- Official news of the universities, the regular look at their notice pages, and notifications.
--
-- The server only reads pages that an administrator has added as a source. A new notice waits for a
-- reviewer, unless the administrator lets a source show it before that, marked as not checked. The
-- original on the website of the university always stays one click away.

alter table public.background_jobs drop constraint background_jobs_kind_check;
alter table public.background_jobs add constraint background_jobs_kind_check
  check (kind in ('read_page', 'sort_paper', 'clean_up', 'check_source'));

-- Sources ------------------------------------------------------------------------------

create function private.is_news_category(p_category text) returns boolean
language sql immutable set search_path = '' as $$
  select p_category in ('exam_notice', 'exam_schedule', 'form_fill_up', 'admit_card', 'result', 'revaluation', 'backlog',
    'registration', 'calendar', 'admission', 'counselling', 'scholarship', 'holiday', 'syllabus', 'circular');
$$;
-- A name in the public Internet. Numbers and names of private networks are impossible.
create function private.is_public_host(p_host text) returns boolean
language sql immutable set search_path = '' as $$
  select p_host ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$'
    and p_host !~ '(^|\.)(localhost|local|localdomain|internal|intranet|private|lan|home|corp|test|example|invalid|onion|arpa)$';
$$;
create function private.host_of(p_url text) returns text
language sql immutable set search_path = '' as $$
  select lower(split_part(split_part(split_part(split_part(p_url, '/', 3), '?', 1), '#', 1), ':', 1));
$$;

-- The tables below call these for whoever writes into them.
grant execute on function private.is_news_category(text), private.is_public_host(text), private.host_of(text)
  to authenticated, service_role;

create table public.news_sources (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  institution_id uuid references public.institutions (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  -- Only https, without a port, a name or a password in the address.
  url text not null unique check (char_length(url) <= 500 and url ~ '^https://[a-z0-9.-]+(/\S*)?$'),
  host text not null generated always as (private.host_of(url)) stored check (private.is_public_host(host)),
  -- link: automatic reading is not allowed or not possible, so students only get the address.
  way text not null default 'page' check (way in ('page', 'feed', 'link')),
  -- What the page mainly holds. Empty: the words of each notice decide.
  category text not null default '' check (category = '' or private.is_news_category(category)),
  every_hours int not null default 24 check (every_hours in (6, 12, 24, 48, 168)),
  is_enabled boolean not null default false,
  -- Shows a new notice before anybody has looked at it.
  shows_unchecked boolean not null default false,
  -- Some websites allow reading, but no use of their texts by an AI.
  allows_ai boolean not null default true,
  note text not null default '' check (char_length(note) <= 500),
  -- Written by the server
  next_at timestamptz not null default now(),
  checked_at timestamptz,
  succeeded_at timestamptz,
  failures int not null default 0,
  problem text,
  etag text,
  modified text,
  digest text,
  robots text,
  robots_at timestamptz,
  created_at timestamptz not null default now()
);
create index news_sources_university_idx on public.news_sources (university_id);
create index news_sources_institution_idx on public.news_sources (institution_id);
create index news_sources_next_idx on public.news_sources (next_at) where is_enabled;

-- Every look at a source, so that "checked daily" can be proved.
create table public.source_checks (
  id bigint generated always as identity primary key,
  source_id uuid not null references public.news_sources (id) on delete cascade,
  checked_at timestamptz not null default now(),
  outcome text not null check (outcome in ('new', 'same', 'failed', 'refused')),
  found int not null default 0,
  added int not null default 0,
  problem text,
  milliseconds int
);
create index source_checks_source_idx on public.source_checks (source_id, checked_at desc);

-- What was on a page before. Only links that were never seen can be news.
create table public.news_links (
  source_id uuid not null references public.news_sources (id) on delete cascade,
  link uuid not null,
  primary key (source_id, link)
);

-- News ---------------------------------------------------------------------------------

create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities (id) on delete cascade,
  -- For whom it is. Empty means everyone at the university.
  institution_id uuid references public.institutions (id) on delete cascade,
  programme_id uuid references public.programmes (id) on delete cascade,
  from_year int check (from_year between 2000 and 2100),
  to_year int check (to_year between 2000 and 2100),
  source_id uuid references public.news_sources (id) on delete set null,
  title text not null check (char_length(trim(title)) between 4 and 300),
  description text not null default '' check (char_length(description) <= 2000),
  url text check (char_length(url) <= 1000 and url ~ '^https?://' and private.is_public_host(private.host_of(url))),
  document_url text check (char_length(document_url) <= 1000 and document_url ~ '^https?://' and private.is_public_host(private.host_of(document_url))),
  category text not null default 'circular' check (private.is_news_category(category)),
  published_on date,
  retrieved_at timestamptz not null default now(),
  -- collected: found automatically, waits for a reviewer. verified: compared with the official
  -- source. approved: written or accepted by an administrator.
  status text not null default 'collected' check (status in ('collected', 'verified', 'approved', 'rejected', 'archived')),
  -- Whether a collected notice can already be seen, marked as not checked.
  is_open boolean not null default false,
  summary text not null default '' check (char_length(summary) <= 1500),
  summary_by_ai boolean not null default false,
  announced_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  unique (university_id, url),
  check (from_year is null or to_year is null or to_year >= from_year)
);
create index news_items_list_idx on public.news_items (university_id, status, retrieved_at desc);
create index news_items_status_idx on public.news_items (status, retrieved_at desc);
create index news_items_institution_idx on public.news_items (institution_id);
create index news_items_programme_idx on public.news_items (programme_id);
create index news_items_source_idx on public.news_items (source_id);
create index news_items_reviewer_idx on public.news_items (reviewed_by);

create table public.news_marks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id uuid not null references public.news_items (id) on delete cascade,
  is_saved boolean not null default false,
  is_read boolean not null default false,
  primary key (user_id, item_id)
);
create index news_marks_item_idx on public.news_marks (item_id);

create table public.university_follows (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  university_id uuid not null references public.universities (id) on delete cascade,
  primary key (user_id, university_id)
);
create index university_follows_university_idx on public.university_follows (university_id);
create function private.limit_follows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.university_follows where user_id = new.user_id) >= 20 then
    raise exception 'You can follow up to 20 more universities.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger limit_follows before insert on public.university_follows for each row execute function private.limit_follows();

-- Notifications ------------------------------------------------------------------------

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('news', 'digest', 'paper', 'syllabus', 'source')),
  -- What it is about. There is never more than one notification for the same thing.
  ref text not null check (char_length(ref) <= 100),
  title text not null check (char_length(title) <= 300),
  body text not null default '' check (char_length(body) <= 500),
  link text not null check (link ~ '^/[a-z]' and char_length(link) <= 300),
  -- How many things a daily summary stands for.
  amount int not null default 1,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index notifications_list_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where not is_read;
create index notifications_created_idx on public.notifications (created_at);

create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  news text not null default 'each' check (news in ('each', 'daily', 'off')),
  muted text[] not null default '{}' check (cardinality(muted) <= 20),
  -- Finished question papers and other work in the background
  work boolean not null default true
);

-- The owner decides what people are told about. Nobody is told about a part that is closed.
create function private.tells_about(p_what text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_settings where p_what = any (notify_about) and not p_what = any (closed));
$$;

create function private.notify(p_user uuid, p_kind text, p_ref text, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, ref, title, body, link)
  select p.id, p_kind, p_ref, left(p_title, 300), left(p_body, 500), p_link
  from public.profiles p left join public.notification_preferences w on w.user_id = p.id
  where p.id = p_user and p.status = 'active' and (p_kind <> 'paper' or (coalesce(w.work, true) and private.tells_about('papers')))
  on conflict (user_id, kind, ref) do update set title = excluded.title, body = excluded.body, link = excluded.link,
    is_read = false, created_at = now();
$$;

-- Tells the students a notice is meant for, each of them once. Old notices are only listed.
create function private.announce_news(i public.news_items) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(i.published_on, i.retrieved_at::date) < current_date - 30 or not private.tells_about('news') then return; end if;
  with readers as (
    select p.id, coalesce(w.news, 'each') as wish
    from public.profiles p
    left join public.student_enrolments e on e.user_id = p.id
    left join public.notification_preferences w on w.user_id = p.id
    where p.status = 'active' and coalesce(w.news, 'each') <> 'off' and not i.category = any (coalesce(w.muted, '{}'))
      and ((e.university_id = i.university_id
          and (i.institution_id is null or e.institution_id = i.institution_id)
          and (i.programme_id is null or e.programme_id = i.programme_id)
          and (i.from_year is null or e.admission_year >= i.from_year)
          and (i.to_year is null or e.admission_year <= i.to_year))
        or (i.institution_id is null and i.programme_id is null and i.from_year is null and i.to_year is null
          and exists (select 1 from public.university_follows f where f.user_id = p.id and f.university_id = i.university_id)))
  ), one_each as (
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select r.id, 'news', i.id::text, i.title, u.short_name, '/app/news/' || i.id
    from readers r, public.universities u where r.wish = 'each' and u.id = i.university_id
    on conflict (user_id, kind, ref) do nothing
  )
  insert into public.notifications (user_id, kind, ref, title, body, link)
  select r.id, 'digest', current_date::text, 'News of the day', i.title, '/app/news'
  from readers r where r.wish = 'daily'
  on conflict (user_id, kind, ref) do update set amount = notifications.amount + 1, is_read = false, created_at = now();
end;
$$;

-- An approved rule that moves a batch to another syllabus. The students decide nothing, but they
-- are told, and nobody else is.
create function private.announce_transition() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_checked(new.verification) and (tg_op = 'INSERT' or not private.is_checked(old.verification)) then
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select e.user_id, 'syllabus', new.id::text, 'An official rule about your syllabus', left(new.rule, 500), '/app/subjects'
    from public.student_enrolments e join public.profiles p on p.id = e.user_id and p.status = 'active'
    where e.syllabus_version_id = new.from_version and e.admission_year between new.from_year and new.to_year
      and private.tells_about('syllabus')
    on conflict (user_id, kind, ref) do nothing;
  end if;
  return null;
end;
$$;
create trigger announce after insert or update on public.curriculum_transitions
  for each row execute function private.announce_transition();

-- What became of a question paper that somebody added or offered.
create function private.announce_paper() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  name text := new.subject_name || ', ' || trim(new.exam_session || ' ' || new.exam_year);
begin
  if old.user_id is null then return null; end if;
  if old.sharing = 'requested' and new.sharing = 'approved' then
    perform private.notify(old.user_id, 'paper', new.id::text, 'Your question paper is shared with everyone', name,
      '/app/papers/' || new.id);
  elsif old.sharing = 'requested' and new.sharing = 'rejected' then
    perform private.notify(old.user_id, 'paper', new.id::text, 'Your question paper was not shared',
      name || case when new.review_note <> '' then ': ' || new.review_note else '' end, '/app/papers/' || new.id);
  elsif new.status = 'ready' and new.is_sorted and not old.is_sorted then
    perform private.notify(old.user_id, 'paper', new.id::text, 'Your question paper is ready', name, '/app/papers/' || new.id);
  elsif new.problem is not null and old.problem is null then
    perform private.notify(old.user_id, 'paper', new.id::text, 'Your question paper needs your help', name, '/app/papers/' || new.id);
  end if;
  return null;
end;
$$;
create trigger announce after update of sharing, status, is_sorted, problem on public.past_papers
  for each row execute function private.announce_paper();

-- Access -------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['news_sources', 'source_checks', 'news_links', 'news_items', 'news_marks', 'university_follows',
                           'notifications', 'notification_preferences'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Active accounts only" on public.%I as restrictive for all to authenticated using ((select private.is_active()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

call private.guard_part('news', array['news_items', 'news_marks', 'university_follows'], array['news_marks', 'university_follows']);
drop procedure private.guard_part(text, text[], text[]);
create policy "Only while this part is open to visitors" on public.news_items as restrictive for select to anon
  using (not exists (select 1 from public.platform_settings where 'news' = any (closed)));

-- The pages that the news comes from belong to the administrators, or only to the owner.
create function private.may_edit_sources() returns boolean
language sql stable security definer set search_path = '' as $$
  select case when (select news_publishers from public.platform_settings) = 'owner' then private.is_owner() else private.has_role('admin') end;
$$;
grant execute on function private.may_edit_sources() to authenticated;

-- Everyone may know which pages are read, and when that last worked.
grant select (id, university_id, institution_id, name, url, way, every_hours, is_enabled, checked_at, succeeded_at)
  on public.news_sources to anon, authenticated;
grant select (host, category, shows_unchecked, allows_ai, note, next_at, failures, problem, robots_at, created_at),
  insert (university_id, institution_id, name, url, way, category, every_hours, is_enabled, shows_unchecked, allows_ai, note),
  update (university_id, institution_id, name, url, way, category, every_hours, is_enabled, shows_unchecked, allows_ai, note),
  delete on public.news_sources to authenticated;
create policy "Everyone reads" on public.news_sources for select to anon, authenticated using (true);
create policy "Admins add" on public.news_sources for insert to authenticated with check ((select private.may_edit_sources()));
create policy "Admins edit" on public.news_sources for update to authenticated using ((select private.may_edit_sources()));
create policy "Admins delete" on public.news_sources for delete to authenticated using ((select private.may_edit_sources()));
create trigger audit after insert or delete or update of university_id, institution_id, name, url, way, category, every_hours,
  is_enabled, shows_unchecked, allows_ai, note on public.news_sources for each row execute function private.audit_change();

grant select on public.source_checks to authenticated;
create policy "Admins read" on public.source_checks for select to authenticated using ((select private.has_role('admin')));

grant select (id, university_id, institution_id, programme_id, from_year, to_year, source_id, title, description, url, document_url,
  category, published_on, retrieved_at, status, is_open, summary, summary_by_ai) on public.news_items to anon, authenticated;
create policy "Everyone reads published news" on public.news_items for select to anon, authenticated
  using (status in ('verified', 'approved', 'archived') or (status = 'collected' and is_open));
create policy "Reviewers read all" on public.news_items for select to authenticated using ((select private.is_reviewer()));

grant select on public.news_marks to authenticated;
create policy "Own marks" on public.news_marks for select to authenticated using (user_id = (select auth.uid()));

grant select, insert (university_id), delete on public.university_follows to authenticated;
create policy "Own" on public.university_follows for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, update (is_read), delete on public.notifications to authenticated;
create policy "Own" on public.notifications for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert (news, muted, work), update (news, muted, work) on public.notification_preferences to authenticated;
create policy "Own" on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A new address starts from the beginning. Switching on means looking soon.
create function private.source_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.url <> old.url or new.way <> old.way then
    new.etag := null; new.modified := null; new.digest := null; new.robots := null; new.robots_at := null;
    new.checked_at := null; new.succeeded_at := null; new.failures := 0; new.problem := null; new.next_at := now();
    delete from public.news_links where source_id = new.id;
  elsif new.is_enabled and not old.is_enabled then
    new.failures := 0; new.next_at := now();
  end if;
  if new.shows_unchecked <> old.shows_unchecked then
    update public.news_items set is_open = new.shows_unchecked and private.is_official_url(university_id, url)
      where source_id = new.id and status = 'collected';
  end if;
  return new;
end;
$$;
create trigger source_changed before update of url, way, is_enabled, shows_unchecked on public.news_sources
  for each row execute function private.source_changed();

-- The website of the university, a part of it, or a host that an administrator has added for it.
create function private.is_official_url(p_university uuid, p_url text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    exists (select 1 from public.universities u where u.id = p_university and u.website <> ''
      and '.' || private.host_of(p_url) like '%.' || regexp_replace(private.host_of(u.website), '^www\.', ''))
    or exists (select 1 from public.news_sources s where s.university_id = p_university
      and '.' || private.host_of(p_url) like '%.' || regexp_replace(s.host, '^www\.', '')), false);
$$;

-- For students -------------------------------------------------------------------------

-- The news of the own university that is meant for this batch, and of universities that the person
-- follows. The rules above decide which notices exist for this person at all.
create function public.my_news(p_view text default 'mine', p_category text default '', p_query text default '', p_from int default 0,
  p_size int default 20)
returns jsonb language sql stable set search_path = '' as $$
  with me as (
    select university_id, institution_id, programme_id, admission_year from public.student_enrolments where user_id = (select auth.uid())
  ), followed as (
    select university_id from public.university_follows where user_id = (select auth.uid())
  ), mine as (
    -- Starts from the universities or the marks of the student, because the list of all notices is long.
    select i.id, i.category, i.title, i.description, i.published_on, i.retrieved_at from public.news_items i
      where p_view <> 'saved' and i.status in ('verified', 'approved', 'collected') and (i.status <> 'collected' or i.is_open)
        and i.university_id = any (array(select university_id from me union select university_id from followed))
        and ((i.institution_id is null and i.programme_id is null and i.university_id in (select university_id from followed))
          or exists (select 1 from me where me.university_id = i.university_id
            and (i.institution_id is null or i.institution_id = me.institution_id)
            and (i.programme_id is null or i.programme_id = me.programme_id)
            and (i.from_year is null or me.admission_year >= i.from_year)
            and (i.to_year is null or me.admission_year <= i.to_year)))
    union all
    select i.id, i.category, i.title, i.description, i.published_on, i.retrieved_at from public.news_marks m
      join public.news_items i on i.id = m.item_id
      where p_view = 'saved' and m.user_id = (select auth.uid()) and m.is_saved
        and i.status <> 'rejected' and (i.status <> 'collected' or i.is_open)
  ), found as materialized (
    select id, coalesce(published_on, retrieved_at::date) as day, retrieved_at from mine
      where (p_category = '' or category = p_category)
        and (trim(p_query) = '' or strpos(lower(title || ' ' || description), lower(trim(p_query))) > 0)
  ), page as (
    select * from found order by day desc, retrieved_at desc, id
      limit least(greatest(p_size, 1), 50) offset greatest(p_from, 0)
  )
  select jsonb_build_object('total', (select count(*) from found), 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'description', i.description, 'url', i.url,
        'document_url', i.document_url, 'category', i.category, 'published_on', i.published_on, 'retrieved_at', i.retrieved_at,
        'status', i.status, 'summary', i.summary, 'summary_by_ai', i.summary_by_ai, 'from_year', i.from_year, 'to_year', i.to_year,
        'university', u.short_name, 'college', c.name, 'course', p.degree || case when p.branch <> '' then ' in ' || p.branch else '' end,
        'is_saved', coalesce(m.is_saved, false), 'is_read', coalesce(m.is_read, false))
      order by page.day desc, page.retrieved_at desc, page.id)
    from page join public.news_items i on i.id = page.id
    join public.universities u on u.id = i.university_id
    left join public.institutions c on c.id = i.institution_id
    left join public.programmes p on p.id = i.programme_id
    left join public.news_marks m on m.item_id = i.id and m.user_id = (select auth.uid())), '[]'));
$$;

create function public.mark_news(p_item uuid, p_saved boolean default null, p_read boolean default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_use('news') then
    raise exception 'You do not have permission to do this.' using errcode = '42501';
  end if;
  insert into public.news_marks (user_id, item_id, is_saved, is_read)
    select (select auth.uid()), id, coalesce(p_saved, false), coalesce(p_read, false) from public.news_items
      where id = p_item and (status in ('verified', 'approved', 'archived') or (status = 'collected' and is_open))
    on conflict (user_id, item_id) do update set is_saved = coalesce(p_saved, news_marks.is_saved), is_read = coalesce(p_read, news_marks.is_read);
  if p_read then
    update public.notifications set is_read = true
      where user_id = (select auth.uid()) and kind = 'news' and ref = p_item::text and not is_read;
  end if;
end;
$$;

-- For reviewers ------------------------------------------------------------------------

-- Adds or corrects a notice and decides about it. An administrator can write one by hand.
create function public.review_news(p_id uuid, p_values jsonb, p_status text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  i public.news_items;
  v record;
  before text;
  before_title text;
begin
  perform private.require_reviewer();
  if p_status not in ('collected', 'verified', 'approved', 'rejected', 'archived') then
    raise exception 'Choose what should happen with this notice.' using errcode = '22023';
  end if;
  select * into v from jsonb_to_record(p_values) as x (university_id uuid, institution_id uuid, programme_id uuid, from_year int, to_year int,
    title text, description text, url text, document_url text, category text, published_on date, summary text);
  if p_id is null then
    perform private.require_role('admin');
    i.id := gen_random_uuid();
    i.university_id := v.university_id;
    i.retrieved_at := now();
    before := '';
  else
    select * into i from public.news_items where id = p_id for update;
    if i.id is null then
      raise exception 'This notice was not found.' using errcode = 'P0002';
    end if;
    before := i.status;
    before_title := i.title;
  end if;
  if p_status = 'approved' and before <> 'approved' then perform private.require_role('admin'); end if;
  if p_status in ('verified', 'approved') and not (case (select news_publishers from public.platform_settings)
      when 'owner' then private.is_owner() when 'admin' then private.has_role('admin') else true end) then
    raise exception 'The owner of the platform has decided that you cannot publish notices.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.universities where id = i.university_id) then
    raise exception 'Choose the university.' using errcode = '22023';
  end if;
  if v.institution_id is not null and not exists (select 1 from public.institutions where id = v.institution_id and university_id = i.university_id)
    or v.programme_id is not null and not exists (select 1 from public.programmes where id = v.programme_id and university_id = i.university_id) then
    raise exception 'That college or course does not belong to this university.' using errcode = '22023';
  end if;
  i.url := nullif(trim(coalesce(v.url, '')), '');
  i.document_url := nullif(trim(coalesce(v.document_url, '')), '');
  -- An address that the server itself has found on an official page counts as official, too.
  if p_status = 'verified' and not private.is_official_url(i.university_id, i.url) and not exists (
      select 1 from public.news_links where source_id = i.source_id and link = md5(i.url)::uuid) then
    raise exception 'Only a notice on an official website can be marked as verified. An administrator can approve it instead.' using errcode = '22023';
  end if;
  if exists (select 1 from public.news_items where university_id = i.university_id and url = i.url and id <> i.id) then
    raise exception 'There is already a notice with this address.' using errcode = '22023';
  end if;
  i.institution_id := v.institution_id;
  i.programme_id := v.programme_id;
  i.from_year := v.from_year;
  i.to_year := v.to_year;
  i.title := trim(coalesce(v.title, ''));
  i.description := trim(coalesce(v.description, ''));
  i.category := v.category;
  i.published_on := v.published_on;
  i.summary := trim(coalesce(v.summary, ''));
  i.summary_by_ai := i.summary <> '' and coalesce(i.summary_by_ai, false);
  i.is_open := coalesce(i.is_open, false);
  i.status := p_status;
  i.reviewed_by := (select auth.uid());
  i.reviewed_at := now();
  if p_status in ('verified', 'approved') and i.announced_at is null then
    i.announced_at := now();
    perform private.announce_news(i);
  end if;
  insert into public.news_items select i.*
    on conflict (id) do update set (institution_id, programme_id, from_year, to_year, title, description, url, document_url, category,
      published_on, status, summary, summary_by_ai, announced_at, reviewed_by, reviewed_at) = (excluded.institution_id, excluded.programme_id,
      excluded.from_year, excluded.to_year, excluded.title, excluded.description, excluded.url, excluded.document_url, excluded.category,
      excluded.published_on, excluded.status, excluded.summary, excluded.summary_by_ai, excluded.announced_at, excluded.reviewed_by,
      excluded.reviewed_at);
  perform private.log_activity(case when before = p_status then 'news.edit' else 'news.' || p_status end, 'news_items', i.id::text,
    jsonb_strip_nulls(jsonb_build_object('title', left(i.title, 120),
      'title_before', case when before_title <> i.title then left(before_title, 120) end)));
  return i.id;
end;
$$;

-- For the server -----------------------------------------------------------------------

create function public.source_to_check(p_source uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'url', s.url, 'host', s.host, 'way', s.way, 'etag', s.etag, 'modified', s.modified, 'digest', s.digest,
    'robots', case when s.robots_at > now() - interval '1 day' then s.robots end, 'allows_ai', s.allows_ai)
  from public.news_sources s where s.id = p_source;
$$;

-- Keeps what a look at a source has found. Returns the number of new notices.
-- p_result: outcome, problem, etag, modified, digest, robots, milliseconds, entries
create function public.save_source_check(p_source uuid, p_result jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  s public.news_sources;
  is_good boolean := p_result ->> 'outcome' = 'read';
  is_same boolean := p_result ->> 'outcome' = 'same';
  seen int := 0;
  fresh uuid[] := '{}';
  added int := 0;
begin
  select * into s from public.news_sources where id = p_source for update;
  if s.id is null then return 0; end if;
  if is_good then
    select count(*), coalesce(array_agg(f.link) filter (where l.link is null), '{}') into seen, fresh
      from (select distinct md5(value ->> 'url')::uuid as link from jsonb_array_elements(p_result -> 'entries')) f
      left join public.news_links l on l.source_id = p_source and l.link = f.link;
    insert into public.news_links (source_id, link) select p_source, unnest(fresh);
    -- At the first look, and after a website was rebuilt, everything is new. Then only notices with
    -- a recent date count.
    with new_items as (
      insert into public.news_items (university_id, institution_id, source_id, title, description, url, document_url, category, published_on, is_open)
      select s.university_id, s.institution_id, s.id, left(entry ->> 'title', 300), left(coalesce(entry ->> 'description', ''), 2000),
        entry ->> 'url', entry ->> 'document_url', coalesce(nullif(s.category, ''), entry ->> 'category'), (entry ->> 'published_on')::date,
        s.shows_unchecked and private.is_official_url(s.university_id, entry ->> 'url')
      from (select distinct on (e.value ->> 'url') e.value as entry, e.position
        from jsonb_array_elements(p_result -> 'entries') with ordinality e (value, position) order by e.value ->> 'url', e.position) x
      where md5(entry ->> 'url')::uuid = any (fresh) and private.is_public_host(private.host_of(entry ->> 'url'))
        and ((s.succeeded_at is not null and cardinality(fresh) <= 40) or (entry ->> 'published_on')::date > current_date - 60)
      order by position limit 40
      on conflict (university_id, url) do nothing
      returning 1)
    select count(*) into added from new_items;
  end if;
  insert into public.source_checks (source_id, outcome, found, added, problem, milliseconds)
    values (p_source, case when added > 0 then 'new' when is_good or is_same then 'same' else p_result ->> 'outcome' end, seen, added,
      left(p_result ->> 'problem', 200), (p_result ->> 'milliseconds')::int);
  update public.news_sources set
    checked_at = now(),
    succeeded_at = case when is_good or is_same then now() else succeeded_at end,
    failures = case when is_good or is_same then 0 else failures + 1 end,
    problem = case when is_good or is_same then null else left(p_result ->> 'problem', 200) end,
    etag = case when is_good then left(p_result ->> 'etag', 200) else etag end,
    modified = case when is_good then left(p_result ->> 'modified', 100) else modified end,
    digest = case when is_good then p_result ->> 'digest' else digest end,
    robots = coalesce(left(p_result ->> 'robots', 20000), robots),
    robots_at = case when p_result ->> 'robots' is not null then now() else robots_at end,
    -- After a failure the next look comes sooner, but never more often than once an hour.
    next_at = now() + case when is_good or is_same then make_interval(hours => every_hours)
      else make_interval(hours => least(every_hours, (2 ^ least(failures, 8))::int)) end + make_interval(mins => (random() * 20)::int)
    where id = p_source returning * into s;
  if s.failures = 5 then
    perform private.notify(r.user_id, 'source', s.id::text, 'A notice page could not be read five times', s.name, '/admin/news/sources')
      from public.user_roles r where r.role = 'admin';
  end if;
  return added;
end;
$$;

create function public.save_news_summary(p_item uuid, p_summary text) returns void
language sql security definer set search_path = '' as $$
  update public.news_items set summary = left(p_summary, 1500), summary_by_ai = true where id = p_item;
$$;

do $$
declare f text;
begin
  foreach f in array array['source_to_check(uuid)', 'save_source_check(uuid, jsonb)', 'save_news_summary(uuid, text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['my_news(text, text, text, int, int)', 'mark_news(uuid, boolean, boolean)', 'review_news(uuid, jsonb, text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- The timer ----------------------------------------------------------------------------------

-- A look that could not even be written down must not be repeated every minute.
create or replace function private.job_failed(j public.background_jobs) returns void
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
  elsif j.kind = 'check_source' then
    update public.news_sources set checked_at = now(), failures = failures + 1, problem = 'The last check could not be finished.',
      next_at = now() + make_interval(hours => every_hours) where id = j.key::uuid;
  end if;
end;
$$;

-- Whether anybody would see the news of a university. The pages of the others are left alone.
create function private.has_readers(p_university uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.student_enrolments where university_id = p_university)
    or exists (select 1 from public.university_follows where university_id = p_university);
$$;
-- The universities whose pages are read at the moment, for administrators.
create function public.universities_with_readers() returns setof uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role('admin');
  return query select distinct s.university_id from public.news_sources s where private.has_readers(s.university_id);
end;
$$;
revoke execute on function public.universities_with_readers() from public, anon;
grant execute on function public.universities_with_readers() to authenticated;

-- Sources whose time has come. The pages of one host are never read at the same moment.
create function private.plan_checks() returns void
language sql security definer set search_path = '' as $$
  insert into public.background_jobs (kind, key)
  select 'check_source', d.id::text from (
    select distinct on (s.host) s.id from public.news_sources s
    where s.is_enabled and s.way <> 'link' and s.next_at <= now() and not private.job_waits('check_source')
      and private.has_readers(s.university_id) and not exists (
      select 1 from public.background_jobs j join public.news_sources o on o.id::text = j.key
      where j.kind = 'check_source' and j.status in ('waiting', 'running') and o.host = s.host)
    order by s.host, s.next_at limit 10) d
  on conflict (kind, key) where status in ('waiting', 'running') do nothing;
$$;

create or replace function private.call_jobs() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  address text := (select url from private.backend);
  secret text;
begin
  if address is null then return false; end if;
  perform private.plan_checks();
  if not exists (select 1 from public.background_jobs
        where ((status = 'waiting' and run_after <= now()) or (status = 'running' and started_at < now() - interval '4 minutes'))
          and not private.job_waits(kind))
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

create or replace function private.plan_clean_up() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.add_job('clean_up', current_date::text, null);
  -- After two weeks without a free model nobody waits for the result any more.
  perform private.close_job(id, 'too_old') from public.background_jobs where status = 'waiting' and created_at < now() - interval '14 days';
  delete from public.background_jobs where status in ('done', 'failed') and finished_at < now() - interval '30 days';
  delete from public.job_runs where started_at < now() - interval '30 days';
  delete from public.source_checks where checked_at < now() - interval '90 days';
  delete from public.notifications where created_at < now() - interval '180 days' or (is_read and created_at < now() - interval '60 days');
  if to_regclass('cron.job_run_details') is not null then
    execute 'delete from cron.job_run_details where start_time < now() - interval ''3 days''';
  end if;
end;
$$;
