import { useState } from 'react'
import { AiNotice } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ActionError } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Select, TextField } from '@/components/ui/fields'
import { type Subject, useUnits } from '@/features/student/academics'
import { backend, useAction } from '@/lib/data'
import { difficulties, questionKinds } from '@/lib/format'
import { useLanguages } from '@/lib/platform'

type Generated = { question_ids: string[]; quiz_id: string | null }

/** The form for AI-written questions. Students get a quiz; teachers and admins get drafts. */
export function QuestionGenerator({
  subjects,
  subject: startSubject = '',
  topic: startTopic = '',
  makeQuiz,
  language = 'en',
  onDone,
}: {
  subjects: Subject[]
  subject?: string
  topic?: string
  makeQuiz: boolean
  language?: string
  onDone: (result: Generated) => void
}) {
  const [subject, setSubject] = useState(startSubject || (subjects[0]?.id ?? ''))
  const units = useUnits(subject)
  const offered = useLanguages()
  const generate = useAction((form: FormData) => {
    const minutes = Number(form.get('minutes') ?? 0)
    return backend<Generated>('assist', {
      action: 'generate_questions',
      request_id: crypto.randomUUID(),
      subject_id: subject,
      topic_id: form.get('topic') || null,
      focus: form.get('focus') || null,
      count: Number(form.get('count')),
      difficulty: Number(form.get('difficulty')),
      kinds: form.getAll('kinds'),
      language: form.get('language'),
      minutes: minutes || null,
      make_quiz: makeQuiz,
    })
  }, onDone)

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        generate.mutate(new FormData(event.currentTarget))
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {subjects.length > 1 && (
          <Select
            label="Subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            options={subjects.map((s) => [s.id, s.name])}
          />
        )}
        {units.data?.length === 0 ? (
          <TextField
            label="Topic (optional)"
            name="focus"
            maxLength={200}
            placeholder="Leave empty for the whole subject"
          />
        ) : (
          <Select
            // Topics load after the subject, so the field is rebuilt to pick up its starting value.
            key={`${subject}${units.isSuccess}`}
            label="Topic"
            name="topic"
            defaultValue={startTopic}
            options={[
              ['', 'All topics'],
              ...(units.data ?? []).flatMap((u) => u.topics.map((t) => [t.id, t.name] as const)),
            ]}
          />
        )}
        <Select
          label="Difficulty"
          name="difficulty"
          defaultValue="2"
          options={Object.entries(difficulties)}
        />
        <Select
          label="Questions"
          name="count"
          defaultValue="5"
          options={['3', '5', '8', '10'].map((n) => [n, n])}
        />
        <Select label="Language" name="language" defaultValue={language} options={offered} />
        {makeQuiz && (
          <Select
            label="Time limit"
            name="minutes"
            defaultValue="0"
            options={[
              ['0', 'No limit (practice)'],
              ['10', '10 minutes'],
              ['20', '20 minutes'],
              ['30', '30 minutes'],
              ['60', '60 minutes'],
            ]}
          />
        )}
      </div>
      <ChoiceGroup legend="Question types">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {Object.entries(questionKinds).map(([kind, label]) => (
            <Choice key={kind} name="kinds" value={kind} defaultChecked={kind === 'mcq'}>
              {label}
            </Choice>
          ))}
        </div>
      </ChoiceGroup>
      {generate.error ? <ActionError error={generate.error} /> : <AiNotice feature="questions" />}
      <div>
        <Button type="submit" busy={generate.isPending}>
          {generate.isPending ? 'Writing questions' : 'Write questions with AI'}
        </Button>
        <p className="mt-2 text-sm text-muted">
          This can take up to a minute and uses one AI request.
        </p>
      </div>
    </form>
  )
}
