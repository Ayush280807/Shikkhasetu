import { useQuery } from '@tanstack/react-query'
import { type MouseEvent, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextArea, TextField } from '@/components/ui/fields'
import { Finder } from '@/components/ui/Finder'
import { Card, List, Page, Pager, RowLink, Section, TabLinks } from '@/components/ui/Page'
import { covers, useMe } from '@/features/auth/auth'
import {
  courseName,
  useColleges,
  useCourses,
  useUniversities,
} from '@/features/universities/universities'
import { backend, load, loadPage, useAction } from '@/lib/data'
import { formatDate, plural } from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import {
  categories,
  type Category,
  categoryOptions,
  newsColumns,
  type NewsItem,
  type NewsStatus,
  newsStates,
  useNewsItem,
} from './news'
import { Outside } from './Outside'

const tabs: { key: string; label: string; states: NewsStatus[] }[] = [
  { key: 'collected', label: 'To review', states: ['collected'] },
  { key: 'published', label: 'Published', states: ['verified', 'approved'] },
  { key: 'rejected', label: 'Rejected', states: ['rejected'] },
  { key: 'archived', label: 'Outdated', states: ['archived'] },
]
const SIZE = 30
type Row = Pick<
  NewsItem,
  | 'id'
  | 'university_id'
  | 'title'
  | 'url'
  | 'category'
  | 'published_on'
  | 'retrieved_at'
  | 'status'
  | 'universities'
> & { is_open: boolean }

const listed =
  'id, university_id, title, url, category, published_on, retrieved_at, status, is_open, universities (name, short_name, slug)'

/** For reviewers and administrators. */
export function ReviewNewsPage() {
  const me = useMe()
  const isAdmin = covers(me.roles, 'admin')
  const [params, setParams] = useSearchParams()
  const tab = tabs.find((t) => t.key === params.get('show')) ?? tabs[0]!
  const university = params.get('university') ?? ''
  const universities = useUniversities()
  return (
    <Page
      title="University news"
      intro="Compare each notice with the original on the official website. Students are told about it once it is verified."
      actions={
        isAdmin && (
          <>
            <ButtonLink to="/admin/news/sources" variant="secondary">
              Official pages
            </ButtonLink>
            <ButtonLink to="/admin/news/new">Write a notice</ButtonLink>
          </>
        )
      }
    >
      <div className="grid gap-6">
        <TabLinks
          label="Notices by state"
          current={tab.key}
          tabs={tabs.map((t) => ({
            key: t.key,
            label: t.label,
            to: `?show=${t.key}${university && `&university=${university}`}`,
          }))}
        />
        <Select
          label="University"
          className="sm:max-w-md"
          value={university}
          onChange={(event) =>
            setParams(
              {
                show: tab.key,
                ...(event.target.value && { university: event.target.value }),
              },
              { replace: true },
            )
          }
          options={[
            ['', 'All universities'],
            ...(universities.data ?? []).map((u) => [u.id, u.name] as const),
          ]}
        />
        <Notices key={`${tab.key}/${university}`} tab={tab} university={university} />
      </div>
    </Page>
  )
}

