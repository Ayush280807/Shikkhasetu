import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, Empty, Loaded } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { List, Page, Pager } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { useAddress } from '@/lib/address'
import { toCsv } from '@/lib/csv'
import { load, loadPage, useAction } from '@/lib/data'
import { saveFile } from '@/lib/files'
import { formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { describeAction, describeDetails, logKinds } from './activity'

type Entry = {
  id: number
  actor_id: string | null
  action: string
  entity: string
  entity_id: string | null
  details: Record<string, unknown>
  outcome: 'done' | 'refused' | 'failed'
  created_at: string
}
const SIZE = 50
/** The most entries in one file. More than this has to be downloaded by month. */
const MOST = 5000
const PART = 1000
const kindNames = {
  people: 'Accounts and roles',
  classes: 'Classes',
  content: 'Study content',
  settings: 'Settings and AI',
}

/** The start of a day in this person's own time zone, or of the day after it. */
function startOf(day: string, add = 0) {
  const date = new Date(`${day}T00:00`)
  if (Number.isNaN(date.getTime())) return null
  date.setDate(date.getDate() + add)
  return date.toISOString()
}

/** The names of these people. Long lists are asked for in parts, because addresses have a limit. */
async function findNames(ids: (string | null)[]) {
  const wanted = [...new Set(ids.filter((id) => id !== null))]
  const names = new Map<string, string>()
  for (let i = 0; i < wanted.length; i += 100) {
    const rows = await load<{ id: string; full_name: string }[]>(
      db()
        .from('profiles')
        .select('id, full_name')
        .in('id', wanted.slice(i, i + 100)),
    )
    for (const row of rows) names.set(row.id, row.full_name || 'No name')
  }
  return names
}
const outcomes = { done: 'Done', refused: 'Refused', failed: 'Failed' }
/** Entries without a person come from the server, or from an account that no longer exists. */
const who = (entry: Entry, names: Map<string, string>) =>
  names.get(entry.actor_id ?? '') ??
  (entry.details.by === 'server settings' ? 'Server settings' : 'Deleted account')

export function LogsPage() {
  const isOwner = useMe().roles.includes('owner')
  const { get, set, page, setPage } = useAddress()
  const kind = Object.hasOwn(logKinds, get('kind')) ? get('kind') : ''
  const by = get('by')
  const from = startOf(get('from'))
  const to = startOf(get('to'), 1)
  const outcome = Object.hasOwn(outcomes, get('outcome')) ? get('outcome') : ''
  const filtered = Boolean(kind || by || from || to || outcome)

  function entries(first: number, last: number) {
    let query = db()
      .from('activity_logs')
      .select('id, actor_id, action, entity, entity_id, details, outcome, created_at', {
        count: 'exact',
      })
    if (kind) query = query.in('entity', logKinds[kind]!)
    if (by) query = query.eq('actor_id', by)
    if (outcome) query = query.eq('outcome', outcome)
    if (from) query = query.gte('created_at', from)
    if (to) query = query.lt('created_at', to)
    return loadPage<Entry>(query.order('id', { ascending: false }).range(first, last))
  }
  const logs = useQuery({
    queryKey: ['logs', kind, by, from, to, outcome, page],
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const found = await entries(page * SIZE, page * SIZE + SIZE - 1)
      const people = found.rows.map((row) => (row.entity === 'user' ? row.entity_id : null))
      const names = await findNames([by || null, ...found.rows.map((r) => r.actor_id), ...people])
      return { ...found, names }
    },
  })
  const download = useAction(async () => {
    const rows: Entry[] = []
    for (let first = 0; first < MOST; first += PART) {
      const found = await entries(first, first + PART - 1)
      rows.push(...found.rows)
      if (rows.length >= found.total || !found.rows.length) break
    }
    const names = await findNames(rows.map((row) => row.actor_id))
    saveFile(
      `activity-log-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv([
        ['Time (UTC)', 'Person', 'What', 'Outcome', 'Record', 'Record ID', 'Details'],
        ...rows.map((row) => [
          row.created_at,
          who(row, names),
          describeAction(row.action),
          row.outcome,
          row.entity,
          row.entity_id ?? '',
          describeDetails(row.details),
        ]),
      ]),
      'text/csv',
    )
    return rows.length
  })
  return (
    <Page
      title="Activity log"
      intro={`${isOwner ? 'What the team and teachers changed, and what was refused' : 'What you changed'}, newest first. Nobody can edit or delete an entry.`}
      actions={
        <Button variant="secondary" busy={download.isPending} onClick={() => download.mutate()}>
          Download as CSV
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Select
          label="Show"
          value={kind}
          onChange={(event) => set({ kind: event.target.value })}
          options={[['', 'Everything'], ...Object.entries(kindNames)]}
        />
        <Select
          label="Outcome"
          value={outcome}
          onChange={(event) => set({ outcome: event.target.value })}
          options={[['', 'Any'], ...Object.entries(outcomes)]}
        />
        <TextField
          label="From"
          type="date"
          value={get('from')}
          onChange={(event) => set({ from: event.target.value })}
        />
        <TextField
          label="To"
          type="date"
          value={get('to')}
          onChange={(event) => set({ to: event.target.value })}
        />
      </div>
      <ActionError error={download.error} />
      <Loaded query={logs}>
        {({ rows, total, names }) => (
          <div>
            <p className="mb-3 flex flex-wrap gap-x-4 text-muted">
              {(total > 0 || filtered) && plural(total, 'change')}
              {by && ` by ${names.get(by) ?? 'this account'}`}
              {download.isSuccess && download.data < total && (
                <span role="status">
                  The file has the newest {plural(download.data, 'change')}. Choose dates to get
                  older ones.
                </span>
              )}
              {filtered && (
                <Link to="/admin/logs" className="text-link">
                  Show everything
                </Link>
              )}
            </p>
            {rows.length ? (
              <List>
                {rows.map((row) => {
                  const person = row.entity === 'user' && row.entity_id
                  const name = person ? names.get(person) : undefined
                  return (
                    <li
                      key={row.id}
                      className="grid gap-x-6 gap-y-0.5 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-heading">
                          {describeAction(row.action)}
                          {person && name && (
                            <>
                              {': '}
                              <Link to={`/admin/users/${person}`} className="text-link">
                                {name}
                              </Link>
                            </>
                          )}
                          {row.outcome !== 'done' && (
                            <span className="ml-2 inline-block">
                              <Badge tone="sun">{outcomes[row.outcome]}</Badge>
                            </span>
                          )}
                        </p>
                        <p className="text-sm break-words text-muted">
                          {describeDetails(row.details)}
                        </p>
                      </div>
                      <p className="text-sm text-muted sm:text-right">
                        {who(row, names)}
                        <span className="sm:hidden">, </span>
                        <time dateTime={row.created_at} className="sm:block">
                          {formatDateTime(row.created_at)}
                        </time>
                      </p>
                    </li>
                  )
                })}
              </List>
            ) : (
              <Empty title={filtered ? 'Nothing matches' : 'Nothing recorded yet'} />
            )}
            <Pager page={page} size={SIZE} total={total} onChange={setPage} />
          </div>
        )}
      </Loaded>
    </Page>
  )
}
