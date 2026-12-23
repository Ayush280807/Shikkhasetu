import { Badge } from '@/components/ui/Badge'
import { Card, Section } from '@/components/ui/Page'
import type { University } from '@/features/universities/universities'
import { formatDate } from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { categories, lastCheck, newsStates, useLatestNews, useNewsSources } from './news'
import { Outside } from './Outside'

/** The newest notices of one university and the pages they come from, for everybody. */
export function UniversityNews({ university }: { university: University }) {
  const news = useLatestNews(university.id)
  const sources = useNewsSources([university.id])
  const platform = usePlatform()
  if (!news.data || !sources.data || platform.data?.closed.includes('news')) return null
  return (
    <Section title="Official notices">
      <Card className="grid gap-5">
        {news.data.length > 0 && (
          <ul className="grid gap-3">
            {news.data.map((item) => (
              <li key={item.id}>
                {item.url ? (
                  <Outside href={item.url}>{item.title}</Outside>
                ) : (
                  <span className="font-semibold text-heading">{item.title}</span>
                )}
                <span className="mt-0.5 block text-sm text-muted">
                  {categories[item.category]}, {formatDate(item.published_on ?? item.retrieved_at)}
                </span>
                {item.status === 'collected' && (
                  <Badge tone={newsStates.collected[1]}>{newsStates.collected[0]}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
        {sources.data.length > 0 ? (
          <div>
            <h3 className="font-semibold text-heading">Pages of the university</h3>
            <ul className="mt-1.5 grid gap-2">
              {sources.data.map((source) => (
                <li key={source.id}>
                  <Outside href={source.url}>{source.name}</Outside>
                  <span className="block text-sm text-muted">{lastCheck(source)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-muted">
            ShikkhaSetu does not read a page of this university yet. Look for notices on its
            official website.
          </p>
        )}
      </Card>
    </Section>
  )
}