function Notices({ tab, university }: { tab: (typeof tabs)[number]; university: string }) {
  const [page, setPage] = useState(0)
  const [chosen, setChosen] = useState<string[]>([])
  const waits = tab.key === 'collected'
  const news = useQuery({
    queryKey: ['news', 'review', tab.key, university, page],
    placeholderData: (before) => before,
    queryFn: () => {
      let query = db()
        .from('news_items')
        .select(listed, { count: 'exact' })
        .in('status', tab.states)
        .order('retrieved_at', { ascending: false })
        .order('id')
        .range(page * SIZE, page * SIZE + SIZE - 1)
      if (university) query = query.eq('university_id', university)
      return loadPage<Row>(query)
    },
  })
  const reject = useAction(
    async (ids: string[]) => {
      for (const id of ids) {
        const item = await load<NewsItem>(
          db().from('news_items').select(newsColumns).eq('id', id).single(),
        )
        await save(id, valuesOf(item), 'rejected')
      }
    },
    () => setChosen([]),
  )
  return (
    <Loaded query={news}>
      {({ rows, total }) =>
        total ? (
          <div className="grid gap-4">
            {waits && (
              <div className="flex min-h-11 flex-wrap items-center gap-3">
                <Button
                  variant="secondary"
                  size="small"
                  onClick={() => setChosen(chosen.length ? [] : rows.map((row) => row.id))}
                >
                  {chosen.length ? 'Choose none' : 'Choose all on this page'}
                </Button>
                {chosen.length > 0 && (
                  <ConfirmButton
                    label={`Reject ${plural(chosen.length, 'notice')}`}
                    title={`Reject ${plural(chosen.length, 'notice')}?`}
                    confirm="Reject"
                    busy={reject.isPending}
                    onConfirm={() => reject.mutate(chosen)}
                  >
                    Students will not see them, and they are not collected again. You can still find
                    them under Rejected.
                  </ConfirmButton>
                )}
              </div>
            )}
            <ActionError error={reject.error} />
            <div>
              <List>
                {rows.map((item) => (
                  <li key={item.id} className="flex items-center">
                    {waits && (
                      <label className="grid size-12 shrink-0 cursor-pointer place-items-center pl-2">
                        <span className="sr-only">Choose “{item.title}”</span>
                        <input
                          type="checkbox"
                          className="tick size-5 cursor-pointer"
                          checked={chosen.includes(item.id)}
                          onChange={(event) =>
                            setChosen(
                              event.target.checked
                                ? [...chosen, item.id]
                                : chosen.filter((id) => id !== item.id),
                            )
                          }
                        />
                      </label>
                    )}
                    <div className="min-w-0 flex-1">
                      <RowLink to={`/admin/news/${item.id}`}>
                        <span className="block font-semibold break-words text-heading">
                          {item.title}
                        </span>
                        <span className="block text-sm text-muted">
                          {[
                            item.universities.short_name,
                            categories[item.category],
                            item.published_on
                              ? formatDate(item.published_on)
                              : `found on ${formatDate(item.retrieved_at)}`,
                          ].join(', ')}
                        </span>
                        {(item.is_open || tab.states.length > 1) && (
                          <span className="mt-1.5 block">
                            <State status={item.status} isOpen={item.is_open} />
                          </span>
                        )}
                      </RowLink>
                    </div>
                  </li>
                ))}
              </List>
              <Pager
                page={page}
                size={SIZE}
                total={total}
                onChange={(next) => {
                  setPage(next)
                  setChosen([])
                }}
              />
            </div>
          </div>
        ) : (
          <Empty title={waits ? 'No notice is waiting for a review' : 'Nothing here yet'} />
        )
      }
    </Loaded>
  )
}

function State({ status, isOpen }: { status: NewsStatus; isOpen: boolean }) {
  if (status === 'collected' && isOpen) return <Badge tone="sun">Shown as not checked</Badge>
  const [text, tone] = newsStates[status]
  return <Badge tone={tone}>{text}</Badge>
}

// One notice ------------------------------------------------------------------------------

type Values = {
  university_id: string
  institution_id: string | null
  programme_id: string | null
  from_year: number | null
  to_year: number | null
  title: string
  description: string
  url: string
  document_url: string
  category: Category
  published_on: string | null
  summary: string
}
const empty: Values = {
  university_id: '',
  institution_id: null,
  programme_id: null,
  from_year: null,
  to_year: null,
  title: '',
  description: '',
  url: '',
  document_url: '',
  category: 'exam_notice',
  published_on: null,
  summary: '',
}
const valuesOf = (item: NewsItem): Values => ({
  university_id: item.university_id,
  institution_id: item.institution_id,
  programme_id: item.programme_id,
  from_year: item.from_year,
  to_year: item.to_year,
  title: item.title,
  description: item.description,
  url: item.url ?? '',
  document_url: item.document_url ?? '',
  category: item.category,
  published_on: item.published_on,
  summary: item.summary,
})
const save = (id: string | null, values: Values, status: NewsStatus) =>
  load<string>(db().rpc('review_news', { p_id: id, p_values: values, p_status: status }))

export function ReviewNewsItemPage() {
  const { id } = useParams()
  const item = useNewsItem(id)
  const back = { to: '/admin/news', label: 'University news' }
  return (
    <Loaded query={item}>
      {(data) => {
        const [, , meaning] = newsStates[data.status]
        return (
          <Page
            title={data.title}
            back={back}
            intro={`${data.universities.name}. ${meaning}`}
            actions={
              data.url && (
                <p className="flex min-h-11 items-center">
                  <Outside href={data.url}>Open the original</Outside>
                </p>
              )
            }
          >
            <Editor key={data.id} id={data.id} status={data.status} start={valuesOf(data)} />
          </Page>
        )
      }}
    </Loaded>
  )
}

