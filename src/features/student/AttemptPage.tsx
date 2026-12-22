import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, TextArea, TextField } from '@/components/ui/fields'
import { Card, Page } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { backend, load, useAction } from '@/lib/data'
import { formatDateTime, percent, plural, type QuestionKind, questionKinds } from '@/lib/format'
import { db } from '@/lib/supabase'
import { ReportButton } from './ReportButton'

type Question = {
  id: string
  kind: QuestionKind
  prompt: string
  options: string[]
  hint: string
  points: number
  origin: 'ai' | 'author' | 'dataset'
  /** An administrator checked this question. */
  checked: boolean
  topic: string | null
  // Present only after submission.
  correct_option?: number | null
  model_answer?: string
  explanation?: string
  option?: number | null
  response?: string
  score?: number | null
  feedback?: string
  graded_by?: 'auto' | 'ai' | 'teacher' | null
}
type Attempt = {
  id: string
  status: 'in_progress' | 'grading' | 'graded'
  deadline: string | null
  submitted_at: string | null
  is_late: boolean
  score: number | null
  max_score: number | null
  assignment_id: string | null
  is_teacher: boolean
  quiz: { id: string; title: string; kind: 'practice' | 'test' | 'worksheet'; subject: string }
  questions: Question[]
}
type Answers = Record<string, { option?: number; response?: string }>

export function AttemptPage() {
  const { id } = useParams()
  const attempt = useQuery({
    queryKey: ['attempt', id],
    queryFn: () => load<Attempt>(db().rpc('get_attempt', { p_attempt: id })),
    // Reloading while someone is answering would gain nothing.
    refetchOnWindowFocus: false,
  })
  return (
    <Loaded query={attempt}>
      {(data) =>
        data.status === 'in_progress' ? <Taking attempt={data} /> : <Results attempt={data} />
      }
    </Loaded>
  )
}

/** Unsent answers are kept in this browser, so closing the page by accident loses nothing. */
const draftKey = (id: string) => `shikkhasetu-answers-${id}`
function readDraft(id: string): Answers {
  try {
    return JSON.parse(localStorage.getItem(draftKey(id)) ?? '{}')
  } catch {
    return {}
  }
}

