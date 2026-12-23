import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { Card, List, Meter, Page, Pager, Section, Stat, Stats } from '@/components/ui/Page'
import { type Role, useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { formatCount, formatDate, formatUsd } from '@/lib/format'
import { db } from '@/lib/supabase'

type Overview = Record<
  | 'users'
  | 'new_users_7d'
  | 'teachers'
  | 'pending_teachers'
  | 'documents_approved'
  | 'documents_waiting'
  | 'unverified_syllabi'
  | 'unchecked_sets'
  | 'open_reports'
  | 'bank_questions'
  | 'spent_usd'
  | 'budget_usd',
  number
>

export function AdminHomePage() {
  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => load<Overview>(db().rpc('admin_overview')),
  })
  return (
    <Page title="Administration">
      <Loaded query={overview}>
        {(o) => {
          const tasks = [
            {
              count: o.pending_teachers,
              label: 'Teacher applications to review',
              to: '/admin/teachers',
            },
            {
              count: o.unverified_syllabi,
              label: 'Syllabus versions to verify',
              to: '/admin/academic',
            },
            {
              count: o.unchecked_sets,
              label: 'Sets of important questions to check',
              to: '/admin/important-questions?show=unverified',
            },
            { count: o.documents_waiting, label: 'Documents to review', to: '/admin/documents' },
            { count: o.open_reports, label: 'Content reports to answer', to: '/admin/reports' },
          ].filter((task) => task.count > 0)
          return (
            <>
              <Section title="Needs your attention">
                {tasks.length ? (
                  <List>
                    {tasks.map((task) => (
                      <li key={task.to}>
                        <Link
                          to={task.to}
                          className="flex justify-between gap-3 px-5 py-4 font-semibold text-navy hover:bg-mist"
                        >
                          {task.label}
                          <span>{formatCount(task.count)}</span>
                        </Link>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="Everything is up to date" />
                )}
              </Section>
              <Stats>
                <Stat
                  label="Users"
                  value={formatCount(o.users)}
                  note={`${formatCount(o.new_users_7d)} new in 7 days`}
                />
                <Stat label="Teachers" value={formatCount(o.teachers)} />
                <Stat label="Approved documents" value={formatCount(o.documents_approved)} />
                <Stat label="Bank questions" value={formatCount(o.bank_questions)} />
              </Stats>
              <Card>
                <Meter
                  label="AI budget used this month"
                  value={
                    o.budget_usd > 0
                      ? Math.min(100, Math.round((100 * o.spent_usd) / o.budget_usd))
                      : 100
                  }
                  note={`${formatUsd(o.spent_usd)} of ${formatUsd(o.budget_usd)} (calculated from token prices)`}
                />
              </Card>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

type UserRow = {
  id: string
  full_name: string
  email: string
  status: 'active' | 'suspended'
  roles: Role[]
  created_at: string
  total: number
}
const SIZE = 25

export function UsersPage() {
  const me = useMe()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const users = useQuery({
    queryKey: ['users', search, page],
    placeholderData: (previous) => previous,
    queryFn: () =>
      load<UserRow[]>(
        db().rpc('admin_list_users', { p_search: search, p_limit: SIZE, p_offset: page * SIZE }),
      ),
  })
  const setRole = useAction((change: { user: string; role: Role; grant: boolean }) =>
    load(
      db().rpc('admin_set_role', {
        p_user: change.user,
        p_role: change.role,
        p_grant: change.grant,
      }),
    ),
  )
  const setStatus = useAction((change: { user: string; status: UserRow['status'] }) =>
    load(db().rpc('admin_set_status', { p_user: change.user, p_status: change.status })),
  )
  return (
    <Page title="Users and roles" intro="Every change here is recorded in the activity log.">
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          setSearch((new FormData(event.currentTarget).get('search') as string).trim())
          setPage(0)
        }}
      >
        <TextField label="Name or email" name="search" type="search" className="min-w-56 flex-1" />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <ActionError error={setRole.error ?? setStatus.error} />
      <Loaded query={users}>
        {(list) =>
          list.length ? (
            <div>
              <List>
                {list.map((user) => (
                  <li
                    key={user.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4"
                  >
                    <div className="min-w-56 flex-1">
                      <p className="font-semibold break-words text-navy">
                        {user.full_name || 'No name yet'}{' '}
                        {user.id === me.id && <span className="font-normal text-slate">(you)</span>}
                      </p>
                      <p className="text-sm break-all text-slate">
                        {user.email}, joined {formatDate(user.created_at)}
                      </p>
                      <p className="mt-1.5 flex flex-wrap gap-1.5">
                        {user.roles.map((role) => (
                          <Badge
                            key={role}
                            tone={
                              role === 'admin' ? 'navy' : role === 'teacher' ? 'teal' : 'outline'
                            }
                          >
                            {role}
                          </Badge>
                        ))}
                        {user.status === 'suspended' && <Badge tone="sun">suspended</Badge>}
                      </p>
                    </div>
                    {user.id !== me.id && (
                      <div className="flex flex-wrap gap-2">
                        {(['teacher', 'admin'] as const).map((role) => {
                          const has = user.roles.includes(role)
                          return (
                            <ConfirmButton
                              key={role}
                              label={`${has ? 'Remove' : 'Make'} ${role}`}
                              variant={has ? 'danger' : 'secondary'}
                              title={`${has ? 'Remove' : 'Give'} the ${role} role?`}
                              confirm={has ? 'Remove role' : 'Give role'}
                              onConfirm={() => setRole.mutate({ user: user.id, role, grant: !has })}
                            >
                              {role === 'admin'
                                ? 'Administrators can change users, content, AI settings and the budget.'
                                : 'Teachers can create classes and see the results of students who join them.'}
                            </ConfirmButton>
                          )
                        })}
                        {user.status === 'active' ? (
                          <ConfirmButton
                            label="Suspend"
                            title="Suspend this account?"
                            confirm="Suspend"
                            onConfirm={() =>
                              setStatus.mutate({ user: user.id, status: 'suspended' })
                            }
                          >
                            {user.full_name || user.email} loses access at once. Nothing is deleted,
                            and you can undo this.
                          </ConfirmButton>
                        ) : (
                          <Button
                            variant="secondary"
                            size="small"
                            onClick={() => setStatus.mutate({ user: user.id, status: 'active' })}
                          >
                            Reactivate
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={list[0]!.total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="Nobody matches" />
          )
        }
      </Loaded>
    </Page>
  )
}

type Application = {
  user_id: string
  institution_name: string
  expertise: string
  message: string
  status: 'pending' | 'approved' | 'rejected'
  review_note: string
  created_at: string
}

export function TeacherApplicationsPage() {
  const [status, setStatus] = useState('pending')
  const applications = useQuery({
    queryKey: ['applications', status],
    queryFn: async () => {
      const rows = await load<Application[]>(
        db()
          .from('teacher_profiles')
          .select('*')
          .eq('status', status)
          .order('created_at')
          .limit(100),
      )
      if (!rows.length) return []
      const names = await load<{ id: string; full_name: string }[]>(
        db()
          .from('profiles')
          .select('id, full_name')
          .in(
            'id',
            rows.map((r) => r.user_id),
          ),
      )
      return rows.map((row) => ({
        ...row,
        name: names.find((n) => n.id === row.user_id)?.full_name ?? '',
      }))
    },
  })
  const review = useAction((input: { user: string; approve: boolean; note: string }) =>
    load(
      db().rpc('review_teacher', {
        p_user: input.user,
        p_approve: input.approve,
        p_note: input.note,
      }),
    ),
  )
  return (
    <Page
      title="Teacher applications"
      intro="Confirm that the person teaches at the institution before you approve."
    >
      <Select
        label="Show"
        className="max-w-xs"
        value={status}
        onChange={(event) => setStatus(event.target.value)}
        options={[
          ['pending', 'Waiting'],
          ['approved', 'Approved'],
          ['rejected', 'Not approved'],
        ]}
      />
      <ActionError error={review.error} />
      <Loaded query={applications}>
        {(list) =>
          list.length ? (
            <ul className="grid gap-4">
              {list.map((item) => (
                <li key={item.user_id}>
                  <Card>
                    <h2 className="text-lg font-bold">{item.name || 'No name'}</h2>
                    <p>
                      {item.institution_name}. {item.expertise}
                    </p>
                    {item.message && (
                      <p className="mt-2 break-words whitespace-pre-wrap text-slate">
                        {item.message}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-slate">
                      Applied on {formatDate(item.created_at)}
                    </p>
                    <form
                      className="mt-4 flex flex-wrap items-end gap-3"
                      onSubmit={(event) => {
                        event.preventDefault()
                        const approve =
                          (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
                          'approve'
                        review.mutate({
                          user: item.user_id,
                          approve,
                          note: new FormData(event.currentTarget).get('note') as string,
                        })
                      }}
                    >
                      <TextField
                        label="Note to the applicant"
                        name="note"
                        maxLength={500}
                        defaultValue={item.review_note}
                        className="min-w-56 flex-1"
                      />
                      {item.status !== 'approved' && (
                        <Button type="submit" value="approve" busy={review.isPending}>
                          Approve
                        </Button>
                      )}
                      {item.status !== 'rejected' && (
                        <Button
                          type="submit"
                          value="reject"
                          variant="danger"
                          size="normal"
                          busy={review.isPending}
                        >
                          {item.status === 'approved' ? 'Withdraw approval' : 'Do not approve'}
                        </Button>
                      )}
                    </form>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Nothing here" />
          )
        }
      </Loaded>
    </Page>
  )
}
