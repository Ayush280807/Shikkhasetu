import { useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { TextArea, TextField } from '@/components/ui/fields'
import { Card, Disclosure, List, Page, RowLink, Section } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { load, useAction, UserError } from '@/lib/data'
import { formatDateTime } from '@/lib/format'
import { db } from '@/lib/supabase'
import { useOpenQuiz } from './PracticePage'
import { ReportButton } from './ReportButton'

export function ClassesPage() {
  const me = useMe()
  const navigate = useNavigate()
  const classes = useQuery({
    queryKey: ['joined-classes'],
    queryFn: async () => {
      const joined = await load<{ class_id: string }[]>(
        db().from('class_members').select('class_id').eq('student_id', me.id),
      )
      if (!joined.length) return []
      return load<{ id: string; name: string; is_archived: boolean }[]>(
        db()
          .from('classes')
          .select('id, name, is_archived')
          .in(
            'id',
            joined.map((row) => row.class_id),
          )
          .order('name'),
      )
    },
  })
  const join = useAction(
    async (code: string) => {
      const id = await load<string | null>(db().rpc('join_class', { p_code: code }))
      if (!id) throw new UserError('No class uses that code. Check it with your teacher.')
      return id
    },
    (id) => navigate(`/app/classes/${id}`),
  )
  return (
    <Page title="My classes">
      <Card>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            join.mutate(new FormData(event.currentTarget).get('code') as string)
          }}
        >
          <TextField
            label="Class code"
            name="code"
            required
            maxLength={20}
            autoComplete="off"
            className="min-w-56 flex-1"
          />
          <Button type="submit" busy={join.isPending}>
            Join class
          </Button>
        </form>
        <p className="mt-2 text-sm text-muted">
          Your teacher will see your name and your results for work set in this class. They cannot
          see your tutor conversations or your own practice.
        </p>
        <div className="mt-3 empty:hidden">
          <ActionError error={join.error} />
        </div>
      </Card>
      <Loaded query={classes}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((item) => (
                <li key={item.id}>
                  <RowLink
                    to={`/app/classes/${item.id}`}
                    aside={item.is_archived && <Badge tone="outline">Archived</Badge>}
                  >
                    <span className="font-semibold text-heading">{item.name}</span>
                  </RowLink>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="You have not joined a class">Ask your teacher for a class code.</Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

export type Announcement = { id: string; body: string; created_at: string }
export type Resource = {
  id: string
  title: string
  body: string
  url: string | null
  created_at: string
}
export type Assignment = {
  id: string
  class_id: string
  quiz_id: string | null
  title: string
  instructions: string
  due_at: string | null
  is_published: boolean
  created_at: string
}

export function ClassPage() {
  const me = useMe()
  const { id } = useParams()
  const navigate = useNavigate()
  const room = useQuery({
    queryKey: ['class', id],
    queryFn: async () => {
      const [info, announcements, resources, assignments] = await Promise.all([
        load<{ id: string; name: string } | null>(
          db().from('classes').select('id, name').eq('id', id!).maybeSingle(),
        ),
        load<Announcement[]>(
          db()
            .from('class_announcements')
            .select('id, body, created_at')
            .eq('class_id', id!)
            .order('created_at', { ascending: false })
            .limit(20),
        ),
        load<Resource[]>(
          db()
            .from('class_resources')
            .select('id, title, body, url, created_at')
            .eq('class_id', id!)
            .order('created_at', { ascending: false })
            .limit(100),
        ),
        load<Assignment[]>(
          db()
            .from('assignments')
            .select('*')
            .eq('class_id', id!)
            .order('created_at', { ascending: false })
            .limit(100),
        ),
      ])
      const done = assignments.length
        ? await load<{ assignment_id: string }[]>(
            db()
              .from('assignment_submissions')
              .select('assignment_id')
              .eq('student_id', me.id)
              .in(
                'assignment_id',
                assignments.map((a) => a.id),
              ),
          )
        : []
      return {
        info,
        announcements,
        resources,
        assignments,
        done: new Set(done.map((row) => row.assignment_id)),
      }
    },
  })
  const leave = useAction(
    () => load(db().from('class_members').delete().eq('class_id', id!).eq('student_id', me.id)),
    () => navigate('/app/classes'),
  )
  return (
    <Loaded query={room}>
      {({ info, announcements, resources, assignments, done }) =>
        info ? (
          <Page
            title={info.name}
            back={{ to: '/app/classes', label: 'My classes' }}
            actions={
              <ConfirmButton
                label="Leave class"
                title="Leave this class?"
                confirm="Leave class"
                busy={leave.isPending}
                onConfirm={() => leave.mutate()}
              >
                You will lose access to its work and resources. Your teacher keeps the work you
                already submitted.
              </ConfirmButton>
            }
          >
            <ActionError error={leave.error} />
            {announcements.length > 0 && (
              <Section title="Announcements">
                <List>
                  {announcements.map((item) => (
                    <li key={item.id} className="px-5 py-4">
                      <p className="whitespace-pre-wrap">{item.body}</p>
                      <p className="mt-1 text-sm text-muted">{formatDateTime(item.created_at)}</p>
                    </li>
                  ))}
                </List>
              </Section>
            )}
            <Section title="Assignments">
              {assignments.length ? (
                <List>
                  {assignments.map((item) => (
                    <li key={item.id}>
                      <RowLink
                        to={`/app/assignments/${item.id}`}
                        aside={
                          <Badge tone={done.has(item.id) ? 'teal' : 'sun'}>
                            {done.has(item.id) ? 'Submitted' : 'To do'}
                          </Badge>
                        }
                      >
                        <span className="block font-semibold text-heading">{item.title}</span>
                        <span className="text-sm text-muted">
                          {item.due_at ? `Due ${formatDateTime(item.due_at)}` : 'No due date'}
                        </span>
                      </RowLink>
                    </li>
                  ))}
                </List>
              ) : (
                <Empty title="No assignments yet" />
              )}
            </Section>
            <Section title="Resources">
              {resources.length ? (
                <ResourceList resources={resources} />
              ) : (
                <Empty title="No resources yet" />
              )}
            </Section>
            <div>
              <p className="text-muted">
                Does something in this class make you feel unsafe or treated badly?
              </p>
              <ReportButton person={{ classId: info.id }} label="Report the teacher" />
            </div>
          </Page>
        ) : (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Notice tone="warning">You are not in this class.</Notice>
          </div>
        )
      }
    </Loaded>
  )
}

export function ResourceList({
  resources,
  action,
}: {
  resources: Resource[]
  action?: (resource: Resource) => React.ReactNode
}) {
  return (
    <List>
      {resources.map((item) => (
        <li key={item.id} className="flex items-start">
          <Disclosure title={item.title}>
            <div className="grid gap-3">
              {item.body && <RichText>{item.body}</RichText>}
              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-link"
                >
                  {item.url}
                </a>
              )}
            </div>
          </Disclosure>
          {action && <div className="py-2 pr-4">{action(item)}</div>}
        </li>
      ))}
    </List>
  )
}

type Submission = {
  attempt_id: string | null
  content: string
  submitted_at: string
  mark: number | null
  feedback: string
  reviewed_at: string | null
}

export function AssignmentPage() {
  const me = useMe()
  const { id } = useParams()
  const open = useOpenQuiz()
  const work = useQuery({
    queryKey: ['assignment', id],
    queryFn: async () => {
      const [assignment, submission] = await Promise.all([
        load<Assignment | null>(db().from('assignments').select('*').eq('id', id!).maybeSingle()),
        load<Submission | null>(
          db()
            .from('assignment_submissions')
            .select('attempt_id, content, submitted_at, mark, feedback, reviewed_at')
            .eq('assignment_id', id!)
            .eq('student_id', me.id)
            .maybeSingle(),
        ),
      ])
      return { assignment, submission }
    },
  })
  const start = useAction((quiz: string) => open(quiz, id))
  const submit = useAction((content: string) =>
    load(db().rpc('submit_assignment', { p_assignment: id, p_content: content })),
  )
  return (
    <Loaded query={work}>
      {({ assignment, submission }) => {
        if (!assignment) {
          return (
            <div className="mx-auto max-w-xl px-4 py-12">
              <Notice tone="warning">This assignment is not available.</Notice>
            </div>
          )
        }
        const late = assignment.due_at !== null && new Date(assignment.due_at) < new Date()
        return (
          <Page
            title={assignment.title}
            back={{ to: `/app/classes/${assignment.class_id}`, label: 'Back to the class' }}
            intro={assignment.due_at ? `Due ${formatDateTime(assignment.due_at)}` : undefined}
          >
            {assignment.instructions && (
              <Card>
                <RichText>{assignment.instructions}</RichText>
              </Card>
            )}
            {!submission && late && (
              <Notice tone="warning">
                The due date has passed. You can still submit, and your teacher will see the time.
              </Notice>
            )}
            {submission?.reviewed_at && (
              <Notice tone="success">
                <p className="font-semibold">
                  Your teacher reviewed this
                  {submission.mark !== null && `: ${submission.mark} out of 100`}
                </p>
                {submission.feedback && (
                  <p className="mt-1 whitespace-pre-wrap">{submission.feedback}</p>
                )}
              </Notice>
            )}
            {assignment.quiz_id ? (
              submission ? (
                <ButtonLink
                  to={`/app/attempt/${submission.attempt_id}`}
                  className="justify-self-start"
                >
                  See your result
                </ButtonLink>
              ) : (
                <div>
                  <p className="mb-3 text-muted">
                    You have one attempt. If it has a time limit, the clock starts when you open it.
                  </p>
                  <Button busy={start.isPending} onClick={() => start.mutate(assignment.quiz_id!)}>
                    Open the quiz
                  </Button>
                  <div className="mt-3">
                    <ActionError error={start.error} />
                  </div>
                </div>
              )
            ) : submission?.reviewed_at ? (
              <Card>
                <p className="whitespace-pre-wrap">{submission.content}</p>
              </Card>
            ) : (
              <form
                className="grid gap-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  submit.mutate(new FormData(event.currentTarget).get('content') as string)
                }}
              >
                <TextArea
                  label="Your work"
                  name="content"
                  rows={12}
                  required
                  maxLength={20000}
                  defaultValue={submission?.content}
                  tool={(id) => <VoiceInput field={id} />}
                />
                <ActionError error={submit.error} />
                {submission && (
                  <Notice tone="success">
                    Submitted {formatDateTime(submission.submitted_at)}. You can change it until
                    your teacher reviews it.
                  </Notice>
                )}
                <Button type="submit" busy={submit.isPending} className="justify-self-start">
                  {submission ? 'Submit again' : 'Submit'}
                </Button>
              </form>
            )}
          </Page>
        )
      }}
    </Loaded>
  )
}