function Taking({ attempt }: { attempt: Attempt }) {
  const [answers, setAnswers] = useState(() => readDraft(attempt.id))
  const [checked, setChecked] = useState(false)
  const isPractice = attempt.quiz.kind === 'practice'
  const submit = useAction(async () => {
    const status = await load<string>(
      db().rpc('submit_attempt', {
        p_attempt: attempt.id,
        p_answers: attempt.questions.map((q) => ({ question_id: q.id, ...answers[q.id] })),
      }),
    )
    localStorage.removeItem(draftKey(attempt.id))
    // The answers are safely stored now. If marking fails, the results page offers a retry.
    if (status === 'grading') {
      await backend('assist', { action: 'grade_attempt', attempt_id: attempt.id }).catch(() => {})
    }
  })
  const isAnswered = (q: Question) =>
    answers[q.id]?.option !== undefined || Boolean(answers[q.id]?.response?.trim())
  const unanswered = attempt.questions.filter((q) => !isAnswered(q)).length

  function answer(question: string, value: Answers[string]) {
    const next = { ...answers, [question]: value }
    setAnswers(next)
    setChecked(false)
    try {
      localStorage.setItem(draftKey(attempt.id), JSON.stringify(next))
    } catch {
      // Storage can be full or blocked. The answers on screen still work.
    }
  }

  return (
    <Page
      title={attempt.quiz.title}
      intro={`${attempt.quiz.subject}. ${plural(attempt.questions.length, 'question')}.`}
    >
      {attempt.deadline && (
        <Timer
          deadline={attempt.deadline}
          onEnd={() => !submit.isPending && !submit.isSuccess && submit.mutate()}
        />
      )}
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (unanswered && !checked) setChecked(true)
          else submit.mutate()
        }}
      >
        {attempt.questions.map((q, i) => (
          <Card key={q.id}>
            <fieldset className="min-w-0" disabled={submit.isPending}>
              <legend className="mb-2 flex flex-wrap items-center gap-2 font-semibold text-slate">
                Question {i + 1} of {attempt.questions.length}, {plural(q.points, 'point')}
                {q.origin === 'ai' && !q.checked && <Badge tone="sun">AI-generated</Badge>}
              </legend>
              <RichText>{q.prompt}</RichText>
              <div className="mt-4 grid gap-2.5">
                {q.kind === 'mcq' ? (
                  q.options.map((option, n) => (
                    <Choice
                      key={n}
                      type="radio"
                      name={q.id}
                      checked={answers[q.id]?.option === n}
                      onChange={() => answer(q.id, { option: n })}
                    >
                      <RichText>{option}</RichText>
                    </Choice>
                  ))
                ) : (
                  <TextArea
                    label={q.kind === 'code' ? 'Your code or algorithm' : 'Your answer'}
                    rows={q.kind === 'short' ? 3 : 9}
                    maxLength={10000}
                    spellCheck={q.kind !== 'code'}
                    style={q.kind === 'code' ? { fontFamily: 'monospace' } : undefined}
                    value={answers[q.id]?.response ?? ''}
                    onChange={(event) => answer(q.id, { response: event.target.value })}
                  />
                )}
              </div>
            </fieldset>
            {isPractice && q.hint && (
              <details className="mt-3">
                <summary className="w-fit cursor-pointer py-2 font-semibold text-teal-deep">
                  Show a hint
                </summary>
                <RichText>{q.hint}</RichText>
              </details>
            )}
          </Card>
        ))}
        {checked && unanswered > 0 && (
          <Notice tone="warning">
            You have not answered {plural(unanswered, 'question')}. Press submit again if you want
            to hand it in anyway.
          </Notice>
        )}
        <ActionError error={submit.error} />
        <Button type="submit" busy={submit.isPending} className="justify-self-start">
          {submit.isPending ? 'Submitting and marking' : 'Submit answers'}
        </Button>
      </form>
    </Page>
  )
}

