import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextArea, TextField } from '@/components/ui/fields'
import { Finder, findIn } from '@/components/ui/Finder'
import { Card, Disclosure, List, Page, Section } from '@/components/ui/Page'
import { Switch } from '@/components/ui/Switch'
import { useMe } from '@/features/auth/auth'
import { useColleges, useUniversities } from '@/features/universities/universities'
import { backend, load, loadChange, useAction } from '@/lib/data'
import { formatAgo, formatDate, formatDateTime, plural } from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { categories, type Category, categoryOptions, everyText, type NewsSource } from './news'
import { Outside } from './Outside'

type Settings = Pick<
  NewsSource,
  'university_id' | 'name' | 'url' | 'way' | 'every_hours' | 'is_enabled'
> & {
  institution_id: string | null
  category: Category | ''
  shows_unchecked: boolean
  allows_ai: boolean
  note: string
}
type FullSource = NewsSource &
  Settings & {
    next_at: string
    failures: number
    problem: string | null
    universities: { name: string; short_name: string }
  }

const ways = {
  page: 'A page with links',
  feed: 'A news feed (RSS or Atom)',
  link: 'Only a link: it cannot or must not be read automatically',
}
const states = {
  all: 'All pages',
  on: 'Read automatically',
  off: 'Switched off or only a link',
  problem: 'With a problem',
}

