import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { List, Page, Pager } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { load, loadPage, useAction } from '@/lib/data'
import { formatDateTime, type Mode, modes } from '@/lib/format'
import { db } from '@/lib/supabase'
import { useDebounced } from '@/lib/useDebounced'

const SIZE = 20

export function HistoryPage() {
  const me = useMe()
  const [page, setPage] = useState(0)
  const [mode, setMode] = useState('')
  const [typed, setTyped] = useState('')
  const search = useDebounced(typed)
  const sessions = useQuery({
    queryKey: ['history', page, mode, search],
    placeholderData: (previous) => previous,
    queryFn: () => {
      let query = db()
        .from('learning_sessions')
        .select('id, title, mode, updated_at', { count: 'exact' })
        .eq('user_id', me.id)
      if (mode) query = query.eq('mode', mode)
      if (search.trim()) query = query.ilike('title', `%${search.trim().replace(/[%_\\*]/g, '')}%`)
      return loadPage<{ id: string; title: string; mode: Mode; updated_at: string }>(
        query.order('updated_at', { ascending: false }).range(page * SIZE, page * SIZE + SIZE - 1),
      )
    },
  })
  const remove = useAction((id: string) =>
    load(db().from('learning_sessions').delete().eq('id', id)),
  )
  return (
    <Page title="History" intro="Your conversations with the tutor. Only you can see them.">
      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <TextField
          label="Search titles"
          type="search"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value)
            setPage(0)
          }}
        />
        <Select
          label="Mode"
          value={mode}
          onChange={(event) => {
            setMode(event.target.value)
            setPage(0)
          }}
          options={[['', 'All modes'], ...Object.entries(modes)]}
        />
      </div>
      <ActionError error={remove.error} />
      <Loaded query={sessions}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <List>
                {rows.map((row) => (
                  <li key={row.id} className="flex items-center gap-4 px-5 py-3.5">
                    <Link
                      to={`/app/tutor/${row.id}`}
                      className="min-w-0 flex-1 underline-offset-4 hover:underline"
                    >
                      <span className="line-clamp-2 font-semibold break-words text-heading">
                        {row.title}
                      </span>
                      <span className="block text-sm text-muted">
                        {modes[row.mode]}, {formatDateTime(row.updated_at)}
                      </span>
                    </Link>
                    <ConfirmButton
                      label="Delete"
                      title="Delete this conversation?"
                      confirm="Delete conversation"
                      busy={remove.isPending && remove.variables === row.id}
                      onConfirm={() => remove.mutate(row.id)}
                    >
                      All its messages and the tutor’s notes about it will be removed for good.
                    </ConfirmButton>
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title={search || mode ? 'Nothing matches' : 'No conversations yet'} />
          )
        }
      </Loaded>
    </Page>
  )
}