function Timer({ deadline, onEnd }: { deadline: string; onEnd: () => void }) {
  const [left, setLeft] = useState(() => new Date(deadline).getTime() - Date.now())
  useEffect(() => {
    const timer = setInterval(() => setLeft(new Date(deadline).getTime() - Date.now()), 1000)
    return () => clearInterval(timer)
  }, [deadline])
  const over = left <= 0
  useEffect(() => {
    if (over) onEnd()
    // Hands in once, at the moment time runs out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over])
  const seconds = Math.max(Math.ceil(left / 1000), 0)
  return (
    <p
      role="timer"
      className={`sticky top-18 z-10 w-fit rounded-lg px-4 py-2 font-semibold tabular-nums lg:top-3 ${seconds < 60 ? 'bg-danger-soft text-danger' : 'bg-navy text-white'}`}
    >
      {over
        ? 'Time is up. Handing in your answers.'
        : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} left`}
    </p>
  )
}

function Results({ attempt }: { attempt: Attempt }) {
  const mark = useAction(() =>
    backend('assist', { action: 'grade_attempt', attempt_id: attempt.id }),
  )
  const result = percent(attempt.score, attempt.max_score)
  return (
    <Page
      title={attempt.quiz.title}
      intro={`${attempt.quiz.subject}. Submitted ${formatDateTime(attempt.submitted_at!)}${attempt.is_late ? ', after the time limit' : ''}.`}
      actions={
        attempt.is_teacher ? (
          <ButtonLink to={`/teach/assignments/${attempt.assignment_id}`} variant="secondary">
            All submissions
          </ButtonLink>
        ) : (
          <ButtonLink to="/app/practice" variant="secondary">
            Practise again
          </ButtonLink>
        )
      }
    >
      {attempt.status === 'graded' ? (
        <p className="font-display text-4xl font-bold text-navy">
          {attempt.score} out of {attempt.max_score}
          <span className="ml-3 text-xl font-semibold text-slate">{result}%</span>
        </p>
      ) : (
        <Notice tone="warning">
          <p>Your answers are saved, but the written ones have not been marked yet.</p>
          {!attempt.is_teacher && (
            <Button
              size="small"
              className="mt-3"
              busy={mark.isPending}
              onClick={() => mark.mutate()}
            >
              Mark them now
            </Button>
          )}
          {mark.error && <p className="mt-2 text-danger">{mark.error.message}</p>}
        </Notice>
      )}
      <ol className="grid gap-5">
        {attempt.questions.map((q, i) => (
          <li key={q.id}>
            <Card>
              <div className="mb-2 flex flex-wrap items-center gap-2 font-semibold text-slate">
                Question {i + 1}: {q.score ?? 'not marked'}
                {q.score !== null && ` of ${q.points}`}
                {q.graded_by === 'ai' && <Badge tone="sun">Marked by AI</Badge>}
                {q.graded_by === 'teacher' && <Badge tone="teal">Marked by teacher</Badge>}
              </div>
              <RichText>{q.prompt}</RichText>
              {q.kind === 'mcq' ? (
                <ul className="mt-3 grid gap-2">
                  {q.options.map((option, n) => {
                    const chosen = q.option === n
                    const correct = q.correct_option === n
                    return (
                      <li
                        key={n}
                        className={`rounded-lg border px-4 py-2.5 ${correct ? 'border-teal bg-teal-soft' : chosen ? 'border-danger/40 bg-danger-soft' : 'border-line'}`}
                      >
                        <RichText>{option}</RichText>
                        {(correct || chosen) && (
                          <span className="text-sm font-semibold">
                            {correct ? 'Correct answer' : ''}
                            {correct && chosen ? ', and ' : ''}
                            {chosen ? (correct ? 'your answer' : 'Your answer') : ''}
                          </span>
                        )}
                      </li>
                    )
                  })}
                  {q.option == null && (
                    <li className="text-slate">You did not answer this question.</li>
                  )}
                </ul>
              ) : (
                <div className="mt-4 grid gap-4">
                  <Part
                    title={
                      attempt.is_teacher
                        ? `${questionKinds[q.kind]}: student’s answer`
                        : 'Your answer'
                    }
                  >
                    <p className="break-words whitespace-pre-wrap">
                      {q.response || 'No answer was given.'}
                    </p>
                  </Part>
                  {q.feedback && (
                    <Part title="Feedback">
                      <RichText>{q.feedback}</RichText>
                    </Part>
                  )}
                  {q.model_answer && (
                    <Part title="Model answer">
                      <RichText>{q.model_answer}</RichText>
                    </Part>
                  )}
                </div>
              )}
              {q.explanation && (
                <div className="mt-4">
                  <Part title="Explanation">
                    <RichText>{q.explanation}</RichText>
                  </Part>
                </div>
              )}
              {attempt.is_teacher && q.kind !== 'mcq' ? (
                <TeacherMark attempt={attempt.id} question={q} />
              ) : (
                !attempt.is_teacher && <ReportButton questionId={q.id} />
              )}
            </Card>
          </li>
        ))}
      </ol>
    </Page>
  )
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-semibold text-navy">{title}</p>
      {children}
    </div>
  )
}

function TeacherMark({ attempt, question }: { attempt: string; question: Question }) {
  const save = useAction((form: FormData) =>
    load(
      db().rpc('grade_answer', {
        p_attempt: attempt,
        p_question: question.id,
        p_score: Number(form.get('score')),
        p_feedback: form.get('feedback'),
      }),
    ),
  )
  return (
    <form
      className="mt-4 grid gap-3 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(new FormData(event.currentTarget))
      }}
    >
      <TextField
        label={`Mark out of ${question.points}`}
        name="score"
        type="number"
        min={0}
        max={question.points}
        step={0.5}
        required
        defaultValue={question.score ?? ''}
        className="max-w-40"
      />
      <TextArea
        label="Feedback"
        name="feedback"
        rows={2}
        maxLength={4000}
        defaultValue={question.feedback}
      />
      <ActionError error={save.error} />
      <Button
        type="submit"
        size="small"
        variant="secondary"
        busy={save.isPending}
        className="justify-self-start"
      >
        Save mark
      </Button>
    </form>
  )
}
