import { Card } from '@/components/ui/Page'
import { plural } from '@/lib/format'
import type { ExamPattern } from './academics'

const inHours = (minutes: number) =>
  minutes % 60 ? `${minutes} minutes` : plural(minutes / 60, 'hour')

/** How a written examination is built, as an official document describes it. */
export function OfficialPattern({
  pattern,
  checked,
}: {
  pattern: ExamPattern
  /** Whether somebody has compared it with the document. */
  checked: boolean
}) {
  return (
    <Card>
      <p className="text-lg font-semibold text-heading">
        {plural(pattern.marks, 'mark')}
        {pattern.minutes && ` in ${inHours(pattern.minutes)}`}
      </p>
      <ul className="mt-3 grid gap-1.5">
        {pattern.groups.map(({ name, ask, answer, marks }) => (
          <li key={name}>
            <strong>{name}:</strong>{' '}
            {answer === ask ? `all ${plural(ask, 'question')}` : `${answer} of ${ask} questions`},{' '}
            {plural(marks, 'mark')} each
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">
        {checked ? 'Compared with the' : 'Not checked by an administrator yet. Compare it with the'}{' '}
        <a
          href={pattern.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-link"
        >
          official document
        </a>
        . It is the usual pattern of written examinations in this syllabus. Practical papers and
        internal tests can differ.
      </p>
    </Card>
  )
}
