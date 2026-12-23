import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ActionError } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Select, TextArea, TextField } from '@/components/ui/fields'
import { useUnits } from '@/features/student/academics'
import { load, useAction, UserError } from '@/lib/data'
import { difficulties, type QuestionKind, questionKinds } from '@/lib/format'
import { db } from '@/lib/supabase'
import type { BankQuestion } from './questions'

/** Writes a new question or edits an existing one, including its answer. */
export function QuestionEditor({
  subject,
  question,
  canApprove = false,
  onClose,
}: {
  subject: string
  question: BankQuestion | null
  canApprove?: boolean
  onClose: () => void
}) {
  const units = useUnits(subject)
  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? 'mcq')
  const [options, setOptions] = useState(() =>
    Array.from({ length: 4 }, (_, i) => question?.options[i] ?? ''),
  )
  const [correct, setCorrect] = useState(question?.correct_option ?? null)
  const save = useAction(async (form: Record<string, string>) => {
    // Options 3 and 4 may stay empty, so the position of the correct one can move.
    const filled = options.map((text, i) => ({ text: text.trim(), i })).filter((o) => o.text)
    const position = filled.findIndex((o) => o.i === correct)
    if (kind === 'mcq' && position < 0) throw new UserError('The correct option is empty.')
    await load(
      db().rpc('save_question', {
        p_question: {
          id: question?.id ?? null,
          subject_id: subject,
          topic_id: form.topic || null,
          kind,
          difficulty: Number(form.difficulty),
          points: Number(form.points),
          prompt: form.prompt,
          hint: form.hint,
          options: kind === 'mcq' ? filled.map((o) => o.text) : [],
          correct_option: kind === 'mcq' ? position : null,
          model_answer: form.model_answer ?? '',
          explanation: form.explanation,
          in_bank: canApprove ? form.in_bank === 'on' : null,
        },
      }),
    )
  }, onClose)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          value={kind}
          onChange={(event) => setKind(event.target.value as QuestionKind)}
          options={Object.entries(questionKinds)}
        />
        <Select
          key={String(units.isSuccess)}
          label="Topic"
          name="topic"
          defaultValue={question?.topic_id ?? ''}
          options={[
            ['', 'No topic'],
            ...(units.data ?? []).flatMap((u) => u.topics.map((t) => [t.id, t.name] as const)),
          ]}
        />
        <Select
          label="Difficulty"
          name="difficulty"
          defaultValue={String(question?.difficulty ?? 2)}
          options={Object.entries(difficulties)}
        />
        <TextField
          label="Points"
          name="points"
          type="number"
          min={1}
          max={20}
          required
          defaultValue={question?.points ?? 1}
        />
      </div>
      <TextArea
        label="Question"
        name="prompt"
        rows={4}
        required
        minLength={5}
        maxLength={4000}
        defaultValue={question?.prompt}
        hint="You can use Markdown, and $...$ for maths."
      />
      {kind === 'mcq' ? (
        <ChoiceGroup legend="Options" hint="Select the correct one. The last two can stay empty.">
          <div className="grid gap-2.5">
            {options.map((option, i) => (
              <div key={i} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="correct"
                  required
                  aria-label={`Option ${i + 1} is correct`}
                  checked={correct === i}
                  onChange={() => setCorrect(i)}
                  className="tick size-5 shrink-0 cursor-pointer"
                />
                <input
                  aria-label={`Option ${i + 1}`}
                  required={i < 2}
                  maxLength={500}
                  value={option}
                  onChange={(event) =>
                    setOptions(options.map((o, n) => (n === i ? event.target.value : o)))
                  }
                  className="h-12 w-full rounded-lg border border-edge bg-surface px-3.5"
                />
              </div>
            ))}
          </div>
        </ChoiceGroup>
      ) : (
        <TextArea
          label="Model answer"
          name="model_answer"
          rows={5}
          required
          maxLength={8000}
          defaultValue={question?.model_answer}
          hint="The AI marks written answers against this."
        />
      )}
      <TextArea
        label="Explanation"
        name="explanation"
        rows={3}
        maxLength={8000}
        defaultValue={question?.explanation}
        hint="Students see this after they submit."
      />
      <TextField label="Hint" name="hint" maxLength={1000} defaultValue={question?.hint} />
      {canApprove && (
        <Choice name="in_bank" defaultChecked={question?.in_bank}>
          <span className="font-semibold text-heading">Add to the question bank</span>
          <span className="block text-sm text-muted">
            I checked the question and its answer. Every student can practise with it.
          </span>
        </Choice>
      )}
      <ActionError error={save.error} />
      <div className="flex gap-3">
        <Button type="submit" busy={save.isPending}>
          Save question
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
