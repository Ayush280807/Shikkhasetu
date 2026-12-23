import { useQuery } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { CopyButton } from '@/components/ui/CopyButton'
import { ActionError, ConfirmButton, Loaded, Notice } from '@/components/ui/feedback'
import { TextField } from '@/components/ui/fields'
import { Card, List, Page, Section, Stat, Stats } from '@/components/ui/Page'
import { type Role, useMe } from '@/features/auth/auth'
import { backend, load, useAction } from '@/lib/data'
import { formatAgo, formatCount, formatDate, formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { describeAction, describeDetails } from './activity'
import { RoleBadges } from './PeoplePages'

type Account = {
  id: string
  full_name: string
  email: string
  status: 'active' | 'suspended'
  created_at: string
  onboarded_at: string | null
  last_sign_in_at: string | null
  confirmed_at: string | null
  roles: Role[]
  has_two_step: boolean
  devices: number
  study: {
    course: string
    university: string
    term_kind: 'semester' | 'year'
    syllabus: string | null
    semester: number
    admission_year: number
    institution: string | null
  } | null
  teacher: { status: string; institution: string; expertise: string } | null
  conversations: number
  quizzes: number
  pictures: number
  classes_joined: number
  classes_taught: number
  reports: number
  ai_today: number
  ai_month: number
  ai_per_day: number
  ai_allowance: number | null
  log: {
    id: number
    action: string
    details: Record<string, unknown>
    created_at: string
    actor: string | null
  }[]
}

/** One account, with everything an administrator may do to it. */
export function UserPage() {
  const { id } = useParams()
  const me = useMe()
  const account = useQuery({
    queryKey: ['admin-user', id],
    queryFn: () => load<Account | null>(db().rpc('admin_user', { p_user: id })),
  })
  const back = { to: '/admin/users', label: 'Users and roles' }
  return (
    <Loaded query={account}>
      {(user) =>
        user ? (
          <Page
            title={user.full_name || 'No name yet'}
            back={back}
            intro={
              <>
                <span className="flex flex-wrap items-center gap-x-3 break-all">
                  {user.email} <CopyButton text={user.email} label="Copy email" />
                </span>
                <RoleBadges roles={user.roles} status={user.status} />
              </>
            }
          >
            <Stats>
              <Stat label="Conversations" value={formatCount(user.conversations)} />
              <Stat label="Finished quizzes" value={formatCount(user.quizzes)} />
              <Stat label="Pictures" value={formatCount(user.pictures)} />
              <Stat
                label="AI requests this month"
                value={formatCount(user.ai_month)}
                note={`${formatCount(user.ai_today)} today`}
              />
            </Stats>
            <Section title="Account">
              <Card>
                <Facts user={user} />
              </Card>
              <p className="mt-3 text-sm text-muted">
                Administrators see these numbers and details. Conversations, pictures and answers
                stay private.
              </p>
            </Section>
            {user.id === me.id ? (
              <Notice>
                This is your own account. Change it in{' '}
                <Link to="/app/settings" className="text-link">
                  Settings and privacy
                </Link>
                .
              </Notice>
            ) : user.roles.includes('admin') && !me.roles.includes('owner') ? (
              <Notice>Only the owner can change the account of an administrator.</Notice>
            ) : (
              <Controls user={user} />
            )}
            <Section title="Changes to this account">
              {user.log.length ? (
                <List>
                  {user.log.map((entry) => (
                    <li key={entry.id} className="px-5 py-3.5">
                      <p className="font-semibold text-heading">{describeAction(entry.action)}</p>
                      <p className="text-sm break-words text-muted">
                        {[
                          formatDateTime(entry.created_at),
                          entry.actor && `by ${entry.actor}`,
                          describeDetails(entry.details),
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                    </li>
                  ))}
                </List>
              ) : (
                <p className="text-muted">No administrator has changed this account.</p>
              )}
              {me.roles.includes('owner') && (
                <Link to={`/admin/logs?by=${user.id}`} className="mt-4 inline-block text-link">
                  What this person changed
                </Link>
              )}
            </Section>
          </Page>
        ) : (
          <Page title="Account" back={back}>
            <Notice tone="warning">This account no longer exists.</Notice>
          </Page>
        )
      }
    </Loaded>
  )
}

function Facts({ user }: { user: Account }) {
  const facts: [string, ReactNode][] = [
    ['Joined', formatDate(user.created_at)],
    ['Last login', user.last_sign_in_at ? formatAgo(user.last_sign_in_at) : 'Never'],
    ['Logged in on', plural(user.devices, 'device')],
    ['Email address', user.confirmed_at ? 'Confirmed' : 'Not confirmed'],
    ['Two-step verification', user.has_two_step ? 'On' : 'Off'],
    [
      'Studies',
      user.study
        ? [
            user.study.course,
            user.study.institution,
            user.study.university,
            `${user.study.term_kind} ${user.study.semester}`,
            `admitted ${user.study.admission_year}`,
            user.study.syllabus ? `syllabus “${user.study.syllabus}”` : 'no syllabus yet',
          ]
            .filter(Boolean)
            .join(', ')
        : 'No study profile',
    ],
    ['Classes joined', formatCount(user.classes_joined)],
    [
      'Classes taught',
      user.classes_taught ? (
        <Link
          key="classes"
          to={`/admin/classes?${new URLSearchParams({ find: user.full_name })}`}
          className="text-link"
        >
          {plural(user.classes_taught, 'class', 'classes')}
        </Link>
      ) : (
        'None'
      ),
    ],
    [
      'Reports from classes',
      user.reports ? (
        <Link key="reports" to={`/admin/reports?person=${user.id}`} className="text-link">
          {plural(user.reports, 'report')}
        </Link>
      ) : (
        'None'
      ),
    ],
    ...(user.teacher
      ? [
          [
            'Teacher profile',
            `${{ pending: 'Waiting for review', approved: 'Approved', rejected: 'Not approved' }[user.teacher.status] ?? user.teacher.status}: ${user.teacher.institution}, ${user.teacher.expertise}`,
          ] as [string, ReactNode],
        ]
      : []),
  ]
  return (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {facts.map(([name, value]) => (
        <div key={name} className="min-w-0">
          <dt className="text-sm text-muted">{name}</dt>
          <dd className="break-words text-heading">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

type Control = {
  title: string
  note: string
  button: string
  variant?: 'danger' | 'secondary'
  /** The question before it happens. */
  ask: string
  warning: string
  confirm: string
  /** Does it, and says what happened. */
  run: () => Promise<string>
}

/** One thing that can be done, with its explanation, its button and its result. */
function Row({ title, note, button, variant = 'secondary', ask, warning, confirm, run }: Control) {
  const action = useAction(run)
  return (
    <li className="grid gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div>
        <h3 className="font-semibold text-heading">{title}</h3>
        <p className="text-muted">{note}</p>
      </div>
      <div>
        <ConfirmButton
          label={button}
          variant={variant}
          title={ask}
          confirm={confirm}
          busy={action.isPending}
          onConfirm={() => action.mutate()}
        >
          {warning}
        </ConfirmButton>
      </div>
      <div className="empty:hidden sm:col-span-2">
        <ActionError error={action.error} />
        {action.isSuccess && <Notice tone="success">{action.data}</Notice>}
      </div>
    </li>
  )
}

const jobs = {
  teacher: {
    title: 'Teacher',
    label: 'teacher',
    note: 'Can create classes and see the results of students who join them.',
    given: 'a teacher',
    warning: 'will be able to create classes and use the AI to write questions.',
  },
  reviewer: {
    title: 'Reviewer',
    label: 'reviewer',
    note: 'Can check questions, answer content reports and review what others sent in. Cannot see or change accounts. Needs two-step verification.',
    given: 'a reviewer',
    warning: 'will be able to mark content as checked and to answer reports.',
  },
  admin: {
    title: 'Administrator',
    label: 'administrator',
    note: 'Can change accounts and all content, but not the AI settings, the platform settings or other administrators. Needs two-step verification.',
    given: 'an administrator',
    warning:
      'will be able to change accounts and all content. Give this role only to someone you trust completely.',
  },
}

function Controls({ user }: { user: Account }) {
  const me = useMe()
  const name = user.full_name || user.email
  const setRole = (role: keyof typeof jobs, grant: boolean) => async () => {
    await load(db().rpc('admin_set_role', { p_user: user.id, p_role: role, p_grant: grant }))
    return grant ? `${name} is now ${jobs[role].given}.` : 'The role was removed.'
  }
  const account = (action: string, done: string) => async () => {
    await backend('account', { action, user_id: user.id })
    return done
  }
  // Only the owner decides who is an administrator.
  const mine = (['teacher', 'reviewer', 'admin'] as const).filter(
    (role) => role !== 'admin' || me.roles.includes('owner'),
  )
  const roles: Control[] = mine.map((role) => {
    const has = user.roles.includes(role)
    const { title, label, note, warning } = jobs[role]
    return {
      title,
      note,
      button: `${has ? 'Remove' : 'Make'} ${label}`,
      variant: has ? 'danger' : 'secondary',
      ask: `${has ? 'Remove' : 'Give'} the ${label} role?`,
      warning: has
        ? `${name} can no longer use the ${label} pages. Nothing is deleted.`
        : `${name} ${warning}`,
      confirm: has ? 'Remove role' : 'Give role',
      run: setRole(role, !has),
    }
  })
  const suspended = user.status === 'suspended'
  const access: Control[] = [
    {
      title: suspended ? 'This account is suspended' : 'Suspend this account',
      note: suspended
        ? 'It cannot open anything on the website.'
        : 'It loses access at once and is logged out everywhere. Nothing is deleted.',
      button: suspended ? 'Reactivate' : 'Suspend',
      variant: suspended ? 'secondary' : 'danger',
      ask: suspended ? 'Reactivate this account?' : 'Suspend this account?',
      warning: suspended
        ? `${name} can log in and use the website again.`
        : `${name} loses access at once. You can undo this.`,
      confirm: suspended ? 'Reactivate' : 'Suspend',
      run: async () => {
        await load(
          db().rpc('admin_set_status', {
            p_user: user.id,
            p_status: suspended ? 'active' : 'suspended',
          }),
        )
        return suspended ? 'The account is active again.' : 'The account was suspended.'
      },
    },
    {
      title: 'Log out everywhere',
      note: 'For a lost or stolen device. The password stays the same.',
      button: 'Log out all devices',
      ask: 'Log this person out everywhere?',
      warning: `${name} has to log in again on every device. A page that is open now can keep working for up to an hour.`,
      confirm: 'Log out all devices',
      run: async () => {
        const ended = await load<number>(db().rpc('admin_end_sessions', { p_user: user.id }))
        return ended
          ? `Logged out on ${plural(ended, 'device')}.`
          : 'This person was not logged in.'
      },
    },
    ...(user.confirmed_at
      ? []
      : [
          {
            title: 'Confirm the email address',
            note: 'For someone who did not get the confirmation email.',
            button: 'Confirm email',
            ask: 'Confirm this email address?',
            warning: `Do this only if you know that ${user.email} belongs to this person. They can then log in with the password they chose.`,
            confirm: 'Confirm email',
            run: account('confirm_email', 'The email address is confirmed.'),
          },
        ]),
    ...(user.has_two_step
      ? [
          {
            title: 'Remove two-step verification',
            note: 'For someone who lost their authenticator app.',
            button: 'Remove two-step',
            variant: 'danger' as const,
            ask: 'Remove two-step verification?',
            warning: `After this, the password alone opens the account. Make sure that you are really talking to ${name}, for example in person.`,
            confirm: 'Remove two-step',
            run: account('remove_two_step', 'Two-step verification was removed.'),
          },
        ]
      : []),
  ]
  return (
    <>
      <Section title="Roles">
        <List>
          {roles.map((control) => (
            <Row key={control.title} {...control} />
          ))}
        </List>
      </Section>
      <Section title="AI requests per day">
        <Allowance user={user} />
      </Section>
      <Section title="Access">
        <List>
          {access.map((control, i) => (
            // The first row stays the same one when an account is suspended or reactivated.
            <Row key={i ? control.title : 'status'} {...control} />
          ))}
        </List>
        <p className="mt-3 text-sm text-muted">
          Nobody can see or set another person’s password. Someone who forgot theirs can use “Forgot
          your password?” on the login page.
        </p>
      </Section>
      <Section title="Delete this account">
        <DeleteAccount user={user} />
      </Section>
    </>
  )
}

function Allowance({ user }: { user: Account }) {
  const [typed, setTyped] = useState(user.ai_allowance?.toString() ?? '')
  const save = useAction(async (perDay: number | null) => {
    await load(db().rpc('admin_set_ai_allowance', { p_user: user.id, p_per_day: perDay }))
    if (perDay === null) setTyped('')
    return perDay === null
      ? 'The ordinary limit applies again.'
      : perDay
        ? `The limit is now ${plural(perDay, 'request')} a day.`
        : 'The AI is switched off for this person.'
  })
  return (
    <Card>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save.mutate(Number(typed))
        }}
      >
        <TextField
          label="Own limit for this person"
          type="number"
          min={0}
          max={1000}
          required
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="min-w-56 flex-1"
          hint={`The ordinary limit is ${formatCount(user.ai_per_day)} a day. 0 switches the AI off.`}
        />
        <div className="flex flex-wrap gap-3 sm:mb-7">
          <Button type="submit" variant="secondary" busy={save.isPending}>
            Save limit
          </Button>
          {user.ai_allowance !== null && (
            <Button variant="quiet" disabled={save.isPending} onClick={() => save.mutate(null)}>
              Use the ordinary limit
            </Button>
          )}
        </div>
      </form>
      <div className="mt-3 empty:hidden">
        <ActionError error={save.error} />
        {save.isSuccess && <Notice tone="success">{save.data}</Notice>}
      </div>
    </Card>
  )
}

function DeleteAccount({ user }: { user: Account }) {
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const remove = useAction(
    () => backend('account', { action: 'delete_user', user_id: user.id, confirm: typed }),
    () => navigate('/admin/users', { replace: true, state: { deleted: user.email } }),
  )
  if (user.roles.includes('admin'))
    return <Notice>Remove the administrator role first. Then this account can be deleted.</Notice>
  return (
    <Card>
      <p>
        This removes the account with its conversations, pictures, results and classes for good. It
        cannot be undone. Suspend the account if you are not sure.
      </p>
      <form
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          remove.mutate()
        }}
      >
        <TextField
          label="Type the email address to confirm"
          value={typed}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => setTyped(event.target.value)}
          className="min-w-56 flex-1"
        />
        <Button
          type="submit"
          variant="danger"
          size="normal"
          busy={remove.isPending}
          disabled={typed.trim().toLowerCase() !== user.email.toLowerCase()}
        >
          Delete account
        </Button>
      </form>
      <div className="mt-3 empty:hidden">
        <ActionError error={remove.error} />
      </div>
    </Card>
  )
}