export function NewNewsItemPage() {
  return (
    <Page
      title="Write a notice"
      back={{ to: '/admin/news', label: 'University news' }}
      intro="For an official notice that is not collected automatically, or an announcement of your own. Students see “Admin approved” beside it."
    >
      <Editor id={null} status={null} start={empty} />
    </Page>
  )
}

function Editor({
  id,
  status,
  start,
}: {
  id: string | null
  status: NewsStatus | null
  start: Values
}) {
  const me = useMe()
  const navigate = useNavigate()
  const isAdmin = covers(me.roles, 'admin')
  const publishers = usePlatform().data?.news_publishers ?? 'reviewer'
  const mayPublish = covers(me.roles, publishers)
  const [values, setValues] = useState(start)
  const change = (part: Partial<Values>) => setValues({ ...values, ...part })
  const universities = useUniversities()
  const colleges = useColleges(values.university_id)
  const courses = useCourses(values.university_id)
  const decide = useAction(
    async (next: NewsStatus) => {
      const saved = await save(id, values, next)
      if (id && status !== 'collected') return null
      // The next one that waits, so that a long list can be worked through.
      const waiting = await load<{ id: string }[]>(
        db()
          .from('news_items')
          .select('id')
          .eq('status', 'collected')
          .eq('university_id', values.university_id)
          .order('retrieved_at', { ascending: false })
          .limit(1),
      )
      return id ? (waiting[0]?.id ?? '') : saved
    },
    (next) => {
      if (next !== null) void navigate(next ? `/admin/news/${next}` : '/admin/news')
    },
  )
  const university = universities.data?.find((u) => u.id === values.university_id)
  const isPublished = status === 'verified' || status === 'approved'
  const year = (text: string) => (text ? Number(text) : null)
  const press = (next: NewsStatus) => (event: MouseEvent<HTMLButtonElement>) => {
    if (event.currentTarget.form!.reportValidity()) decide.mutate(next)
  }
  return (
    <form
      className="grid gap-9"
      onSubmit={(event) => {
        event.preventDefault()
        decide.mutate(status ?? 'approved')
      }}
    >
      <Section title="The notice">
        <Card className="grid gap-5">
          {!id && (
            <Finder
              label="University"
              required
              value={values.university_id}
              onChange={(university_id) =>
                change({ university_id, institution_id: null, programme_id: null })
              }
              options={(universities.data ?? []).map((u) => ({
                id: u.id,
                name: u.name,
                note: u.short_name,
              }))}
            />
          )}
          <TextField
            label="Title"
            required
            minLength={4}
            maxLength={300}
            value={values.title}
            onChange={(event) => change({ title: event.target.value })}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <Select
              label="Kind"
              value={values.category}
              onChange={(event) => change({ category: event.target.value as Category })}
              options={categoryOptions}
            />
            <TextField
              label="Date of the notice"
              type="date"
              hint="Leave it empty when the notice has none."
              value={values.published_on ?? ''}
              onChange={(event) => change({ published_on: event.target.value || null })}
            />
          </div>
          <TextField
            label="Address of the original"
            type="url"
            pattern="https?://.+"
            maxLength={1000}
            hint={id ? undefined : 'Leave it empty only for an announcement of ShikkhaSetu itself.'}
            value={values.url}
            onChange={(event) => change({ url: event.target.value })}
          />
          <TextField
            label="Address of a document"
            type="url"
            pattern="https?://.+"
            maxLength={1000}
            hint="Only when it is another address, for example a PDF."
            value={values.document_url}
            onChange={(event) => change({ document_url: event.target.value })}
          />
          <TextArea
            label="More about it"
            maxLength={2000}
            value={values.description}
            onChange={(event) => change({ description: event.target.value })}
          />
        </Card>
      </Section>

      <Section title="Who it is for">
        <Card className="grid gap-5">
          <p className="text-muted">
            Only these students are told. Without a choice it is for everyone at{' '}
            {university?.short_name ?? 'the university'}, and for those who follow it.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Finder
              label="College"
              disabled={!values.university_id}
              value={values.institution_id ?? ''}
              onChange={(chosen) => change({ institution_id: chosen || null })}
              options={[
                { id: '', name: 'All colleges', always: true },
                ...(colleges.data ?? []).map((c) => ({ id: c.id, name: c.name, note: c.district })),
              ]}
            />
            <Finder
              label="Course"
              disabled={!values.university_id}
              value={values.programme_id ?? ''}
              onChange={(chosen) => change({ programme_id: chosen || null })}
              options={[
                { id: '', name: 'All courses', always: true },
                ...(courses.data ?? []).map((c) => ({ id: c.id, name: courseName(c) })),
              ]}
            />
            <TextField
              label="First year of admission"
              type="number"
              min={2000}
              max={2100}
              placeholder="Any"
              value={values.from_year ?? ''}
              onChange={(event) => change({ from_year: year(event.target.value) })}
            />
            <TextField
              label="Last year of admission"
              type="number"
              min={values.from_year ?? 2000}
              max={2100}
              placeholder="Any"
              value={values.to_year ?? ''}
              onChange={(event) => change({ to_year: year(event.target.value) })}
            />
          </div>
        </Card>
      </Section>

      <Summary id={id} value={values.summary} onChange={(summary) => change({ summary })} />

      <div className="grid gap-4">
        <ActionError error={decide.error} />
        {decide.isSuccess && decide.data === null && (
          <Notice tone="success">Your changes are saved.</Notice>
        )}
        {!mayPublish && (
          <Notice>
            At the moment only{' '}
            {publishers === 'owner' ? 'the owner publishes' : 'administrators publish'} notices. You
            can still sort out what is outdated or does not belong here.
          </Notice>
        )}
        <div className="flex flex-wrap gap-3">
          {id ? (
            <>
              {mayPublish && status !== 'verified' && (
                <Button
                  busy={decide.isPending && decide.variables === 'verified'}
                  disabled={decide.isPending || !values.url}
                  onClick={press('verified')}
                >
                  It matches the original
                </Button>
              )}
              {isAdmin && mayPublish && status !== 'approved' && (
                <Button variant="secondary" disabled={decide.isPending} onClick={press('approved')}>
                  Approve without an official page
                </Button>
              )}
              {status !== 'collected' && (mayPublish || !isPublished) && (
                <Button
                  type="submit"
                  variant="secondary"
                  busy={decide.isPending && decide.variables === status}
                  disabled={decide.isPending}
                >
                  Save changes
                </Button>
              )}
              {status !== 'archived' && status !== 'rejected' && (
                <Button
                  variant="secondary"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate('archived')}
                >
                  It is outdated
                </Button>
              )}
              {status !== 'rejected' && (
                <Button
                  variant="danger"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate('rejected')}
                >
                  Reject
                </Button>
              )}
            </>
          ) : (
            <Button type="submit" busy={decide.isPending} disabled={!values.university_id}>
              Publish and tell the students
            </Button>
          )}
        </div>
        {status === 'collected' && (
          <p className="text-sm text-muted">
            After your decision the next notice of this university opens. Nobody is told about a
            notice that is older than 30 days.
          </p>
        )}
      </div>
    </form>
  )
}

