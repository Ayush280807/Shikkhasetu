import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { List, Page, Section } from '@/components/ui/Page'
import type { Role } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { formatAgo, formatCount, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { describeAction } from './activity'
import { RoleBadges } from './PeoplePages'

type State = {
  tables: number
  tables_without_rules: string[]
  public_buckets: string[]
  visitor_functions: string[]
  log_is_locked: boolean
  requests_are_counted: boolean
  accounts: number
  passwords: number
  passwords_unsafe: number
  unconfirmed: number
  devices: number
  team: {
    id: string
    name: string
    status: 'active' | 'suspended'
    last_sign_in_at: string | null
    roles: Role[]
    has_two_step: boolean
  }[]
  refused: { action: string; times: number; last_at: string }[]
  old_logins: number
  /** What happened to accounts in the last seven days. */
  week: Record<keyof typeof events, number>
}

/** What can be a sign of an attack when there is much more of it than usual. */
const events = {
  new_accounts: 'New accounts',
  password_resets: 'People who asked for a new password',
  password_changes: 'Changed passwords',
  two_step_off: 'Two-step verification switched off',
  limits: 'People who reached a limit against overuse',
  ai_used_up: 'People who used up their AI questions (last 24 hours)',
}

/** What visitors may ask the database. They return only public study material. */
const forVisitors = ['academic_coverage', 'count_request', 'exam_paper', 'search_papers']

type Check = { title: string; isFine: boolean; text: ReactNode }

/** Compares the state of the database with what it should be. */
function checksOf(s: State): Check[] {
  const strange = s.visitor_functions.filter((name) => !forVisitors.includes(name))
  const without = s.team.filter((person) => !person.has_two_step)
  return [
    {
      title: 'Access rules',
      isFine: !s.tables_without_rules.length,
      text: s.tables_without_rules.length
        ? `These tables have no access rules: ${s.tables_without_rules.join(', ')}. Anybody could read them.`
        : `All ${s.tables} tables have their own access rules.`,
    },
    {
      title: 'Uploaded files',
      isFine: !s.public_buckets.length,
      text: s.public_buckets.length
        ? `These folders are open to everybody: ${s.public_buckets.join(', ')}.`
        : 'Every folder is private.',
    },
    {
      title: 'Visitors',
      isFine: !strange.length,
      text: strange.length
        ? `Visitors can also call: ${strange.join(', ')}. Check whether this is intended.`
        : 'Without an account only public study material can be read.',
    },
    {
      title: 'Activity log',
      isFine: s.log_is_locked,
      text: s.log_is_locked
        ? 'Nobody can change or delete an entry.'
        : 'The protection against changes is switched off in the database.',
    },
    {
      title: 'Floods of requests',
      isFine: s.requests_are_counted,
      text: s.requests_are_counted
        ? 'In one minute nobody can change more than 300 things or ask the services of the backend more than 120 times.'
        : 'The database does not count how often one person changes something.',
    },
    {
      title: 'Forgotten logins',
      isFine: !s.old_logins,
      text: s.old_logins
        ? `${plural(s.old_logins, 'login')} should have ended already. Look at Admin > Background work, whether the timer runs.`
        : 'A login ends after 30 days without use, and in the team after 12 hours. Logging out ends it at once.',
    },
    {
      title: 'Passwords',
      isFine: !s.passwords_unsafe,
      text: s.passwords_unsafe
        ? `${plural(s.passwords_unsafe, 'password')} ${s.passwords_unsafe === 1 ? 'is' : 'are'} not stored in the safe form.`
        : s.passwords
          ? `${s.passwords === 1 ? 'The only password is' : `All ${formatCount(s.passwords)} passwords are`} stored as a bcrypt hash of 60 characters. Two equal passwords look different, and nobody can read them.`
          : 'No password is stored yet.',
    },
    {
      title: 'Two-step verification',
      isFine: !without.length,
      text: without.length
        ? `${without.map((person) => person.name).join(', ')} ${without.length === 1 ? 'has' : 'have'} not set it up. Until then the role gives no access.`
        : 'Everybody in the team uses it.',
    },
  ]
}

/** For the owner. Looks at the real state of the database each time it is opened. */
export function SecurityPage() {
  const state = useQuery({
    queryKey: ['admin-security'],
    staleTime: 0,
    queryFn: () => load<State>(db().rpc('admin_security')),
  })
  return (
    <Page
      title="Security"
      intro="This page looks at the database each time you open it. It shows whether the protections are in place, not whether the platform is free of mistakes."
      actions={
        <Button variant="secondary" busy={state.isFetching} onClick={() => void state.refetch()}>
          Check again
        </Button>
      }
    >
      <Loaded query={state}>
        {(data) => {
          const checks = checksOf(data)
          const problems = checks.filter((check) => !check.isFine).length
          return (
            <>
              <div role="status">
                <Notice tone={problems ? 'warning' : 'info'}>
                  {problems
                    ? `${plural(problems, 'protection')} ${problems === 1 ? 'needs' : 'need'} your attention.`
                    : 'All protections that can be checked here are in place.'}
                </Notice>
              </div>
              <Section title="Protections">
                <List>
                  {checks.map(({ title, isFine, text }) => {
                    const Icon = isFine ? CircleCheck : CircleAlert
                    return (
                      <li key={title} className="flex gap-3.5 px-5 py-4">
                        <Icon
                          aria-hidden="true"
                          className={`mt-0.5 size-5 shrink-0 ${isFine ? 'text-accent' : 'text-sun-ink'}`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-heading">
                            {title}
                            {!isFine && <Badge tone="sun">Needs attention</Badge>}
                          </p>
                          <p className="break-words text-muted">{text}</p>
                        </div>
                      </li>
                    )
                  })}
                </List>
              </Section>
              <Section title="Who has extra rights">
                <List>
                  {data.team.map((person) => (
                    <li
                      key={person.id}
                      className="flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4"
                    >
                      <div className="min-w-48 flex-1">
                        <Link to={`/admin/users/${person.id}`} className="text-link">
                          {person.name}
                        </Link>
                        <p className="text-sm text-muted">
                          {person.last_sign_in_at
                            ? `Last login ${formatAgo(person.last_sign_in_at)}`
                            : 'Never logged in'}
                          {`, two-step verification ${person.has_two_step ? 'on' : 'off'}`}
                        </p>
                      </div>
                      <RoleBadges roles={person.roles} status={person.status} />
                    </li>
                  ))}
                </List>
              </Section>
              <Section
                title="Refused in the last 30 days"
                action={
                  <Link to="/admin/logs?outcome=refused" className="text-link">
                    All entries
                  </Link>
                }
              >
                {data.refused.length ? (
                  <List>
                    {data.refused.map((row) => (
                      <li
                        key={row.action}
                        className="flex flex-wrap justify-between gap-x-6 px-5 py-4"
                      >
                        <span className="font-semibold text-heading">
                          {describeAction(row.action)}
                        </span>
                        <span className="text-muted">
                          {plural(row.times, 'time')}, last {formatAgo(row.last_at)}
                        </span>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="Nothing was refused" />
                )}
                <p className="mt-3 text-sm text-muted">
                  Failed logins are not in this list. You find them in Supabase under
                  Authentication, Logs.
                </p>
              </Section>
              <Section
                title="Accounts in the last 7 days"
                action={
                  <Link to="/admin/logs?kind=people" className="text-link">
                    All entries
                  </Link>
                }
              >
                <List>
                  {Object.entries(events).map(([name, text]) => (
                    <li key={name} className="flex justify-between gap-x-6 px-5 py-4">
                      <span className="font-semibold text-heading">{text}</span>
                      <span className="text-muted">
                        {formatCount(data.week[name as keyof typeof events])}
                      </span>
                    </li>
                  ))}
                </List>
                <p className="mt-3 text-sm text-muted">
                  Look closer when a number is much higher than usual. The activity log says when it
                  happened and to whom.
                </p>
              </Section>
              <Section title="Logins">
                <p>
                  {plural(data.devices, 'device')} logged in, {plural(data.accounts, 'account')} in
                  total
                  {data.unconfirmed > 0 && (
                    <>
                      ,{' '}
                      <Link to="/admin/users?state=unconfirmed" className="text-link">
                        {formatCount(data.unconfirmed)} without a confirmed email address
                      </Link>
                    </>
                  )}
                  . You can log everyone out in the{' '}
                  <Link to="/admin/settings" className="text-link">
                    platform settings
                  </Link>
                  .
                </p>
              </Section>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}
