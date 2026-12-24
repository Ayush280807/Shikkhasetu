import { ChevronDown } from 'lucide-react'
import { Card, Section } from '@/components/ui/Page'
import { OfficialPattern } from '@/features/student/OfficialPattern'
import { plural } from '@/lib/format'
import type { Paper } from './exam'

/** The units and topics of a paper, from the official document. */
export function PaperSyllabus({ paper }: { paper: Paper }) {
  const { units, version } = paper
  const source = (
    <a href={version.source_url} target="_blank" rel="noopener noreferrer" className="text-link">
      official document
    </a>
  )
  if (!units.length)
    return (
      <Section title="Syllabus">
        <p className="text-muted">
          The units of this paper have not been added. Open the {source}, or ask your college.
        </p>
      </Section>
    )
  return (
    <Section title="Syllabus">
      <Card>
        <ol className="grid divide-y divide-line">
          {units.map(({ number, title, hours, topics }) => (
            <li key={number} className="break-inside-avoid py-1 first:pt-0 last:pb-0">
              {topics.length ? (
                <details className="group soft-open" open={!paper.questions.length}>
                  <summary className="flex min-h-11 list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                    <UnitName number={number} title={title} hours={hours} />
                    <ChevronDown
                      aria-hidden="true"
                      className="ml-auto size-4.5 shrink-0 text-accent transition-transform duration-300 group-open:rotate-180 print:hidden"
                    />
                  </summary>
                  <ul className="mb-3 grid list-disc gap-1 pl-5 marker:text-muted">
                    {topics.map((topic) => (
                      <li key={topic}>{topic}</li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className="flex min-h-11 items-center">
                  <UnitName number={number} title={title} hours={hours} />
                </p>
              )}
            </li>
          ))}
        </ol>
      </Card>
      <p className="mt-3 text-sm text-muted">
        {version.checked
          ? 'An administrator compared this syllabus with the '
          : 'This syllabus has not been compared with the original by an administrator yet. For the exact words, open the '}
        {source}.
      </p>
    </Section>
  )
}

function UnitName({
  number,
  title,
  hours,
}: {
  number: number
  title: string
  hours: number | null
}) {
  return (
    <span>
      <span className="font-semibold text-heading">
        {number}. {title}
      </span>
      {hours !== null && <span className="text-sm text-muted">, {plural(hours, 'hour')}</span>}
    </span>
  )
}

/** Only where the university has published one pattern for all major papers of the course. */
export function PaperPattern({ paper: { version } }: { paper: Paper }) {
  return (
    version.pattern && (
      <Section title="The written examination">
        <OfficialPattern pattern={version.pattern} checked={version.checked} />
      </Section>
    )
  )
}
