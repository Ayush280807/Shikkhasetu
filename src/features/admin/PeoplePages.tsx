import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { Card, List, Page, Pager, RowLink } from '@/components/ui/Page'
import { type Role, useMe } from '@/features/auth/auth'
import { useAddress } from '@/lib/address'
import { load, useAction } from '@/lib/data'
import { formatAgo, formatDate, plural } from '@/lib/format'
import { db } from '@/lib/supabase'

type Status = 'active' | 'suspended'
type UserRow = {
  id: string
  full_name: string
  email: string
  status: Status
  roles: Role[]
  created_at: string
  last_sign_in_at: string | null
  is_confirmed: boolean
  has_two_step: boolean
  total: number
}
const SIZE = 25
const roleNames = {
  student: 'Student',
  teacher: 'Teacher',
  reviewer: 'Reviewer',
  admin: 'Administrator',
  owner: 'Owner',
}
const roleTones = {
  student: 'outline',
  teacher: 'teal',
  reviewer: 'teal',
  admin: 'navy',
  owner: 'sun',
} as const
const roleFilter = {
  teacher: 'Teachers',
  reviewer: 'Reviewers',
  admin: 'Administrators',
  student: 'Students',
}
const stateFilter = {
  new: 'Joined in the last 7 days',
  unconfirmed: 'Email not confirmed',
  suspended: 'Suspended',
}

export function RoleBadges({
  roles,
  status,
  confirmed = true,
}: {
  roles: Role[]
  status: Status
  confirmed?: boolean
}) {
  return (
    <span className="mt-2 flex flex-wrap gap-1.5">
      {roles.map((role) => (
        <Badge key={role} tone={roleTones[role]}>
          {roleNames[role]}
        </Badge>
      ))}
      {status === 'suspended' && <Badge tone="danger">Suspended</Badge>}
      {!confirmed && <Badge tone="sun">Email not confirmed</Badge>}
    </span>
  )
}

