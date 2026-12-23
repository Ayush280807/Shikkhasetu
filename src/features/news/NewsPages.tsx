import { ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { Card, List, Page, Pager, Section, TabLinks } from '@/components/ui/Page'
import { useEnrolment } from '@/features/student/academics'
import { useUniversities } from '@/features/universities/universities'
import { load } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { db } from '@/lib/supabase'
import {
  audience,
  categories,
  categoryOptions,
  lastCheck,
  markNews,
  NEWS_SIZE,
  newsStates,
  type NewsItem,
  useFollows,
  useNews,
  useNewsItem,
  useNewsSources,
} from './news'
import { NewsLine, SaveButton } from './NewsList'
import { Outside } from './Outside'

export function NewsPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'saved' ? 'saved' : 'mine'
  const category = params.get('category') ?? ''
  const search = params.get('find') ?? ''
  const [page, setPage] = useState(0)
  const news = useNews({ view, category, query: search, page })
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(name, value)
    else next.delete(name)
    setPage(0)
    setParams(next, { replace: true })
  }
  return (
    <Page
      title="University news"
      intro="Official notices of your university that concern your college, course and batch. The original on the official website always counts."
      actions={
        <ButtonLink to="/app/notifications?part=settings" variant="secondary">
          Choose what you are told
        </ButtonLink>
      }
    >
      <div className="grid gap-6">
        <TabLinks
          label="News"
          current={view}
          tabs={[
            { key: 'mine', to: '?', label: 'For you' },
            { key: 'saved', to: '?view=saved', label: 'Saved' },
          ]}
        />
        <form
          className="flex flex-wrap items-end gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            change('find', (new FormData(event.currentTarget).get('find') as string).trim())
          }}
        >
          <TextField
            key={search}
            label="Find a notice"
            type="search"
            name="find"
            defaultValue={search}
            maxLength={100}
            placeholder="One word of the title"
            className="min-w-56 flex-1"
          />
          <Select
            label="Kind"
            className="min-w-56"
            value={category}
            onChange={(event) => change('category', event.target.value)}
            options={[['', 'All kinds'], ...categoryOptions]}
          />
          <Button type="submit" variant="secondary" className="min-h-12">
            Search
          </Button>
        </form>
        <Loaded query={news}>
          {({ rows, total }) =>
            total ? (
              <div>
                <List>
                  {rows.map((item) => (
                    <NewsLine key={item.id} item={item} />
                  ))}
                </List>
                <Pager page={page} size={NEWS_SIZE} total={total} onChange={setPage} />
              </div>
            ) : category || search ? (
              <Empty title="No notice matches">Try another word or all kinds.</Empty>
            ) : view === 'saved' ? (
              <Empty title="No saved notices">
                Save a notice with its bookmark. Saved notices stay here even when they are out of
                date.
              </Empty>
            ) : (
              <Empty title="No notices yet">
                A notice appears here after a reviewer has compared it with the official website.
              </Empty>
            )
          }
        </Loaded>
      </div>
      <Origins />
    </Page>
  )
}

