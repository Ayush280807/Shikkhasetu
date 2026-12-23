import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { QuestionGenerator } from '@/components/QuestionGenerator'
import { Button } from '@/components/ui/Button'
import { ActionError, Empty, Loaded } from '@/components/ui/feedback'
import { Select } from '@/components/ui/fields'
import { Card, Page } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { difficulties } from '@/lib/format'
import { db } from '@/lib/supabase'
import { type Subject, useMySubjects, useUnits } from './academics'

/** Starts a quiz, or continues one that is unfinished, and opens it. */
export function useOpenQuiz() {
  const navigate = useNavigate()
  const queries = useQueryClient()
  return async (quiz: string, assignment: string | null = null) => {
    const attempt = await load<string>(
      db().rpc('start_attempt', { p_quiz: quiz, p_assignment: assignment }),
    )
    void queries.invalidateQueries({ queryKey: ['attempts'] })
    navigate(`/app/attempt/${attempt}`)
  }
}

export function PracticePage() {
  const [params] = useSearchParams()
  const subjects = useMySubjects(params.get('subject'))
  return (
    <Page
      title="Practice"
      intro="Use questions that were checked by an administrator, or have the AI write new ones."
    >
      <Loaded query={subjects}>
        {(list) =>
          list.length ? (
            <Choices subjects={list} />
          ) : (
            <Empty title="Add your subjects first">
              <Link to="/app/subjects" className="text-link">
                Open your subjects
              </Link>
            </Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

function Choices({ subjects }: { subjects: Subject[] }) {
  const me = useMe()
  const [params] = useSearchParams()
  const open = useOpenQuiz()
  const [subject, setSubject] = useState(params.get('subject') ?? subjects[0]!.id)
  const units = useUnits(subject)
  const bank = useAction(async (form: FormData) => {
    const quiz = await load<string>(
      db().rpc('create_practice', {
        p_subject: subject,
        p_topic: form.get('topic') || null,
        p_difficulty: Number(form.get('difficulty')) || null,
        p_count: Number(form.get('count')),
      }),
    )
    await open(quiz)
  })
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.35fr]">
      <Card>
        <h2 className="text-xl font-bold">Question bank</h2>
        <p className="mt-1 text-muted">Checked questions. This does not use your AI requests.</p>
        <form
          className="mt-4 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            bank.mutate(new FormData(event.currentTarget))
          }}
        >
          <Select
            label="Subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            options={subjects.map((s) => [s.id, s.name])}
          />
          <Select
            key={`${subject}${units.isSuccess}`}
            label="Topic"
            name="topic"
            defaultValue={params.get('topic') ?? ''}
            options={[
              ['', 'All topics'],
              ...(units.data ?? []).flatMap((u) => u.topics.map((t) => [t.id, t.name] as const)),
            ]}
          />
          <Select
            label="Difficulty"
            name="difficulty"
            options={[['', 'Any'], ...Object.entries(difficulties)]}
          />
          <Select
            label="Questions"
            name="count"
            defaultValue="5"
            options={['5', '10', '20'].map((n) => [n, `Up to ${n}`])}
          />
          <ActionError error={bank.error} />
          <Button type="submit" busy={bank.isPending} className="justify-self-start">
            Start
          </Button>
        </form>
      </Card>
      <Card>
        <h2 className="text-xl font-bold">New questions from AI</h2>
        <p className="mb-4 mt-1 text-muted">
          Written for you now. Nobody has checked them, so report anything that looks wrong.
        </p>
        <QuestionGenerator
          subjects={subjects}
          subject={params.get('subject') ?? ''}
          topic={params.get('topic') ?? ''}
          language={me.language ?? 'en'}
          makeQuiz
          onDone={(result) => void open(result.quiz_id!)}
        />
      </Card>
    </div>
  )
}