/** The text that students read first. An AI may draft it, and a person answers for it. */
function Summary({
  id,
  value,
  onChange,
}: {
  id: string | null
  value: string
  onChange: (text: string) => void
}) {
  const [text, setText] = useState('')
  const write = useAction(
    () =>
      backend<{ summary: string }>('news', {
        action: 'summary',
        id,
        request_id: crypto.randomUUID(),
        ...(text.trim() && { text }),
      }),
    ({ summary }) => onChange(summary),
  )
  return (
    <Section title="In short">
      <Card className="grid gap-5">
        <TextArea
          label="Summary for students"
          maxLength={1500}
          hint="Optional. What it is about, who it concerns, and every date that matters. Students always see the link to the original."
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        {id && (
          <div className="grid gap-4 border-t border-line pt-5">
            <TextArea
              label="Text of the notice"
              maxLength={12_000}
              hint="Only needed when the notice is a PDF or a picture. Otherwise the server reads the page itself."
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <div className="flex flex-wrap items-center gap-4">
              <Button
                variant="secondary"
                size="small"
                busy={write.isPending}
                onClick={() => write.mutate()}
              >
                Draft a summary with AI
              </Button>
              <p className="min-w-0 flex-1 basis-64 text-sm text-muted">
                Compare every date with the original before you save it. Students see that an AI
                wrote it.
              </p>
            </div>
            <ActionError error={write.error} />
          </div>
        )}
      </Card>
    </Section>
  )
}
