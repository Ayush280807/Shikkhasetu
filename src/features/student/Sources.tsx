import { Badge } from '@/components/ui/Badge'
import type { Citation } from './tutorStream'

const trust = {
  official: { label: 'Verified', tone: 'navy' },
  teacher: { label: 'Teacher-approved', tone: 'teal' },
  open_resource: { label: 'Open resource', tone: 'outline' },
} as const

/** The documents an answer refers to, with the exact page and a short extract. */
export function Sources({ citations, general }: { citations: Citation[]; general: boolean }) {
  if (!citations.length)
    return general ? (
      <p className="mt-3 text-sm text-muted">From general knowledge, without an official source.</p>
    ) : null
  return (
    <div className="mt-4 panel p-4 sm:p-5">
      <p className="font-semibold text-heading">Sources</p>
      <ol className="mt-2 grid gap-2">
        {citations.map((source) => (
          <li key={source.number}>
            <details className="soft-open">
              <summary className="py-1 text-ink hover:text-heading">
                [{source.number}] {source.title}, page {source.page}{' '}
                <Badge tone={trust[source.trust].tone}>{trust[source.trust].label}</Badge>
              </summary>
              <blockquote className="mt-2 border-l-3 border-edge pl-4 text-muted">
                {source.excerpt}…
              </blockquote>
              <p className="mt-1 text-sm text-muted">
                {[source.source, source.paper].filter(Boolean).join('. ')}
                {source.url && (
                  <>
                    {'. '}
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Open the original
                    </a>
                  </>
                )}
              </p>
            </details>
          </li>
        ))}
      </ol>
    </div>
  )
}
