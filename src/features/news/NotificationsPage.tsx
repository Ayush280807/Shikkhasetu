import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Segmented } from '@/components/ui/fields'
import { Finder } from '@/components/ui/Finder'
import { Card, List, Page, Pager, Section, TabLinks } from '@/components/ui/Page'
import { Switch } from '@/components/ui/Switch'
import { useMe } from '@/features/auth/auth'
import { useEnrolment } from '@/features/student/academics'
import { useUniversities } from '@/features/universities/universities'
import { load, loadChange, loadPage, useAction } from '@/lib/data'
import { formatAgo, plural } from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { categoryOptions, type Notification, useFollows, useUnread } from './news'

const SIZE = 20

export function NotificationsPage() {
  const [params] = useSearchParams()
  const part = params.get('part') === 'settings' ? 'settings' : 'list'
  return (
    <Page
      title="Notifications"
      intro="They appear here and as a number on the bell. ShikkhaSetu does not send them by email or to your phone."
    >
      <TabLinks
        label="Notifications"
        current={part}
        tabs={[
          { key: 'list', to: '?', label: 'All notifications' },
          { key: 'settings', to: '?part=settings', label: 'What you are told' },
        ]}
      />
      {part === 'list' ? <Everything /> : <Preferences />}
    </Page>
  )
}

function Everything() {
  const [page, setPage] = useState(0)
  const unread = useUnread()
  const list = useQuery({
    queryKey: ['notifications', 'list', page],
    placeholderData: (before) => before,
    queryFn: () =>
      loadPage<Notification>(
        db()
          .from('notifications')
          .select('id, kind, title, body, link, amount, is_read, created_at', { count: 'exact' })
          .order('created_at', { ascending: false })
          .order('id')
          .range(page * SIZE, page * SIZE + SIZE - 1),
      ),
  })
  const readAll = useAction(() =>
    load(db().from('notifications').update({ is_read: true }).eq('is_read', false)),
  )
  const clear = useAction(
    () => load(db().from('notifications').delete().eq('is_read', true)),
    () => setPage(0),
  )
  return (
    <div className="grid gap-4">
      {Boolean(list.data?.total) && (
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            size="small"
            busy={readAll.isPending}
            disabled={!unread.data}
            onClick={() => readAll.mutate()}
          >
            Mark all as read
          </Button>
          <ConfirmButton
            label="Delete those you have read"
            title="Delete all notifications you have read?"
            confirm="Delete"
            busy={clear.isPending}
            onConfirm={() => clear.mutate()}
          >
            Only the notifications go away. The notices and papers they are about stay.
          </ConfirmButton>
        </div>
      )}
      <ActionError error={readAll.error ?? clear.error} />
      <Loaded query={list}>
        {({ rows, total }) =>
          total ? (
            <div>
              <List>
                {rows.map((item) => (
                  <Line key={item.id} item={item} />
                ))}
              </List>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="No notifications">
              You will be told here about news of your university, and when a question paper that
              you added is ready.
            </Empty>
          )
        }
      </Loaded>
    </div>
  )
}

function Line({ item }: { item: Notification }) {
  const queries = useQueryClient()
  const read = () => {
    if (item.is_read) return
    // The page behind the link must not wait for this.
    void load(db().from('notifications').update({ is_read: true }).eq('id', item.id))
      .then(() => queries.invalidateQueries({ queryKey: ['notifications'] }))
      .catch(() => {})
  }
  const remove = useAction(() => load(db().from('notifications').delete().eq('id', item.id)))
  return (
    <li className="flex items-start gap-2 pr-2 sm:pr-4">
      <Link
        to={item.link}
        onClick={read}
        className="min-w-0 flex-1 py-4 pl-5 transition-colors hover:text-heading"
      >
        <span
          className={`block break-words text-heading ${item.is_read ? 'font-medium' : 'font-bold'}`}
        >
          {!item.is_read && (
            <span className="mr-2 inline-block size-2 rounded-full bg-sun align-middle">
              <span className="sr-only">New:</span>
            </span>
          )}
          {item.title}
        </span>
        {item.body && (
          <span className="mt-0.5 line-clamp-3 block">
            {item.kind === 'digest' && item.amount > 1
              ? `${plural(item.amount, 'new notice')}. The newest: ${item.body}`
              : item.body}
          </span>
        )}
        <span className="mt-1 block text-sm text-muted">{formatAgo(item.created_at)}</span>
      </Link>
      <button
        type="button"
        aria-label={`Delete “${item.title}”`}
        title="Delete"
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
        className="mt-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-danger"
      >
        <Trash2 aria-hidden="true" className="size-4.5" />
      </button>
    </li>
  )
}

// What this person is told ---------------------------------------------------------------

type Wishes = { news: 'each' | 'daily' | 'off'; muted: string[]; work: boolean }
const usual: Wishes = { news: 'each', muted: [], work: true }

const WISHES = ['notification-preferences']

