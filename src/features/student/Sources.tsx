import { Badge } from '@/components/ui/Badge'
import type { Citation } from './tutorStream'

const trust = {
  official: { label: 'Verified', tone: 'navy' },
  teacher: { label: 'Teacher-approved', tone: 'teal' },
  open_resource: { label: 'Open resource', tone: 'outline' },
} as const

/** The documents an answer refers to, with the exact page and a short extract. */
export function Sources({ citations }: { citations: Citation[] }) {
  if (!citations.length) return null
  return (
    <div className="mt-4 rounded-lg border border-line bg-white p-4">
      <p className="font-semibold text-navy">Sources</p>
      <ol className="mt-2 grid gap-2">
        {citations.map((source) => (
          <li key={source.number}>
            <details>
              <summary className="cursor-pointer">
                [{source.number}] {source.title}, page {source.page}{' '}
                <Badge tone={trust[source.trust].tone}>{trust[source.trust].label}</Badge>
              </summary>
              <blockquote className="mt-2 border-l-3 border-line pl-4 text-slate">
                {source.excerpt}…
              </blockquote>
              <p className="mt-1 text-sm text-slate">
                {source.source}
                {source.url && (
                  <>
                    {'. '}
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-teal-deep underline"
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
