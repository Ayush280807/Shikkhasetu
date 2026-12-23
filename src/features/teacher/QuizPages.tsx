import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { SubjectPicker, useLastSubject } from '@/components/SubjectPicker'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Choice, Select, TextField } from '@/components/ui/fields'
import { Card, List, Page, Section } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { useSubject } from '@/features/student/academics'
import { load, useAction } from '@/lib/data'
import { formatDate, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { QuestionShelf } from './QuestionShelf'
import { type BankQuestion, withAnswers } from './questions'

export type Quiz = {
  id: string
  title: string
  subject_id: string
  kind: 'practice' | 'test' | 'worksheet'
  time_limit_minutes: number | null
  created_at: string
}

export function useMyQuizzes() {
  const me = useMe()
  return useQuery({
    queryKey: ['my-quizzes'],
    queryFn: () =>
      load<Quiz[]>(
        db()
          .from('quizzes')
          .select('id, title, subject_id, kind, time_limit_minutes, created_at')
          .eq('owner_id', me.id)
          .in('kind', ['test', 'worksheet'])
          .order('created_at', { ascending: false })
          .limit(200),
      ),
  })
}

export function TeacherQuizzesPage() {
  const quizzes = useMyQuizzes()
  const remove = useAction((id: string) => load(db().from('quizzes').delete().eq('id', id)))
  return (
    <Page
      title="Quizzes and worksheets"
      intro="Collect questions into a quiz to set online, or a worksheet to print."
      actions={<ButtonLink to="/teach/quizzes/new">New quiz or worksheet</ButtonLink>}
    >
      <ActionError error={remove.error} />
      <Loaded query={quizzes}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((quiz) => (
                <li key={quiz.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <div className="min-w-56 flex-1">
                    <Link
                      to={`/teach/quizzes/${quiz.id}`}
                      className="font-semibold text-heading underline-offset-4 hover:underline"
                    >
                      {quiz.title}
                    </Link>
                    <p className="text-sm text-muted">
                      {quiz.kind === 'worksheet' ? 'Worksheet' : 'Quiz'}
                      {quiz.time_limit_minutes && `, ${quiz.time_limit_minutes} minutes`}, made on{' '}
                      {formatDate(quiz.created_at)}
                    </p>
                  </div>
                  <ButtonLink to={`/teach/quizzes/${quiz.id}/print`} variant="secondary">
                    Print
                  </ButtonLink>
                  <ConfirmButton
                    label="Delete"
                    title={`Delete “${quiz.title}”?`}
                    confirm="Delete"
                    busy={remove.isPending && remove.variables === quiz.id}
                    onConfirm={() => remove.mutate(quiz.id)}
                  >
                    The questions stay in your list. A quiz that is set as an assignment cannot be
                    deleted until you delete the assignment.
                  </ConfirmButton>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="Nothing here yet">
              Start with a few questions, then collect them into a quiz.
            </Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

const useQuiz = (id: string | undefined) =>
  useQuery({
    queryKey: ['quiz', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const [quiz, links] = await Promise.all([
        load<Quiz>(db().from('quizzes').select('*').eq('id', id!).single()),
        load<{ question_id: string }[]>(
          db().from('quiz_questions').select('question_id').eq('quiz_id', id!).order('position'),
        ),
      ])
      const found = await withAnswers(
        await load<BankQuestion[]>(
          db()
            .from('questions')
            .select('*')
            .in(
              'id',
              links.map((l) => l.question_id),
            ),
        ),
      )
      return {
        quiz,
        questions: links.flatMap((l) => found.find((q) => q.id === l.question_id) ?? []),
      }
    },
  })

export function QuizEditorPage() {
  const { id } = useParams()
  const quiz = useQuiz(id)
  if (id && !quiz.data)
    return (
      <Page title="Quiz">
        <Loaded query={quiz}>{() => null}</Loaded>
      </Page>
    )
  return <Editor quiz={quiz.data?.quiz} questions={quiz.data?.questions ?? []} />
}

function Editor({ quiz, questions }: { quiz?: Quiz; questions: BankQuestion[] }) {
  const navigate = useNavigate()
  const [last, setLast] = useLastSubject()
  const subject = quiz?.subject_id ?? last
  const name = useSubject(quiz?.subject_id).data?.name
  const [picked, setPicked] = useState(questions)
  const [shelf, setShelf] = useState<'mine' | 'bank'>('mine')
  const save = useAction(
    (form: Record<string, string>) =>
      load<string>(
        db().rpc('save_quiz', {
          p_id: quiz?.id ?? null,
          p_subject: subject,
          p_title: form.title,
          p_kind: form.kind,
          p_minutes: Number(form.minutes) || null,
          p_questions: picked.map((q) => q.id),
        }),
      ),
    () => navigate('/teach/quizzes'),
  )
  const move = (from: number, to: number) => {
    const next = [...picked]
    next.splice(to, 0, ...next.splice(from, 1))
    setPicked(next)
  }
  return (
    <Page
      title={quiz ? quiz.title : 'New quiz or worksheet'}
      back={{ to: '/teach/quizzes', label: 'Quizzes and worksheets' }}
      intro={name}
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(
            Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
          )
        }}
      >
        <Card className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Title"
            name="title"
            required
            minLength={2}
            maxLength={160}
            defaultValue={quiz?.title}
          />
          <Select
            label="Type"
            name="kind"
            defaultValue={quiz?.kind ?? 'test'}
            options={[
              ['test', 'Quiz: no hints'],
              ['worksheet', 'Worksheet'],
            ]}
          />
          <TextField
            label="Time limit in minutes"
            name="minutes"
            type="number"
            min={1}
            max={300}
            defaultValue={quiz?.time_limit_minutes ?? ''}
            hint="Leave empty for no limit."
          />
          {!quiz && (
            <SubjectPicker
              className="sm:col-span-2"
              value={subject}
              onChange={(id) => {
                setLast(id)
                setPicked([])
              }}
            />
          )}
        </Card>
        <Section
          title={`${plural(picked.length, 'question')} chosen, ${plural(
            picked.reduce((sum, q) => sum + q.points, 0),
            'point',
          )}`}
        >
          {picked.length ? (
            <List>
              {picked.map((q, i) => (
                <li key={q.id} className="flex flex-wrap items-center gap-2 px-5 py-3">
                  <span className="min-w-48 flex-1">
                    {i + 1}. <span className="line-clamp-2 inline">{q.prompt.slice(0, 120)}</span>
                  </span>
                  <Button
                    variant="quiet"
                    size="small"
                    disabled={i === 0}
                    aria-label={`Move question ${i + 1} up`}
                    onClick={() => move(i, i - 1)}
                  >
                    Up
                  </Button>
                  <Button
                    variant="quiet"
                    size="small"
                    disabled={i === picked.length - 1}
                    aria-label={`Move question ${i + 1} down`}
                    onClick={() => move(i, i + 1)}
                  >
                    Down
                  </Button>
                  <Button
                    variant="quiet"
                    size="small"
                    aria-label={`Remove question ${i + 1}`}
                    onClick={() => setPicked(picked.filter((x) => x.id !== q.id))}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="Choose questions from the list below" />
          )}
        </Section>
        <ActionError error={save.error} />
        <Button
          type="submit"
          busy={save.isPending}
          disabled={!picked.length}
          className="justify-self-start"
        >
          Save
        </Button>
      </form>
      <Section title="Add questions">
        <Select
          label="Choose from"
          className="mb-4 max-w-md"
          value={shelf}
          onChange={(event) => setShelf(event.target.value as 'mine' | 'bank')}
          options={[
            ['mine', 'Your questions'],
            ['bank', 'The checked question bank'],
          ]}
        />
        {subject ? (
          <QuestionShelf
            key={`${shelf}${subject}`}
            shelf={shelf}
            subject={subject}
            readOnly
            extra={(question) => (
              <Choice
                checked={picked.some((q) => q.id === question.id)}
                onChange={(event) =>
                  setPicked(
                    event.target.checked
                      ? [...picked, question]
                      : picked.filter((q) => q.id !== question.id),
                  )
                }
              >
                Use this question
              </Choice>
            )}
          />
        ) : (
          <Empty title="Choose a subject first" />
        )}
      </Section>
    </Page>
  )
}

/** A clean page for paper. The answer key is printed only when it is switched on. */
export function QuizPrintPage() {
  const { id } = useParams()
  const quiz = useQuiz(id)
  const [params, setParams] = useSearchParams()
  const answers = params.has('answers')
  return (
    <Loaded query={quiz}>
      {({ quiz: info, questions }) => (
        <Page
          title={info.title}
          back={{ to: '/teach/quizzes', label: 'Quizzes and worksheets' }}
          intro={
            <>
              {plural(
                questions.reduce((sum, q) => sum + q.points, 0),
                'point',
              )}
              {info.time_limit_minutes && `, ${info.time_limit_minutes} minutes`}
              {!answers && (
                <span className="mt-4 hidden print:block">
                  Name: ______________________ Roll number: ______________
                </span>
              )}
            </>
          }
          actions={
            <div className="flex gap-3 print:hidden">
              <Button onClick={() => window.print()}>Print</Button>
              <Button
                variant="secondary"
                onClick={() => setParams(answers ? {} : { answers: '1' }, { replace: true })}
              >
                {answers ? 'Hide answers' : 'Show answers'}
              </Button>
            </div>
          }
        >
          <ol className="grid gap-6">
            {questions.map((q, i) => (
              <li key={q.id} className="break-inside-avoid">
                <p className="font-semibold text-muted">
                  {i + 1}. {plural(q.points, 'point')}
                </p>
                <RichText>{q.prompt}</RichText>
                {q.kind === 'mcq' ? (
                  <ol className="mt-2 grid list-[upper-alpha] gap-1 pl-7">
                    {q.options.map((option, n) => (
                      <li key={n} className={answers && q.correct_option === n ? 'font-bold' : ''}>
                        <RichText>{option}</RichText>
                      </li>
                    ))}
                  </ol>
                ) : (
                  !answers && (
                    <div className={`hidden print:block ${q.kind === 'short' ? 'h-24' : 'h-60'}`} />
                  )
                )}
                {answers && (
                  <div className="mt-2 border-l-3 border-edge pl-4">
                    {q.kind === 'mcq' && (
                      <p>Answer: {String.fromCharCode(65 + (q.correct_option ?? 0))}</p>
                    )}
                    {q.model_answer && <RichText>{q.model_answer}</RichText>}
                    {q.explanation && <RichText>{q.explanation}</RichText>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </Page>
      )}
    </Loaded>
  )
}