function Preferences() {
  const wishes = useQuery({
    queryKey: WISHES,
    queryFn: async () =>
      (
        await load<Wishes[]>(db().from('notification_preferences').select('news, muted, work'))
      )[0] ?? null,
  })
  return <Loaded query={wishes}>{(start) => <Choices start={start} />}</Loaded>
}

/** Every choice shows at once and is saved behind the scenes. */
function Choices({ start }: { start: Wishes | null }) {
  const me = useMe()
  const queries = useQueryClient()
  const told = usePlatform().data?.notify_about
  // Nothing is stored for a person until the first change.
  const stored = useRef(start)
  const [wishes, setWishes] = useState(start ?? usual)
  const save = useMutation({
    // One after the other, so the last choice wins.
    scope: { id: WISHES[0]! },
    mutationFn: async (all: Wishes) => {
      const table = db().from('notification_preferences')
      if (stored.current) await loadChange(table.update(all).eq('user_id', me.id).select('user_id'))
      else await load(table.insert(all))
      stored.current = all
      queries.setQueryData(WISHES, all)
    },
    onError: () => setWishes(stored.current ?? usual),
  })
  const change = (part: Partial<Wishes>) => {
    const all = { ...wishes, ...part }
    setWishes(all)
    save.mutate(all)
  }
  const { news, muted, work } = wishes
  return (
    <>
      {told && told.length < 3 && (
        <Notice tone="warning">
          Some notifications are switched off for everybody at the moment:{' '}
          {[
            !told.includes('news') && 'university news',
            !told.includes('papers') && 'question papers',
            !told.includes('syllabus') && 'changes of a syllabus',
          ]
            .filter(Boolean)
            .join(', ')}
          . Your choices here are kept.
        </Notice>
      )}
      <Section title="University news">
        <Card className="grid gap-6">
          <Segmented
            legend="How often"
            className="max-w-md"
            value={news}
            onChange={(value) => change({ news: value })}
            options={[
              ['each', 'Each notice'],
              ['daily', 'Once a day'],
              ['off', 'Never'],
            ]}
          />
          {news !== 'off' && (
            <ChoiceGroup
              legend="About"
              hint="Without a tick you are not told about it. The notices stay in University news."
            >
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {categoryOptions.map(([key, name]) => (
                  <Choice
                    key={key}
                    checked={!muted.includes(key)}
                    onChange={(event) =>
                      change({
                        muted: event.target.checked
                          ? muted.filter((other) => other !== key)
                          : [...muted, key],
                      })
                    }
                  >
                    {name}
                  </Choice>
                ))}
              </div>
            </ChoiceGroup>
          )}
          <ActionError error={save.error} />
        </Card>
      </Section>
      <Follows />
      <Section title="Your own work">
        <Card>
          <Switch
            label="Question papers"
            note="When a paper you added has been read, needs your help, or was reviewed."
            checked={work}
            onChange={(value) => change({ work: value })}
          />
        </Card>
      </Section>
      {(!told || told.includes('syllabus')) && (
        <Notice>
          An official rule that moves your batch to another syllabus is always told to you, because
          it changes what you have to learn.
        </Notice>
      )}
    </>
  )
}

/** Universities besides the own one. */
function Follows() {
  const universities = useUniversities()
  const enrolment = useEnrolment()
  const follows = useFollows()
  const [chosen, setChosen] = useState('')
  const add = useAction(
    (university_id: string) => load(db().from('university_follows').insert({ university_id })),
    () => setChosen(''),
  )
  const remove = useAction((id: string) =>
    load(db().from('university_follows').delete().eq('university_id', id)),
  )
  const own = enrolment.data?.university_id
  return (
    <Section title="Other universities">
      <Loaded query={follows}>
        {(ids) => (
          <Card className="grid gap-5">
            <p className="text-muted">
              You always get the news of your own university. Follow another one to also get those
              notices that concern everybody there.
            </p>
            <form
              className="flex flex-wrap items-end gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                if (chosen) add.mutate(chosen)
              }}
            >
              <Finder
                label="University"
                className="min-w-64 flex-1"
                value={chosen}
                onChange={setChosen}
                options={(universities.data ?? [])
                  .filter((u) => u.id !== own && !ids.includes(u.id))
                  .map((u) => ({ id: u.id, name: u.name, note: u.short_name }))}
              />
              <Button type="submit" variant="secondary" busy={add.isPending} disabled={!chosen}>
                Follow
              </Button>
            </form>
            {ids.length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {ids.map((id) => {
                  const name = universities.data?.find((u) => u.id === id)?.name ?? 'A university'
                  return (
                    <li key={id} className="flex items-center gap-4 py-2">
                      <span className="min-w-0 flex-1">{name}</span>
                      <Button
                        variant="quiet"
                        size="small"
                        aria-label={`Stop following ${name}`}
                        onClick={() => remove.mutate(id)}
                      >
                        Stop following
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
            <ActionError error={add.error ?? remove.error} />
          </Card>
        )}
      </Loaded>
    </Section>
  )
}
