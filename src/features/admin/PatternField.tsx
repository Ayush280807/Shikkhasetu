import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/feedback'
import { Choice, TextField } from '@/components/ui/fields'
import type { ExamPattern } from '@/features/student/academics'
import { plural } from '@/lib/format'

/** What stands in the fields while somebody types. */
type Group = Record<'name' | 'marks' | 'ask' | 'answer', string>
type Draft = Record<'marks' | 'minutes' | 'source_url', string> & { groups: Group[] }
const MOST_GROUPS = 10

const draftOf = (pattern: ExamPattern | null): Draft => ({
  marks: String(pattern?.marks ?? ''),
  minutes: String(pattern?.minutes ?? ''),
  source_url: pattern?.source_url ?? '',
  groups: (pattern?.groups ?? [{ name: '', marks: '', ask: '', answer: '' }]).map((group) => ({
    name: group.name,
    marks: String(group.marks),
    ask: String(group.ask),
    answer: String(group.answer),
  })),
})
const patternOf = (draft: Draft): ExamPattern => ({
  marks: Number(draft.marks),
  ...(draft.minutes && { minutes: Number(draft.minutes) }),
  source_url: draft.source_url.trim(),
  groups: draft.groups.map((group) => ({
    name: group.name.trim(),
    marks: Number(group.marks),
    ask: Number(group.ask),
    answer: Number(group.answer),
  })),
})

/** The groups of an examination, one line each. A hidden field hands the result to the form. */
export function PatternField({ name, start }: { name: string; start: ExamPattern | null }) {
  const [isKnown, setIsKnown] = useState(start !== null)
  const [draft, setDraft] = useState(() => draftOf(start))
  const change = (part: Partial<Draft>) => setDraft({ ...draft, ...part })
  const changeGroup = (index: number, part: Partial<Group>) =>
    change({ groups: draft.groups.map((g, i) => (i === index ? { ...g, ...part } : g)) })

  const pattern = patternOf(draft)
  const sum = pattern.groups.reduce((total, g) => total + g.marks * g.answer, 0)
  return (
    <fieldset className="grid gap-4 rounded-xl border border-line p-4 sm:p-5">
      <legend className="px-1.5 font-semibold text-heading">Examination pattern</legend>
      <input type="hidden" name={name} value={isKnown ? JSON.stringify(pattern) : ''} />
      <Choice checked={isKnown} onChange={(event) => setIsKnown(event.target.checked)}>
        An official document describes the written examinations of this syllabus
      </Choice>
      {isKnown && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Full marks"
              type="number"
              required
              min={1}
              max={1000}
              value={draft.marks}
              onChange={(event) => change({ marks: event.target.value })}
            />
            <TextField
              label="Time in minutes"
              type="number"
              hint="Leave it empty if the document does not say it."
              min={10}
              max={600}
              value={draft.minutes}
              onChange={(event) => change({ minutes: event.target.value })}
            />
            <TextField
              label="Address of the document"
              className="sm:col-span-2"
              type="url"
              required
              pattern="https://\S+"
              maxLength={500}
              placeholder="https://"
              value={draft.source_url}
              onChange={(event) => change({ source_url: event.target.value })}
            />
          </div>
          <ul className="grid gap-4">
            {draft.groups.map((group, i) => (
              <li
                key={i}
                className="grid grid-cols-2 items-end gap-3 border-t border-line pt-4 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
              >
                <TextField
                  label="Group"
                  className="col-span-2 sm:col-span-1"
                  required
                  maxLength={40}
                  placeholder="Group A"
                  value={group.name}
                  onChange={(event) => changeGroup(i, { name: event.target.value })}
                />
                <TextField
                  label="Marks each"
                  type="number"
                  required
                  min={0.5}
                  max={200}
                  step={0.5}
                  value={group.marks}
                  onChange={(event) => changeGroup(i, { marks: event.target.value })}
                />
                <TextField
                  label="Asked"
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={group.ask}
                  onChange={(event) => changeGroup(i, { ask: event.target.value })}
                />
                <TextField
                  label="To answer"
                  type="number"
                  required
                  min={1}
                  max={group.ask || 100}
                  value={group.answer}
                  onChange={(event) => changeGroup(i, { answer: event.target.value })}
                />
                <button
                  type="button"
                  aria-label={`Remove ${group.name || `group ${i + 1}`}`}
                  title="Remove"
                  disabled={draft.groups.length === 1}
                  onClick={() => change({ groups: draft.groups.filter((_, n) => n !== i) })}
                  className="mb-0.5 grid size-11 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-danger disabled:cursor-default disabled:opacity-40"
                >
                  <Trash2 aria-hidden="true" className="size-4.5" />
                </button>
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            size="small"
            className="justify-self-start"
            disabled={draft.groups.length >= MOST_GROUPS}
            onClick={() =>
              change({ groups: [...draft.groups, { name: '', marks: '', ask: '', answer: '' }] })
            }
          >
            Add a group
          </Button>
          {sum > 0 && pattern.marks > 0 && sum !== pattern.marks && (
            <Notice tone="warning">
              The groups add up to {plural(sum, 'mark')}, not {pattern.marks}. Compare them with the
              document.
            </Notice>
          )}
        </>
      )}
    </fieldset>
  )
}
