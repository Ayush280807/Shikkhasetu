import { useQuery } from '@tanstack/react-query'
import { Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useLocation, useParams } from 'react-router'
import { SubjectPicker } from '@/components/SubjectPicker'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, Disclosure, List, Page, Pager, RowLink, Section } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { asList, type ExamQuestion, inParts } from '@/features/exam/exam'
import { useStreams } from '@/features/student/academics'
import { useAddress } from '@/lib/address'
import { load, loadChange, loadPage, useAction } from '@/lib/data'
import { type Language, languages, plural } from '@/lib/format'
import { db } from '@/lib/supabase'

type QuestionSet = {
  id: string
  slug: string
  title: string
  verification: 'verified' | 'unverified'
}
type Row = ExamQuestion & { position: number }
const setColumns = 'id, slug, title, verification'
const SIZE = 30
const status = (set: QuestionSet) =>
  set.verification === 'verified' ? (
    <Badge tone="navy">Checked</Badge>
  ) : (
    <Badge tone="sun">Not checked</Badge>
  )

/** Sets of important questions. One set can belong to papers of many streams. */
export function QuestionSetsPage() {
  const { get, set: filter, page, setPage } = useAddress()
  const question = get('question')
  const find = get('find')
  const show = ['verified', 'unverified'].includes(get('show')) ? get('show') : ''
  // A report knows only the question, so find the set that it belongs to.
  const owner = useQuery({
    queryKey: ['question-owner', question],
    enabled: Boolean(question),
    queryFn: () =>
      load<{ set_id: string } | null>(
        db().from('important_questions').select('set_id').eq('id', question).maybeSingle(),
      ),
  })
  const sets = useQuery({
    queryKey: ['question-sets', find, show, page],
    placeholderData: (previous) => previous,
    queryFn: () => {
      let query = db().from('question_sets').select(setColumns, { count: 'exact' })
      if (find) query = query.ilike('title', `%${find.replace(/[\\%_]/g, '\\$&')}%`)
      if (show) query = query.eq('verification', show)
      return loadPage<QuestionSet>(query.order('title').range(page * SIZE, page * SIZE + SIZE - 1))
    },
  })
  if (owner.data) {
    return <Navigate to={`/admin/important-questions/${owner.data.set_id}#${question}`} replace />
  }
  return (
    <Page
      title="Important questions"
      intro="Students read these before their exams. Ask someone who teaches the subject to read a set before you mark it as checked."
    >
      {owner.data === null && <Notice tone="warning">That question has been deleted.</Notice>}
      <form
        className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          filter({ find: (new FormData(event.currentTarget).get('find') as string).trim() })
        }}
      >
        <TextField
          key={find}
          label="Topic"
          name="find"
          type="search"
          defaultValue={find}
          maxLength={100}
        />
        <Select
          label="Show"
          value={show}
          onChange={(event) => filter({ show: event.target.value })}
          options={[
            ['', 'All sets'],
            ['unverified', 'Not checked'],
            ['verified', 'Checked'],
          ]}
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <Loaded query={sets}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <List>
                {rows.map((set) => (
                  <li key={set.id}>
                    <RowLink to={`/admin/important-questions/${set.id}`} aside={status(set)}>
                      <span className="font-semibold text-heading">{set.title}</span>
                    </RowLink>
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="No sets match" />
          )
        }
      </Loaded>
    </Page>
  )
}

export function QuestionSetPage() {
  const { id } = useParams()
  const data = useQuery({
    queryKey: ['question-set', id],
    queryFn: async () => {
      const [set, questions] = await Promise.all([
        load<QuestionSet | null>(
          db().from('question_sets').select(setColumns).eq('id', id!).maybeSingle(),
        ),
        load<Row[]>(
          db()
            .from('important_questions')
            .select('id, position, marks, topic, prompt, answer, is_core')
            .eq('set_id', id!)
            .order('marks')
            .order('position'),
        ),
      ])
      return { set, questions }
    },
  })
  return (
    <Loaded query={data}>
      {({ set, questions }) =>
        set ? (
          <OneSet set={set} questions={questions} />
        ) : (
          <Page title="Important questions">
            <Notice tone="warning">This set no longer exists.</Notice>
          </Page>
        )
      }
    </Loaded>
  )
}

