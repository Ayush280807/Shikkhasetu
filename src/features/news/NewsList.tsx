import { Bookmark, BookmarkCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { List, Section } from '@/components/ui/Page'
import { type Paged, useAction } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { audience, categories, markNews, type NewsRow, newsStates } from './news'

/** One notice in a list. A dot and bold letters show that it is new. */
export function NewsLine({ item }: { item: NewsRow }) {
  const [state, tone] = newsStates[item.status]
  const forWhom = audience(item)
  return (
    <li className="flex items-start gap-2 pr-2 sm:gap-4 sm:pr-4">
      <Link
        to={`/app/news/${item.id}`}
        className="min-w-0 flex-1 py-4 pl-5 transition-colors hover:text-heading"
      >
        <span
          className={`block break-words text-heading ${item.is_read ? 'font-medium' : 'font-bold'}`}
        >
          {!item.is_read && (
            <span className="mr-2 inline-block size-2 rounded-full bg-sun align-middle">
              <span className="sr-only">New:</span>
            </span>
          )}
          {item.title}
        </span>
        <span className="mt-1 block text-sm text-muted">
          {[
            item.university,
            categories[item.category],
            formatDate(item.published_on ?? item.retrieved_at),
          ].join(', ')}
          {forWhom && `. For ${forWhom}`}
        </span>
        {item.summary && <span className="mt-1.5 line-clamp-2 block">{item.summary}</span>}
        {item.status !== 'verified' && (
          <span className="mt-2 block">
            <Badge tone={tone}>{state}</Badge>
          </span>
        )}
      </Link>
      <SaveButton id={item.id} title={item.title} saved={item.is_saved} />
    </li>
  )
}

export function SaveButton({ id, title, saved }: { id: string; title: string; saved: boolean }) {
  const save = useAction(() => markNews(id, { p_saved: !saved }))
  const Icon = saved ? BookmarkCheck : Bookmark
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save “${title}”`}
      title={saved ? 'Saved' : 'Save'}
      disabled={save.isPending}
      onClick={() => save.mutate()}
      className="mt-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-heading aria-pressed:text-accent"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}

/** The newest notices for this student. Renders nothing while there are none. */
export function NewsForYou({ news }: { news: Paged<NewsRow> | undefined }) {
  if (!news?.total) return null
  return (
    <Section
      title="University news"
      action={
        <Link to="/app/news" className="text-link">
          All news
        </Link>
      }
    >
      <List>
        {news.rows.map((item) => (
          <NewsLine key={item.id} item={item} />
        ))}
      </List>
    </Section>
  )
}