/** For administrators: the official pages where the news comes from. */
export function SourcesPage() {
  const [typed, setTyped] = useState('')
  const [state, setState] = useState('all')
  const mayEdit = useMayEdit()
  const sources = useQuery({
    queryKey: ['news-sources', 'all'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const [list, read] = await Promise.all([
        load<FullSource[]>(
          db()
            .from('news_sources')
            .select(
              'id, university_id, institution_id, name, url, way, category, every_hours, is_enabled, shows_unchecked, allows_ai, note, next_at, checked_at, succeeded_at, failures, problem, universities (name, short_name)',
            )
            .order('name'),
        ),
        load<string[]>(db().rpc('universities_with_readers')),
      ])
      // A look can start a few minutes late. More than two hours means that nobody looks.
      const late = Date.now() - 2 * 3_600_000
      return {
        list: list.sort((a, b) => a.universities.name.localeCompare(b.universities.name)),
        read,
        overdue: list.filter(
          (s) =>
            isRead(s) && read.includes(s.university_id) && new Date(s.next_at).getTime() < late,
        ).length,
      }
    },
  })
  return (
    <Page
      title="Official pages"
      back={{ to: '/admin/news', label: 'University news' }}
      intro="The server reads these pages at the times you choose and collects what is new for a review. It asks slowly, says who it is, and follows the rules that each website sets for programs."
    >
      <Loaded query={sources}>
        {({ list, read, overdue }) => {
          const shown = findIn(
            list.map((s) => ({
              ...s,
              note: `${s.universities.name} ${s.universities.short_name}`,
            })),
            typed,
          ).filter(
            (s) =>
              state === 'all' ||
              (state === 'problem' ? s.failures > 0 : isRead(s) === (state === 'on')),
          )
          return (
            <>
              {overdue > 0 && (
                <Notice tone="warning">
                  {plural(overdue, 'page')} should have been read by now. The timer on the server
                  may not be running. You can still read each page with “Read it now”.
                </Notice>
              )}
              {mayEdit ? (
                <AddSource />
              ) : (
                <Notice>
                  Only the owner can add or change official pages at the moment. You can still read
                  a page now to collect what is new.
                </Notice>
              )}
              <Section title={plural(shown.length, 'page')}>
                <div className="mb-4 flex flex-wrap items-end gap-4">
                  <TextField
                    label="Find a page"
                    type="search"
                    className="min-w-56 flex-1"
                    maxLength={100}
                    placeholder="University or name"
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                  />
                  <Select
                    label="State"
                    className="min-w-56"
                    value={state}
                    onChange={(event) => setState(event.target.value)}
                    options={Object.entries(states)}
                  />
                </div>
                {shown.length ? (
                  <List>
                    {shown.map(({ id, university_id }) => (
                      <SourceRow
                        key={id}
                        source={list.find((s) => s.id === id)!}
                        hasReaders={read.includes(university_id)}
                      />
                    ))}
                  </List>
                ) : (
                  <Empty title="No page matches" />
                )}
              </Section>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

/** The owner can keep the official pages to themselves. The database enforces it. */
function useMayEdit() {
  const { roles } = useMe()
  return usePlatform().data?.news_publishers !== 'owner' || roles.includes('owner')
}

const isRead = (source: Pick<FullSource, 'is_enabled' | 'way'>) =>
  source.is_enabled && source.way !== 'link'

function SourceRow({ source, hasReaders }: { source: FullSource; hasReaders: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <li className="flex">
      <Disclosure
        onOpen={() => setIsOpen(true)}
        title={
          <>
            {source.universities.name}
            <span className="block text-sm font-normal text-muted">
              {source.name}. {inShort(source)}
            </span>
          </>
        }
        aside={
          source.failures > 0 ? (
            <Badge tone="danger">Problem</Badge>
          ) : (
            <Badge tone={isRead(source) && hasReaders ? 'teal' : 'outline'}>
              {isRead(source)
                ? hasReaders
                  ? 'On'
                  : 'Waits for students'
                : source.way === 'link'
                  ? 'Link'
                  : 'Off'}
            </Badge>
          )
        }
      >
        {isOpen && <SourceDetails source={source} hasReaders={hasReaders} />}
      </Disclosure>
    </li>
  )
}

const inShort = (s: FullSource) =>
  s.way === 'link'
    ? 'Students open it themselves.'
    : s.succeeded_at
      ? `Last read ${formatAgo(s.succeeded_at)}.`
      : s.checked_at
        ? 'It could not be read so far.'
        : 'Never read so far.'

function SourceDetails({ source, hasReaders }: { source: FullSource; hasReaders: boolean }) {
  const change = useAction((values: Partial<Settings>) =>
    loadChange(db().from('news_sources').update(values).eq('id', source.id).select('id')),
  )
  const check = useAction(() =>
    backend<{ outcome: string; added: number; problem?: string }>('news', {
      action: 'check',
      id: source.id,
    }),
  )
  const remove = useAction(() => load(db().from('news_sources').delete().eq('id', source.id)))
  const mayEdit = useMayEdit()
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="break-all">
          <Outside href={source.url}>{source.url}</Outside>
        </p>
        {source.problem && (
          <p className="text-danger">
            {source.problem} It failed {plural(source.failures, 'time')} in a row.
          </p>
        )}
        {isRead(source) && (
          <p className="text-muted">
            {hasReaders
              ? `Read ${everyText(source.every_hours)}. Next time: ${formatDateTime(source.next_at)}.`
              : 'It is read as soon as a student of this university joins, or somebody follows it.'}
          </p>
        )}
      </div>
      {source.way !== 'link' && (
        <div className="grid gap-4">
          <Switch
            label="Read this page automatically"
            checked={source.is_enabled}
            busy={change.isPending}
            disabled={!mayEdit}
            onChange={(is_enabled) => change.mutate({ is_enabled })}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="small"
              busy={check.isPending}
              onClick={() => check.mutate()}
            >
              Read it now
            </Button>
            {check.data && (
              <p role="status">
                {check.data.problem ??
                  (check.data.added
                    ? `${plural(check.data.added, 'new notice')} for the review.`
                    : 'It was read. There is nothing new.')}
              </p>
            )}
          </div>
        </div>
      )}
      <ActionError error={change.error ?? check.error ?? remove.error} />
      <Checks id={source.id} />
      {mayEdit && (
        <>
          <Disclosure title="Change this page">
            <SourceForm
              start={source}
              button="Save changes"
              busy={change.isPending}
              onSave={(values) => change.mutate(values)}
            />
          </Disclosure>
          <div>
            <ConfirmButton
              label="Remove this page"
              title="Remove this page?"
              confirm="Remove"
              busy={remove.isPending}
              onConfirm={() => remove.mutate()}
            >
              It is not read any more. Notices that were collected from it stay.
            </ConfirmButton>
          </div>
        </>
      )}
    </div>
  )
}

type Check = {
  id: number
  checked_at: string
  outcome: 'new' | 'same' | 'failed' | 'refused'
  found: number
  added: number
  problem: string | null
  milliseconds: number | null
}
/** The proof that a page is really read. */
function Checks({ id }: { id: string }) {
  const checks = useQuery({
    queryKey: ['news-sources', 'checks', id],
    queryFn: () =>
      load<Check[]>(
        db()
          .from('source_checks')
          .select('id, checked_at, outcome, found, added, problem, milliseconds')
          .eq('source_id', id)
          .order('checked_at', { ascending: false })
          .limit(10),
      ),
  })
  return (
    <div>
      <h3 className="font-semibold text-heading">The last looks</h3>
      <Loaded query={checks}>
        {(list) =>
          list.length ? (
            <ul className="mt-1.5 grid gap-1.5">
              {list.map((c) => (
                <li key={c.id} className="flex flex-wrap justify-between gap-x-6">
                  <span className={c.problem ? 'text-danger' : undefined}>
                    {c.problem ??
                      (c.added
                        ? `${plural(c.added, 'new notice')} among ${plural(c.found, 'link')}`
                        : 'Nothing new')}
                  </span>
                  <span className="text-muted">
                    {formatDateTime(c.checked_at)}
                    {c.milliseconds !== null && `, ${(c.milliseconds / 1000).toFixed(1)} s`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">This page has not been read yet.</p>
          )
        }
      </Loaded>
    </div>
  )
}

// Adding and changing -------------------------------------------------------------------------

const empty: Settings = {
  university_id: '',
  institution_id: null,
  name: '',
  url: '',
  way: 'page',
  category: '',
  every_hours: 24,
  is_enabled: true,
  shows_unchecked: false,
  allows_ai: true,
  note: '',
}

function AddSource() {
  const [round, setRound] = useState(0)
  const add = useAction(
    (values: Settings) => load(db().from('news_sources').insert(values)),
    () => setRound(round + 1),
  )
  return (
    <div className="grid gap-4">
      <div className="panel overflow-hidden">
        <Disclosure key={round} title="Add an official page">
          <SourceForm
            start={empty}
            isNew
            button="Add this page"
            busy={add.isPending}
            onSave={(values) => add.mutate(values)}
          />
          <div className="mt-4 empty:hidden">
            <ActionError error={add.error} />
          </div>
        </Disclosure>
      </div>
      {add.isSuccess && <Notice tone="success">The page was added.</Notice>}
    </div>
  )
}

type Found = {
  found: number
  notices: { title: string; published_on: string | null; category: Category }[]
  allows_ai: boolean
}

function SourceForm({
  start,
  isNew = false,
  button,
  busy,
  onSave,
}: {
  start: Settings
  isNew?: boolean
  button: string
  busy: boolean
  onSave: (values: Settings) => void
}) {
  const [values, setValues] = useState<Settings>(() => ({
    university_id: start.university_id,
    institution_id: start.institution_id,
    name: start.name,
    url: start.url,
    way: start.way,
    category: start.category,
    every_hours: start.every_hours,
    is_enabled: start.is_enabled,
    shows_unchecked: start.shows_unchecked,
    allows_ai: start.allows_ai,
    note: start.note,
  }))
  const change = (part: Partial<Settings>) => setValues({ ...values, ...part })
  const universities = useUniversities()
  const colleges = useColleges(values.university_id)
  const attempt = useAction(() =>
    backend<Found>('news', { action: 'try', url: values.url, way: values.way }),
  )
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        onSave({
          ...values,
          name: values.name.trim(),
          url: values.url.trim(),
          is_enabled: values.is_enabled && values.way !== 'link',
        })
      }}
    >
      {isNew && (
        <Finder
          label="University"
          required
          value={values.university_id}
          onChange={(university_id) => change({ university_id, institution_id: null })}
          options={(universities.data ?? []).map((u) => ({
            id: u.id,
            name: u.name,
            note: u.short_name,
          }))}
        />
      )}
      <Finder
        label="College"
        hint="Only when this page belongs to one college. Its notices then reach only the students there."
        disabled={!values.university_id}
        value={values.institution_id ?? ''}
        onChange={(chosen) => change({ institution_id: chosen || null })}
        options={[
          { id: '', name: 'The whole university', always: true },
          ...(colleges.data ?? []).map((c) => ({ id: c.id, name: c.name, note: c.district })),
        ]}
      />
      <TextField
        label="Name of the page"
        required
        minLength={2}
        maxLength={120}
        placeholder="Examination notices"
        value={values.name}
        onChange={(event) => change({ name: event.target.value })}
      />
      <TextField
        label="Address"
        type="url"
        required
        pattern="https://.+"
        maxLength={500}
        placeholder="https://"
        hint="Only an official website, and only an address that begins with https."
        value={values.url}
        onChange={(event) => change({ url: event.target.value })}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="What it is"
          value={values.way}
          onChange={(event) => change({ way: event.target.value as Settings['way'] })}
          options={Object.entries(ways)}
        />
        <Select
          label="Kind of its notices"
          value={values.category}
          onChange={(event) => change({ category: event.target.value as Settings['category'] })}
          options={[['', 'Decided by the words of each notice'], ...categoryOptions]}
        />
        {values.way !== 'link' && (
          <Select
            label="How often it is read"
            value={values.every_hours}
            onChange={(event) => change({ every_hours: Number(event.target.value) })}
            options={[6, 12, 24, 48, 168].map((hours) => [String(hours), everyText(hours)])}
          />
        )}
      </div>
      {values.way !== 'link' && (
        <>
          <div className="grid gap-4 rounded-lg border border-line p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="small"
                busy={attempt.isPending}
                disabled={!values.url.startsWith('https://')}
                onClick={() => attempt.mutate()}
              >
                Try this page
              </Button>
              <p className="min-w-0 flex-1 basis-56 text-sm text-muted">
                Shows what the server finds there. Nothing is saved.
              </p>
            </div>
            <ActionError error={attempt.error} />
            {attempt.data && <Findings result={attempt.data} />}
          </div>
          <Switch
            label="Show new notices before the review"
            note="Students see them at once, marked as not checked. Nobody is told about them before the review."
            checked={values.shows_unchecked}
            onChange={(shows_unchecked) => change({ shows_unchecked })}
          />
          <Switch
            label="AI summaries"
            note="Switch it off when the website does not want its texts to be used by an AI."
            checked={values.allows_ai}
            onChange={(allows_ai) => change({ allows_ai })}
          />
        </>
      )}
      <TextArea
        label="Note for the team"
        maxLength={500}
        rows={2}
        value={values.note}
        onChange={(event) => change({ note: event.target.value })}
      />
      <div>
        <Button type="submit" busy={busy} disabled={!values.university_id}>
          {button}
        </Button>
      </div>
    </form>
  )
}

const Findings = ({ result }: { result: Found }) => (
  <Card className="grid gap-3">
    <p role="status" className="font-semibold text-heading">
      {plural(result.found, 'link')} found. The first ones:
    </p>
    <ul className="grid gap-2">
      {result.notices.map((n, index) => (
        <li key={index}>
          <span className="block break-words">{n.title}</span>
          <span className="block text-sm text-muted">
            {categories[n.category]},{' '}
            {n.published_on ? formatDate(n.published_on) : 'without a date'}
          </span>
        </li>
      ))}
    </ul>
    <p className="text-sm text-muted">
      The first time only notices with a date of the last 60 days are collected. After that,
      everything that is new.
      {!result.allows_ai && ' This website does not allow its texts to be used by an AI.'}
    </p>
  </Card>
)
