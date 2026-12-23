import {
  Bot,
  CornerDownLeft,
  ListChecks,
  type LucideIcon,
  Search,
  Settings,
  User,
} from 'lucide-react'
import { type RefObject, useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { isInTeam, useClosed, useMe } from '@/features/auth/auth'
import { areaNames, areaOf, areasFor, groupsFor } from './areas'

type Command = { key: string; label: string; note: string; icon: LucideIcon; run: () => void }

/** A search box that jumps to any page, asks the tutor or finds a paper. Opens with Ctrl+K. */
export function CommandMenu({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const me = useMe()
  const closed = useClosed()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const listId = useId()
  const list = useRef<HTMLUListElement>(null)
  const [typed, setTyped] = useState('')
  const [chosen, setChosen] = useState(0)
  const query = typed.trim()

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
      event.preventDefault()
      if (dialog.current?.open) dialog.current.close()
      else dialog.current?.showModal()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dialog])

  // The area that is open now comes first.
  const here = areaOf(pathname)
  const mine = areasFor(me.roles, closed).sort((a, b) => Number(b === here) - Number(a === here))
  const pages: Command[] = [
    ...mine.flatMap((area) =>
      groupsFor(area, me.roles, closed).flatMap(({ items }) =>
        items.map(({ to, label, icon }) => ({
          key: to,
          label,
          note: areaNames[area],
          icon,
          run: () => navigate(to),
        })),
      ),
    ),
    {
      key: '/app/profile',
      label: 'Profile',
      note: 'Account',
      icon: User,
      run: () => navigate('/app/profile'),
    },
    {
      key: '/app/settings',
      label: 'Settings and privacy',
      note: 'Account',
      icon: Settings,
      run: () => navigate('/app/settings'),
    },
  ]
  const find = new URLSearchParams({ find: query })
  const commands = query
    ? [
        ...pages.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase())),
        {
          key: 'ask',
          label: `Ask the tutor: ${query}`,
          note: 'AI tutor',
          icon: Bot,
          run: () => navigate('/app/tutor', { state: { send: query } }),
        },
        {
          key: 'papers',
          label: `Find papers: ${query}`,
          note: 'Important questions',
          icon: ListChecks,
          run: () => navigate(`/app/important-questions?${find}`),
        },
        ...(me.roles.includes('admin') && isInTeam(me)
          ? [
              {
                key: 'users',
                label: `Find people: ${query}`,
                note: 'Admin',
                icon: User,
                run: () => navigate(`/admin/users?${find}`),
              },
            ]
          : []),
      ]
    : pages

  function choose(index: number) {
    const next = (index + commands.length) % commands.length
    setChosen(next)
    list.current?.children[next]?.scrollIntoView({ block: 'nearest' })
  }
  function run(command: Command | undefined) {
    dialog.current?.close()
    command?.run()
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Search or jump to"
      onClose={() => {
        setTyped('')
        setChosen(0)
      }}
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
      className="mx-auto mt-[12vh] mb-auto w-[min(38rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface p-0 shadow-float"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search aria-hidden="true" className="size-5 shrink-0 text-muted" />
        <input
          type="text"
          role="combobox"
          aria-label="Search or jump to"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={`${listId}-${chosen}`}
          autoComplete="off"
          maxLength={100}
          value={typed}
          placeholder="A page, a paper or a question"
          onChange={(event) => {
            setTyped(event.target.value)
            setChosen(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') choose(chosen + 1)
            else if (event.key === 'ArrowUp') choose(chosen - 1)
            else if (event.key === 'Enter' && !event.nativeEvent.isComposing) run(commands[chosen])
            else return
            event.preventDefault()
          }}
          className="h-15 w-full min-w-0 bg-transparent text-lg text-heading outline-none placeholder:text-muted"
        />
      </div>
      <ul
        ref={list}
        id={listId}
        role="listbox"
        aria-label="Results"
        className="max-h-[min(26rem,55vh)] overflow-y-auto p-2"
      >
        {commands.map((command, i) => (
          <li
            key={command.key}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === chosen}
            onPointerMove={() => setChosen(i)}
            onClick={() => run(command)}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 aria-selected:bg-raised aria-selected:text-heading"
          >
            <command.icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
            <span className="min-w-0 flex-1 truncate font-medium">{command.label}</span>
            <span className="shrink-0 text-sm text-muted">{command.note}</span>
            {i === chosen && (
              <CornerDownLeft aria-hidden="true" className="size-4 shrink-0 text-muted" />
            )}
          </li>
        ))}
      </ul>
    </dialog>
  )
}