export function UsersPage() {
  const me = useMe()
  const { deleted } = (useLocation().state ?? {}) as { deleted?: string }
  const { get, set, page, setPage } = useAddress()
  const find = get('find')
  // An unknown value in the address counts as no filter.
  const role = Object.hasOwn(roleFilter, get('role')) ? get('role') : ''
  const state = Object.hasOwn(stateFilter, get('state')) ? get('state') : ''
  const users = useQuery({
    queryKey: ['users', find, role, state, page],
    placeholderData: (previous) => previous,
    queryFn: () =>
      load<UserRow[]>(
        db().rpc('admin_list_users', {
          p_search: find,
          p_role: role || null,
          p_state: state || null,
          p_limit: SIZE,
          p_offset: page * SIZE,
        }),
      ),
  })
  return (
    <Page
      title="Users and roles"
      intro="Open an account to change its roles, access and AI limit. Every change is recorded in the activity log."
    >
      {deleted && <Notice tone="success">The account {deleted} was deleted.</Notice>}
      <form
        className="grid grid-cols-2 items-end gap-4 lg:grid-cols-[minmax(0,1fr)_12rem_15rem_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          set({ find: (new FormData(event.currentTarget).get('find') as string).trim() })
        }}
      >
        <TextField
          key={find}
          label="Name or email"
          name="find"
          type="search"
          maxLength={100}
          defaultValue={find}
          className="max-lg:col-span-2"
        />
        <Select
          label="Role"
          value={role}
          onChange={(event) => set({ role: event.target.value })}
          options={[['', 'Every role'], ...Object.entries(roleFilter)]}
        />
        <Select
          label="Show"
          value={state}
          onChange={(event) => set({ state: event.target.value })}
          options={[['', 'All accounts'], ...Object.entries(stateFilter)]}
        />
        <Button type="submit" variant="secondary" className="max-lg:col-span-2">
          Search
        </Button>
      </form>
      <Loaded query={users}>
        {(list) =>
          list.length ? (
            <div>
              <p className="mb-3 text-muted">{plural(list[0]!.total, 'account')}</p>
              <List>
                {list.map((user) => (
                  <li key={user.id}>
                    <RowLink
                      to={`/admin/users/${user.id}`}
                      aside={
                        <span className="text-sm max-sm:hidden">
                          {user.last_sign_in_at
                            ? `Last login ${formatAgo(user.last_sign_in_at)}`
                            : 'Never logged in'}
                        </span>
                      }
                    >
                      <span className="font-semibold break-words text-heading">
                        {user.full_name || 'No name yet'}
                      </span>
                      {user.id === me.id && <span className="text-muted"> (you)</span>}
                      <span className="block text-sm text-muted">
                        <span className="break-all">{user.email}</span>
                        <span className="block sm:inline">
                          <span className="max-sm:hidden">, </span>joined{' '}
                          {formatDate(user.created_at)}
                        </span>
                      </span>
                      <RoleBadges
                        roles={user.roles}
                        status={user.status}
                        confirmed={user.is_confirmed}
                      />
                    </RowLink>
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={list[0]!.total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="Nobody matches">
              {(find || role || state) && (
                <Link to="/admin/users" className="text-link">
                  Show all accounts
                </Link>
              )}
            </Empty>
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
const applicationFilter = { pending: 'Waiting', approved: 'Approved', rejected: 'Not approved' }

export function TeacherApplicationsPage() {
  const { get, set } = useAddress()
  const status = Object.hasOwn(applicationFilter, get('status')) ? get('status') : 'pending'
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
        onChange={(event) => set({ status: event.target.value })}
        options={Object.entries(applicationFilter)}
      />
      <ActionError error={review.error} />
      <Loaded query={applications}>
        {(list) =>
          list.length ? (
            <ul className="grid gap-4">
              {list.map((item) => (
                <li key={item.user_id}>
                  <Card>
                    <h2 className="text-lg font-bold">
                      <Link to={`/admin/users/${item.user_id}`} className="hover:underline">
                        {item.name || 'No name'}
                      </Link>
                    </h2>
                    <p>
                      {item.institution_name}. {item.expertise}
                    </p>
                    {item.message && (
                      <p className="mt-2 break-words whitespace-pre-wrap text-muted">
                        {item.message}
                      </p>
                    )}
                    <p className="mt-1 text-sm text-muted">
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

type ClassRow = {
  id: string
  name: string
  subject: string | null
  teacher_id: string
  teacher: string
  students: number
  assignments: number
  is_archived: boolean
  created_at: string
  total: number
}

/** Every class on the website. Its work stays between the teacher and the students. */
export function AllClassesPage() {
  const { get, set, page, setPage } = useAddress()
  const find = get('find')
  const classes = useQuery({
    queryKey: ['admin-classes', find, page],
    placeholderData: (previous) => previous,
    queryFn: () =>
      load<ClassRow[]>(
        db().rpc('admin_classes', { p_search: find, p_limit: SIZE, p_offset: page * SIZE }),
      ),
  })
  const archive = useAction((change: { id: string; archived: boolean }) =>
    load(db().rpc('admin_archive_class', { p_class: change.id, p_archived: change.archived })),
  )
  return (
    <Page
      title="All classes"
      intro="Archive a class that should not take new students. Its work and marks are kept."
    >
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          set({ find: (new FormData(event.currentTarget).get('find') as string).trim() })
        }}
      >
        <TextField
          key={find}
          label="Class or teacher"
          name="find"
          type="search"
          maxLength={100}
          defaultValue={find}
          className="min-w-56 flex-1"
        />
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>
      <ActionError error={archive.error} />
      <Loaded query={classes}>
        {(list) =>
          list.length ? (
            <div>
              <p className="mb-3 text-muted">{plural(list[0]!.total, 'class', 'classes')}</p>
              <List>
                {list.map((item) => {
                  const busy = archive.isPending && archive.variables.id === item.id
                  return (
                    <li key={item.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                      <div className="min-w-56 flex-1">
                        <p className="font-semibold break-words text-heading">
                          {item.name} {item.is_archived && <Badge tone="outline">Archived</Badge>}
                        </p>
                        <p className="text-sm text-muted">
                          <Link to={`/admin/users/${item.teacher_id}`} className="text-link">
                            {item.teacher || 'No name'}
                          </Link>
                          {item.subject && `, ${item.subject}`}
                        </p>
                        <p className="text-sm text-muted">
                          {plural(item.students, 'student')},{' '}
                          {plural(item.assignments, 'assignment')}, since{' '}
                          {formatDate(item.created_at)}
                        </p>
                      </div>
                      {item.is_archived ? (
                        <Button
                          variant="secondary"
                          size="small"
                          busy={busy}
                          onClick={() => archive.mutate({ id: item.id, archived: false })}
                        >
                          Reopen
                        </Button>
                      ) : (
                        <ConfirmButton
                          label="Archive"
                          variant="secondary"
                          title={`Archive “${item.name}”?`}
                          confirm="Archive"
                          busy={busy}
                          onConfirm={() => archive.mutate({ id: item.id, archived: true })}
                        >
                          Nobody new can join. Students and the teacher keep what is in it, and you
                          can reopen it.
                        </ConfirmButton>
                      )}
                    </li>
                  )
                })}
              </List>
              <Pager page={page} size={SIZE} total={list[0]!.total} onChange={setPage} />
            </div>
          ) : (
            <Empty title={find ? 'No class matches' : 'No teacher has made a class yet'} />
          )
        }
      </Loaded>
    </Page>
  )
}