function OneSet({ set, questions }: { set: QuestionSet; questions: Row[] }) {
  // Reviewers correct questions. Adding, deleting and moving them is for administrators.
  const isAdmin = useMe().roles.includes('admin')
  const [editing, setEditing] = useState<string | null>(null)
  // The address of a reported question ends with its id.
  const reported = useLocation().hash.slice(1)
  useEffect(() => {
    if (reported) document.getElementById(reported)?.scrollIntoView({ block: 'center' })
  }, [reported])
  const checked = set.verification === 'verified'
  const review = useAction((next: boolean) =>
    load(db().rpc('review_question_set', { p_set: set.id, p_checked: next })),
  )
  const remove = useAction((id: string) =>
    loadChange(db().from('important_questions').delete().eq('id', id).select('id')),
  )
  const last = Math.max(0, ...questions.map((q) => q.position))
  return (
    <Page
      title={set.title}
      back={{ to: '/admin/important-questions', label: 'Important questions' }}
      intro={
        <span className="flex flex-wrap items-center gap-3">
          {status(set)}
          {plural(questions.length, 'question')}. Changing a question removes the “checked” mark.
        </span>
      }
      actions={
        checked ? (
          <Button variant="secondary" busy={review.isPending} onClick={() => review.mutate(false)}>
            Withdraw
          </Button>
        ) : (
          <ConfirmButton
            label="Mark as checked"
            size="normal"
            variant="primary"
            title="Has a teacher read all of it?"
            confirm="Yes, mark as checked"
            busy={review.isPending}
            onConfirm={() => review.mutate(true)}
          >
            Students will see that a teacher checked these questions and answers. Correct the
            mistakes first.
          </ConfirmButton>
        )
      }
    >
      <ActionError error={review.error ?? remove.error} />
      {isAdmin && <Papers set={set.id} />}
      <Section
        title="Questions"
        action={
          isAdmin && (
            <Button size="small" onClick={() => setEditing(editing === 'new' ? null : 'new')}>
              Add a question
            </Button>
          )
        }
      >
        <div className="grid gap-4">
          {editing === 'new' && (
            <Card>
              <QuestionForm set={set.id} position={last + 1} onClose={() => setEditing(null)} />
            </Card>
          )}
          {questions.map((question) => (
            <Card
              key={question.id}
              className={question.id === reported ? 'ring-2 ring-sun-ink' : ''}
            >
              {editing === question.id ? (
                <QuestionForm set={set.id} question={question} onClose={() => setEditing(null)} />
              ) : (
                <div id={question.id}>
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                    <span className="font-semibold text-heading">
                      {plural(question.marks, 'mark')}
                    </span>
                    {question.topic}
                    {question.is_core && (
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        <Star aria-hidden="true" className="size-4 fill-sun-ink text-sun-ink" />
                        Revise first
                      </span>
                    )}
                  </p>
                  <div className="mt-2 grid gap-3">
                    <RichText>{inParts(question.prompt)}</RichText>
                    <div className="border-l-3 border-edge pl-4">
                      <RichText>
                        {question.marks === 1 ? question.answer : asList(question.answer)}
                      </RichText>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      variant="secondary"
                      size="small"
                      onClick={() => setEditing(question.id)}
                    >
                      Edit
                    </Button>
                    {isAdmin && (
                      <ConfirmButton
                        label="Delete"
                        title="Delete this question?"
                        confirm="Delete question"
                        busy={remove.isPending && remove.variables === question.id}
                        onConfirm={() => remove.mutate(question.id)}
                      >
                        It disappears from every paper that uses this set.
                      </ConfirmButton>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </Section>
      {isAdmin && <SavedAnswers questions={questions} />}
    </Page>
  )
}

function QuestionForm({
  set,
  question,
  position,
  onClose,
}: {
  set: string
  question?: Row
  position?: number
  onClose: () => void
}) {
  const save = useAction((form: FormData) => {
    const text = (name: string) => (form.get(name) as string).trim()
    const values = {
      marks: Number(form.get('marks')),
      topic: text('topic'),
      prompt: text('prompt'),
      // Empty lines would become empty points.
      answer: text('answer').replace(/\s*\n\s*/g, '\n'),
      is_core: form.get('is_core') === 'on',
    }
    const table = db().from('important_questions')
    return loadChange(
      question
        ? table.update(values).eq('id', question.id).select('id')
        : table.insert({ ...values, set_id: set, position }).select('id'),
    )
  }, onClose)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(new FormData(event.currentTarget))
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Marks"
          name="marks"
          defaultValue={String(question?.marks ?? 1)}
          options={['1', '5', '15'].map((n) => [n, n])}
        />
        <TextField
          label="Topic"
          name="topic"
          required
          minLength={2}
          maxLength={120}
          defaultValue={question?.topic}
        />
      </div>
      <TextArea
        label="Question"
        name="prompt"
        required
        minLength={5}
        maxLength={2000}
        defaultValue={question?.prompt}
        hint="Write maths between dollar signs, such as $x^2$. Start the parts of a long question with (a), (b) and (c)."
      />
      <TextArea
        label="Answer"
        name="answer"
        rows={6}
        required
        maxLength={8000}
        defaultValue={question?.answer}
        hint="For 5 and 15 marks, write each point on its own line."
      />
      <Choice name="is_core" defaultChecked={question?.is_core}>
        Students should revise this first
      </Choice>
      <ActionError error={save.error} />
      <div className="flex gap-3">
        <Button type="submit" busy={save.isPending}>
          Save
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

type LinkedPaper = {
  id: string
  name: string
  code: string
  syllabus_version_id: string
}

/** The papers that show this set, and a way to add one. */
function Papers({ set }: { set: string }) {
  const streams = useStreams()
  const [subject, setSubject] = useState('')
  const papers = useQuery({
    queryKey: ['set-papers', set],
    queryFn: async () => {
      const links = await load<{ subject_id: string }[]>(
        db().from('subject_question_sets').select('subject_id').eq('set_id', set),
      )
      if (!links.length) return []
      return load<LinkedPaper[]>(
        db()
          .from('subjects')
          .select('id, name, code, syllabus_version_id')
          .in(
            'id',
            links.map((row) => row.subject_id),
          )
          .order('name'),
      )
    },
  })
  const add = useAction(
    (subject_id: string) =>
      load(db().from('subject_question_sets').insert({ subject_id, set_id: set, position: 99 })),
    () => setSubject(''),
  )
  const remove = useAction((subject_id: string) =>
    load(
      db().from('subject_question_sets').delete().eq('subject_id', subject_id).eq('set_id', set),
    ),
  )
  const where = (paper: LinkedPaper) => {
    const stream = streams.data?.find((s) =>
      s.versions.some((v) => v.id === paper.syllabus_version_id),
    )
    const version = stream?.versions.find((v) => v.id === paper.syllabus_version_id)
    return stream && version
      ? `${stream.short_name || stream.branch}, ${stream.universities.short_name}, ${version.label}`
      : ''
  }
  return (
    <Loaded query={papers}>
      {(list) => (
        <div className="overflow-hidden panel">
          <Disclosure title={`Used in ${plural(list.length, 'paper')}`}>
            <div className="grid gap-4">
              <ActionError error={add.error ?? remove.error} />
              {list.length > 0 && (
                <List>
                  {list.map((paper) => (
                    <li key={paper.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <span className="min-w-56 flex-1">
                        <span className="block font-semibold text-heading">{paper.name}</span>
                        <span className="text-sm text-muted">
                          {paper.code}. {where(paper)}
                        </span>
                      </span>
                      <Button
                        variant="quiet"
                        size="small"
                        aria-label={`Remove from ${paper.name}, ${paper.code}`}
                        busy={remove.isPending && remove.variables === paper.id}
                        onClick={() => remove.mutate(paper.id)}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </List>
              )}
              <Card className="grid gap-4">
                <SubjectPicker value={subject} onChange={setSubject} optional />
                <Button
                  variant="secondary"
                  className="justify-self-start"
                  disabled={!subject}
                  busy={add.isPending}
                  onClick={() => add.mutate(subject)}
                >
                  Add to this paper
                </Button>
              </Card>
            </div>
          </Disclosure>
        </div>
      )}
    </Loaded>
  )
}

type Saved = { question_id: string; language: Language; answer: string }

/** Answers the AI wrote for students. Deleting one makes the AI write it again next time. */
function SavedAnswers({ questions }: { questions: Row[] }) {
  const saved = useQuery({
    queryKey: ['saved-answers', questions.map((q) => q.id)],
    enabled: questions.length > 0,
    queryFn: () =>
      load<Saved[]>(
        db()
          .from('exam_answers')
          .select('question_id, language, answer')
          .in(
            'question_id',
            questions.map((q) => q.id),
          )
          .order('created_at', { ascending: false }),
      ),
  })
  const remove = useAction((row: Saved) =>
    load(
      db()
        .from('exam_answers')
        .delete()
        .eq('question_id', row.question_id)
        .eq('language', row.language),
    ),
  )
  if (!saved.data?.length) return null
  return (
    <Section title="Answers written by the AI">
      <ActionError error={remove.error} />
      <ul className="grid gap-3">
        {saved.data.map((row) => (
          <li key={`${row.question_id}${row.language}`}>
            <Card>
              <details className="soft-open">
                <summary className="font-semibold text-heading">
                  {languages[row.language]}:{' '}
                  {questions.find((q) => q.id === row.question_id)?.prompt.slice(0, 120)}
                </summary>
                <div className="mt-3">
                  <RichText lang={row.language}>{row.answer}</RichText>
                </div>
                <div className="mt-4">
                  <ConfirmButton
                    label="Delete"
                    title="Delete this answer?"
                    confirm="Delete answer"
                    busy={remove.isPending && remove.variables === row}
                    onConfirm={() => remove.mutate(row)}
                  >
                    The AI writes a new one when a student asks for it again.
                  </ConfirmButton>
                </div>
              </details>
            </Card>
          </li>
        ))}
      </ul>
    </Section>
  )
}