/** Which official pages are read, and honestly when that last worked. */
function Origins() {
  const enrolment = useEnrolment()
  const follows = useFollows()
  const universities = useUniversities()
  const own = enrolment.data?.university_id
  const ids = [...new Set([...(own ? [own] : []), ...(follows.data ?? [])])]
  const sources = useNewsSources(ids)
  if (!ids.length)
    return (
      <Notice>
        News needs your university. Add it in{' '}
        <Link to="/app/profile" className="text-link">
          your profile
        </Link>
        , or{' '}
        <Link to="/app/notifications?part=settings" className="text-link">
          follow a university
        </Link>
        .
      </Notice>
    )
  return (
    <Section title="Where the notices come from">
      <Loaded query={sources}>
        {(list) => (
          <Card className="grid gap-5">
            {ids.map((id) => {
              const university = universities.data?.find((u) => u.id === id)
              const pages = list.filter((source) => source.university_id === id)
              if (!university) return null
              return (
                <div key={id}>
                  <h3 className="font-semibold text-heading">{university.name}</h3>
                  {pages.length ? (
                    <ul className="mt-1.5 grid gap-1.5">
                      {pages.map((source) => (
                        <li key={source.id}>
                          <Outside href={source.url}>{source.name}</Outside>
                          <span className="block text-sm text-muted">{lastCheck(source)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-muted">
                      No page of this university is checked yet.{' '}
                      {university.website && (
                        <Outside href={university.website}>Open its official website</Outside>
                      )}
                    </p>
                  )}
                </div>
              )
            })}
          </Card>
        )}
      </Loaded>
    </Section>
  )
}

// One notice -----------------------------------------------------------------------------

export function NewsItemPage() {
  const { id } = useParams()
  const item = useNewsItem(id)
  return (
    <Loaded query={item}>
      {(data) => (
        <Page
          title={data.title}
          back={{ to: '/app/news', label: 'University news' }}
          intro={[
            data.universities.name,
            categories[data.category],
            data.published_on
              ? `dated ${formatDate(data.published_on)}`
              : `found on ${formatDate(data.retrieved_at)}`,
          ].join(', ')}
        >
          <Details item={data} />
        </Page>
      )}
    </Loaded>
  )
}

function Details({ item }: { item: NewsItem }) {
  const queries = useQueryClient()
  const marks = useQuery({
    queryKey: ['news-marks', item.id],
    queryFn: async () => {
      const rows = await load<{ is_saved: boolean; is_read: boolean }[]>(
        db().from('news_marks').select('is_saved, is_read').eq('item_id', item.id),
      )
      return rows[0] ?? { is_saved: false, is_read: false }
    },
  })
  const isNew = marks.data?.is_read === false
  useEffect(() => {
    if (!isNew) return
    // Opening a notice also answers its notification.
    void markNews(item.id, { p_read: true })
      .then(() =>
        Promise.all(
          ['news', 'news-marks', 'notifications'].map((name) =>
            queries.invalidateQueries({ queryKey: [name] }),
          ),
        ),
      )
      .catch(() => {})
  }, [isNew, item.id, queries])

  const [state, tone, meaning] = newsStates[item.status]
  const forWhom = audience({
    ...item,
    college: item.institutions?.name,
    course:
      item.programmes &&
      [item.programmes.degree, item.programmes.branch].filter(Boolean).join(' in '),
  })
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={tone}>{state}</Badge>
        <p className="min-w-0 flex-1 basis-64 text-muted">{meaning}</p>
      </div>
      <Card className="grid gap-5">
        {item.summary ? (
          <div>
            <h2 className="text-lg font-bold">In short</h2>
            <p className="mt-1.5 whitespace-pre-wrap">{item.summary}</p>
            {item.summary_by_ai && (
              <p className="mt-2 text-sm text-muted">
                An AI wrote this summary and a reviewer read it. It is not an announcement of the
                university. Dates and rules count only as the original says them.
              </p>
            )}
          </div>
        ) : null}
        {item.description && <p className="whitespace-pre-wrap">{item.description}</p>}
        <p>
          <span className="font-semibold text-heading">For: </span>
          {forWhom || `everyone at ${item.universities.short_name}`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-action px-5 font-semibold text-on-action shadow-action transition-colors hover:bg-action-hover"
            >
              Open the original
              <ExternalLink aria-hidden="true" className="size-4.5" />
            </a>
          )}
          {item.document_url && item.document_url !== item.url && (
            <Outside href={item.document_url}>The document</Outside>
          )}
          {marks.data && <SaveButton id={item.id} title={item.title} saved={marks.data.is_saved} />}
        </div>
        {!item.url && (
          <p className="text-muted">
            The team of ShikkhaSetu wrote this announcement. It has no page on the official website.
          </p>
        )}
      </Card>
      <ActionError error={marks.error} />
    </>
  )
}
