import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, List, Meter, Page, Section, Stat, Stats } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { useSubjects } from '@/features/student/academics'
import {
  type Announcement,
  type Assignment,
  type Resource,
  ResourceList,
} from '@/features/student/ClassPages'
import { TeacherForm } from '@/features/student/ProfilePage'
import { load, useAction } from '@/lib/data'
import { formatDateTime, percent, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { useMyQuizzes } from './QuizPages'

type Class = {
  id: string
  name: string
  join_code: string
  subject_id: string | null
  is_archived: boolean
}

function useClasses() {
  const me = useMe()
  return useQuery({
    queryKey: ['classes'],
    queryFn: () =>
      load<Class[]>(
        db()
          .from('classes')
          .select('id, name, join_code, subject_id, is_archived')
          .eq('teacher_id', me.id)
          .order('created_at', { ascending: false }),
      ),
  })
}

export function TeacherHomePage() {
  const classes = useClasses()
  const waiting = useQuery({
    queryKey: ['to-review', classes.data?.map((c) => c.id)],
    enabled: Boolean(classes.data?.length),
    queryFn: async () => {
      const assignments = await load<Pick<Assignment, 'id' | 'title' | 'class_id' | 'quiz_id'>[]>(
        db()
          .from('assignments')
          .select('id, title, class_id, quiz_id')
          .in(
            'class_id',
            classes.data!.map((c) => c.id),
          ),
      )
      if (!assignments.length) return []
      const open = await load<{ assignment_id: string }[]>(
        db()
          .from('assignment_submissions')
          .select('assignment_id')
          .in(
            'assignment_id',
            assignments.map((a) => a.id),
          )
          .is('reviewed_at', null),
      )
      return assignments
        .map((a) => ({ ...a, count: open.filter((s) => s.assignment_id === a.id).length }))
        .filter((a) => a.count > 0)
    },
  })
  return (
    <Page
      title="Teaching overview"
      actions={<ButtonLink to="/teach/questions">Write questions</ButtonLink>}
    >
      <Loaded query={classes}>
        {(list) =>
          list.length ? (
            <>
              <Section title="Waiting for your review">
                <Loaded query={waiting}>
                  {(items) =>
                    items.length ? (
                      <List>
                        {items.map((item) => (
                          <li key={item.id}>
                            <Link
                              to={`/teach/assignments/${item.id}`}
                              className="flex flex-wrap justify-between gap-2 px-5 py-4 hover:bg-mist"
                            >
                              <span className="font-semibold text-navy">{item.title}</span>
                              <span className="text-slate">
                                {plural(item.count, 'submission')},{' '}
                                {list.find((c) => c.id === item.class_id)?.name}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </List>
                    ) : (
                      <Empty title="Nothing is waiting" />
                    )
                  }
                </Loaded>
              </Section>
              <Section title="Classes">
                <ClassList classes={list} />
              </Section>
            </>
          ) : (
            <Empty title="Create your first class">
              <p>You will get a code that students use to join.</p>
              <ButtonLink to="/teach/classes" className="mt-4">
                Create a class
              </ButtonLink>
            </Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

const ClassList = ({ classes }: { classes: Class[] }) => (
  <List>
    {classes.map((item) => (
      <li key={item.id}>
        <Link
          to={`/teach/classes/${item.id}`}
          className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 hover:bg-mist"
        >
          <span className="font-semibold text-navy">{item.name}</span>
          <span className="text-slate">
            {item.is_archived ? 'Archived' : `Code ${item.join_code}`}
          </span>
        </Link>
      </li>
    ))}
  </List>
)

export function TeacherClassesPage() {
  const classes = useClasses()
  const subjects = useSubjects()
  const navigate = useNavigate()
  const create = useAction(
    (form: Record<string, string>) =>
      load<{ id: string }>(
        db()
          .from('classes')
          .insert({ name: form.name!.trim(), subject_id: form.subject || null })
          .select('id')
          .single(),
      ),
    (created) => navigate(`/teach/classes/${created.id}`),
  )
  return (
    <Page title="Classes">
      <Card>
        <form
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault()
            create.mutate(
              Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
            )
          }}
        >
          <TextField label="Class name" name="name" required minLength={2} maxLength={120} />
          <Select
            label="Subject"
            name="subject"
            options={[
              ['', 'No subject'],
              ...(subjects.data ?? []).map((s) => [s.id, s.name] as const),
            ]}
          />
          <Button type="submit" busy={create.isPending}>
            Create class
          </Button>
        </form>
        <div className="mt-3 empty:hidden">
          <ActionError error={create.error} />
        </div>
      </Card>
      <Loaded query={classes}>
        {(list) => (list.length ? <ClassList classes={list} /> : <Empty title="No classes yet" />)}
      </Loaded>
    </Page>
  )
}

const tabs = {
  assignments: 'Assignments',
  students: 'Students',
  performance: 'Performance',
  resources: 'Resources',
  announcements: 'Announcements',
}
type Tab = keyof typeof tabs

export function TeacherClassPage() {
  const { id, tab = 'assignments' } = useParams()
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)
  const room = useQuery({
    queryKey: ['teacher-class', id],
    queryFn: () =>
      load<Class | null>(
        db()
          .from('classes')
          .select('id, name, join_code, subject_id, is_archived')
          .eq('id', id!)
          .maybeSingle(),
      ),
  })
  const archive = useAction((is_archived: boolean) =>
    load(db().from('classes').update({ is_archived }).eq('id', id!)),
  )
  const remove = useAction(
    () => load(db().from('classes').delete().eq('id', id!)),
    () => navigate('/teach/classes'),
  )
  const Content = {
    assignments: Assignments,
    students: Students,
    performance: Performance,
    resources: Resources,
    announcements: Announcements,
  }[tab as Tab]
  return (
    <Loaded query={room}>
      {(info) =>
        info && Content ? (
          <Page
            title={info.name}
            intro={
              info.is_archived ? (
                'Archived. Nobody new can join.'
              ) : (
                <>
                  Students join with the code{' '}
                  <strong className="font-mono text-lg tracking-wider text-navy">
                    {info.join_code}
                  </strong>
                  .
                </>
              )
            }
            actions={
              <>
                {!info.is_archived && (
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      void navigator.clipboard.writeText(info.join_code).then(() => setCopied(true))
                    }}
                  >
                    {copied ? 'Copied' : 'Copy code'}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="small"
                  busy={archive.isPending}
                  onClick={() => archive.mutate(!info.is_archived)}
                >
                  {info.is_archived ? 'Reopen' : 'Archive'}
                </Button>
                <ConfirmButton
                  label="Delete class"
                  title="Delete this class?"
                  confirm="Delete class"
                  busy={remove.isPending}
                  onConfirm={() => remove.mutate()}
                >
                  Its assignments, submissions, marks and resources will be removed for good.
                  Archive it if you only want to close it.
                </ConfirmButton>
              </>
            }
          >
            <ActionError error={archive.error ?? remove.error} />
            <nav aria-label="Class" className="-mx-4 overflow-x-auto border-b border-line px-4">
              <ul className="flex gap-1">
                {Object.entries(tabs).map(([key, label]) => (
                  <li key={key}>
                    <Link
                      to={`/teach/classes/${id}/${key}`}
                      replace
                      aria-current={tab === key ? 'page' : undefined}
                      className={`inline-flex min-h-12 items-center border-b-3 px-3 font-semibold whitespace-nowrap ${tab === key ? 'border-teal text-navy' : 'border-transparent text-slate hover:text-navy'}`}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <Content classId={info.id} />
          </Page>
        ) : (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Notice tone="warning">This class was not found.</Notice>
          </div>
        )
      }
    </Loaded>
  )
}

function Assignments({ classId }: { classId: string }) {
  const quizzes = useMyQuizzes()
  const [creating, setCreating] = useState(false)
  const assignments = useQuery({
    queryKey: ['class-assignments', classId],
    queryFn: () =>
      load<Assignment[]>(
        db()
          .from('assignments')
          .select('*')
          .eq('class_id', classId)
          .order('created_at', { ascending: false }),
      ),
  })
  const create = useAction(
    (form: Record<string, string>) =>
      load(
        db()
          .from('assignments')
          .insert({
            class_id: classId,
            title: form.title!.trim(),
            instructions: form.instructions,
            quiz_id: form.quiz || null,
            due_at: form.due ? new Date(form.due).toISOString() : null,
            is_published: form.published === 'on',
          }),
      ),
    () => setCreating(false),
  )
  return (
    <div className="grid gap-5">
      {creating ? (
        <Card>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              create.mutate(
                Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
              )
            }}
          >
            <TextField label="Title" name="title" required minLength={2} maxLength={160} />
            <TextArea
              label="Instructions"
              name="instructions"
              maxLength={5000}
              hint="You can use Markdown, and $...$ for maths."
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="What students do"
                name="quiz"
                options={[
                  ['', 'Write an answer'],
                  ...(quizzes.data ?? []).map(
                    (q) =>
                      [
                        q.id,
                        `${q.kind === 'worksheet' ? 'Worksheet' : 'Quiz'}: ${q.title}`,
                      ] as const,
                  ),
                ]}
              />
              <TextField label="Due" name="due" type="datetime-local" />
            </div>
            <Choice name="published" defaultChecked>
              Show it to students now
            </Choice>
            <ActionError error={create.error} />
            <div className="flex gap-3">
              <Button type="submit" busy={create.isPending}>
                Create assignment
              </Button>
              <Button variant="secondary" onClick={() => setCreating(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Button className="justify-self-start" onClick={() => setCreating(true)}>
          New assignment
        </Button>
      )}
      <Loaded query={assignments}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/teach/assignments/${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 hover:bg-mist"
                  >
                    <span>
                      <span className="block font-semibold text-navy">{item.title}</span>
                      <span className="text-sm text-slate">
                        {item.quiz_id ? 'Quiz' : 'Written work'}
                        {item.due_at && `, due ${formatDateTime(item.due_at)}`}
                      </span>
                    </span>
                    {!item.is_published && <Badge tone="outline">Hidden from students</Badge>}
                  </Link>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No assignments yet" />
          )
        }
      </Loaded>
    </div>
  )
}

type Report = {
  students: {
    id: string
    full_name: string
    joined_at: string
    submitted: number
    quiz_percent: number | null
  }[]
  topics: { name: string; answers: number; percent: number }[]
  assignments: number
}
const useReport = (classId: string) =>
  useQuery({
    queryKey: ['class-report', classId],
    queryFn: () => load<Report>(db().rpc('class_report', { p_class: classId })),
  })

function Students({ classId }: { classId: string }) {
  const report = useReport(classId)
  const remove = useAction((student: string) =>
    load(db().from('class_members').delete().eq('class_id', classId).eq('student_id', student)),
  )
  return (
    <div className="grid gap-4">
      <ActionError error={remove.error} />
      <Loaded query={report}>
        {({ students, assignments }) =>
          students.length ? (
            <List>
              {students.map((student) => (
                <li key={student.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="min-w-48 flex-1">
                    <p className="font-semibold text-navy">{student.full_name || 'No name'}</p>
                    <p className="text-sm text-slate">
                      {student.submitted} of {assignments} assignments submitted.{' '}
                      {student.quiz_percent === null
                        ? 'No marked quizzes yet.'
                        : `Quiz average ${student.quiz_percent}%.`}
                    </p>
                  </div>
                  <ConfirmButton
                    label="Remove"
                    title={`Remove ${student.full_name}?`}
                    confirm="Remove student"
                    busy={remove.isPending && remove.variables === student.id}
                    onConfirm={() => remove.mutate(student.id)}
                  >
                    They lose access to the class. Work they already submitted is kept.
                  </ConfirmButton>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No students yet">Share the class code so students can join.</Empty>
          )
        }
      </Loaded>
    </div>
  )
}

function Performance({ classId }: { classId: string }) {
  const report = useReport(classId)
  return (
    <Loaded query={report}>
      {({ students, topics, assignments }) => {
        const scored = students.filter((s) => s.quiz_percent !== null)
        return (
          <div className="grid gap-8">
            <Stats>
              <Stat label="Students" value={students.length} />
              <Stat label="Assignments" value={assignments} />
              <Stat
                label="Quiz average"
                value={
                  scored.length
                    ? `${Math.round(scored.reduce((sum, s) => sum + s.quiz_percent!, 0) / scored.length)}%`
                    : 'None yet'
                }
                note={scored.length ? `From ${plural(scored.length, 'student')}` : undefined}
              />
            </Stats>
            <Section title="Topics, weakest first">
              {topics.length ? (
                <Card>
                  <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
                    {topics.map((topic) => (
                      <li key={topic.name}>
                        <Meter
                          label={topic.name}
                          value={topic.percent}
                          note={plural(topic.answers, 'answer')}
                        />
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : (
                <Empty title="No marked quizzes yet">
                  Set a quiz with topics to see what the class finds difficult.
                </Empty>
              )}
            </Section>
          </div>
        )
      }}
    </Loaded>
  )
}

function Resources({ classId }: { classId: string }) {
  const resources = useQuery({
    queryKey: ['class-resources', classId],
    queryFn: () =>
      load<Resource[]>(
        db()
          .from('class_resources')
          .select('id, title, body, url, created_at')
          .eq('class_id', classId)
          .order('created_at', { ascending: false }),
      ),
  })
  const add = useAction((form: Record<string, string>) =>
    load(
      db()
        .from('class_resources')
        .insert({
          class_id: classId,
          title: form.title!.trim(),
          body: form.body,
          url: form.url || null,
        }),
    ),
  )
  const remove = useAction((id: string) => load(db().from('class_resources').delete().eq('id', id)))
  return (
    <div className="grid gap-5">
      <Card>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            const form = event.currentTarget
            add.mutate(Object.fromEntries(new FormData(form)) as Record<string, string>, {
              onSuccess: () => form.reset(),
            })
          }}
        >
          <TextField label="Title" name="title" required minLength={2} maxLength={160} />
          <TextArea
            label="Notes"
            name="body"
            rows={4}
            maxLength={20000}
            hint="You can use Markdown, and $...$ for maths."
          />
          <TextField
            label="Link"
            name="url"
            type="url"
            pattern="https?://.*"
            placeholder="https://"
            hint="Share only material you have the right to share."
          />
          <ActionError error={add.error ?? remove.error} />
          <Button type="submit" busy={add.isPending} className="justify-self-start">
            Share with class
          </Button>
        </form>
      </Card>
      <Loaded query={resources}>
        {(list) =>
          list.length ? (
            <ResourceList
              resources={list}
              action={(item) => (
                <Button
                  variant="danger"
                  size="small"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => remove.mutate(item.id)}
                >
                  Delete
                </Button>
              )}
            />
          ) : (
            <Empty title="Nothing shared yet" />
          )
        }
      </Loaded>
    </div>
  )
}

function Announcements({ classId }: { classId: string }) {
  const announcements = useQuery({
    queryKey: ['class-announcements', classId],
    queryFn: () =>
      load<Announcement[]>(
        db()
          .from('class_announcements')
          .select('id, body, created_at')
          .eq('class_id', classId)
          .order('created_at', { ascending: false })
          .limit(50),
      ),
  })
  const add = useAction((body: string) =>
    load(db().from('class_announcements').insert({ class_id: classId, body })),
  )
  const remove = useAction((id: string) =>
    load(db().from('class_announcements').delete().eq('id', id)),
  )
  return (
    <div className="grid gap-5">
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          add.mutate((new FormData(form).get('body') as string).trim(), {
            onSuccess: () => form.reset(),
          })
        }}
      >
        <TextArea label="New announcement" name="body" rows={3} required maxLength={2000} />
        <ActionError error={add.error ?? remove.error} />
        <Button type="submit" busy={add.isPending} className="justify-self-start">
          Post
        </Button>
      </form>
      <Loaded query={announcements}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((item) => (
                <li key={item.id} className="flex items-start gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="break-words whitespace-pre-wrap">{item.body}</p>
                    <p className="mt-1 text-sm text-slate">{formatDateTime(item.created_at)}</p>
                  </div>
                  <Button variant="danger" size="small" onClick={() => remove.mutate(item.id)}>
                    Delete
                  </Button>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No announcements yet" />
          )
        }
      </Loaded>
    </div>
  )
}

type Submission = {
  id: string
  full_name: string
  submitted_at: string
  content: string
  attempt_id: string | null
  attempt_status: string | null
  score: number | null
  max_score: number | null
  mark: number | null
  feedback: string
  reviewed_at: string | null
}

export function TeacherAssignmentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const assignment = useQuery({
    queryKey: ['teacher-assignment', id],
    queryFn: () =>
      load<Assignment | null>(db().from('assignments').select('*').eq('id', id!).maybeSingle()),
  })
  const submissions = useQuery({
    queryKey: ['submissions', id],
    queryFn: () =>
      load<Submission[]>(db().rpc('assignment_submissions_list', { p_assignment: id })),
  })
  const publish = useAction((is_published: boolean) =>
    load(db().from('assignments').update({ is_published }).eq('id', id!)),
  )
  const remove = useAction(
    () => load(db().from('assignments').delete().eq('id', id!)),
    () => navigate(-1),
  )
  return (
    <Loaded query={assignment}>
      {(info) =>
        info ? (
          <Page
            title={info.title}
            intro={info.due_at ? `Due ${formatDateTime(info.due_at)}` : 'No due date'}
            actions={
              <>
                <Button
                  variant="secondary"
                  size="small"
                  busy={publish.isPending}
                  onClick={() => publish.mutate(!info.is_published)}
                >
                  {info.is_published ? 'Hide from students' : 'Show to students'}
                </Button>
                <ConfirmButton
                  label="Delete"
                  title="Delete this assignment?"
                  confirm="Delete assignment"
                  busy={remove.isPending}
                  onConfirm={() => remove.mutate()}
                >
                  Every submission and mark for it will be removed for good.
                </ConfirmButton>
              </>
            }
          >
            <ActionError error={publish.error ?? remove.error} />
            {!info.is_published && <Notice>Students cannot see this assignment yet.</Notice>}
            {info.instructions && (
              <Card>
                <RichText>{info.instructions}</RichText>
              </Card>
            )}
            <Section title="Submissions">
              <Loaded query={submissions}>
                {(list) =>
                  list.length ? (
                    <ul className="grid gap-4">
                      {list.map((item) => (
                        <li key={item.id}>
                          <SubmissionCard submission={item} due={info.due_at} />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <Empty title="No submissions yet" />
                  )
                }
              </Loaded>
            </Section>
          </Page>
        ) : (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Notice tone="warning">This assignment was not found.</Notice>
          </div>
        )
      }
    </Loaded>
  )
}

function SubmissionCard({ submission: s, due }: { submission: Submission; due: string | null }) {
  const review = useAction((form: Record<string, string>) =>
    load(
      db().rpc('review_submission', {
        p_submission: s.id,
        p_mark: form.mark ? Number(form.mark) : null,
        p_feedback: form.feedback,
      }),
    ),
  )
  const late = due !== null && s.submitted_at > due
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold">{s.full_name}</h3>
          <p className="text-sm text-slate">
            {formatDateTime(s.submitted_at)}
            {late && ', late'}
          </p>
        </div>
        {s.attempt_id ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-navy">
              {s.attempt_status === 'graded'
                ? `${s.score} of ${s.max_score} (${percent(s.score, s.max_score)}%)`
                : 'Waiting for marks'}
            </span>
            <ButtonLink to={`/app/attempt/${s.attempt_id}`} variant="secondary">
              See answers
            </ButtonLink>
          </div>
        ) : (
          s.reviewed_at && <Badge tone="teal">Reviewed</Badge>
        )}
      </div>
      {s.content && (
        <p className="mt-4 rounded-lg bg-mist p-4 break-words whitespace-pre-wrap">{s.content}</p>
      )}
      <form
        className="mt-4 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          review.mutate(
            Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
          )
        }}
      >
        {!s.attempt_id && (
          <TextField
            label="Mark out of 100"
            name="mark"
            type="number"
            min={0}
            max={100}
            step={0.5}
            defaultValue={s.mark ?? ''}
            className="max-w-44"
          />
        )}
        <TextArea
          label="Feedback"
          name="feedback"
          rows={2}
          maxLength={4000}
          defaultValue={s.feedback}
        />
        <ActionError error={review.error} />
        <Button
          type="submit"
          size="small"
          variant="secondary"
          busy={review.isPending}
          className="justify-self-start"
        >
          {s.reviewed_at ? 'Update review' : 'Send review'}
        </Button>
      </form>
    </Card>
  )
}

export function TeacherProfilePage() {
  return (
    <Page title="Teacher profile" intro="Administrators see these details.">
      <Card className="sm:p-7">
        <TeacherForm />
      </Card>
    </Page>
  )
}
