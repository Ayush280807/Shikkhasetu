import { LogOut, Menu, Search, Settings, User, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Notice } from '@/components/ui/feedback'
import { Page } from '@/components/ui/Page'
import { isInTeam, useClosed, useMe } from '@/features/auth/auth'
import { signOut } from '@/features/auth/session'
import { useIdleLogout } from '@/features/auth/useIdleLogout'
import { type Part, partOf, parts, usePlatform } from '@/lib/platform'
import { Story } from '@/components/Story'
import { placeOf } from '@/lib/place'
import { type Area, areaNames, areaOf, areasFor, groupsFor } from './areas'
import { BellLink } from './BellLink'
import { CommandMenu } from './CommandMenu'
import { Logo } from './Logo'
import { DisplayMenu } from './DisplayMenu'

const row =
  'group flex min-h-11 w-full items-center gap-3 rounded-lg px-3 font-medium lg:min-h-9.5 text-ink transition-colors hover:bg-raised hover:text-heading aria-[current=page]:bg-sun aria-[current=page]:font-bold aria-[current=page]:text-on-sun'
const symbol =
  'size-5 shrink-0 text-muted transition-colors group-hover:text-accent group-aria-[current=page]:text-on-sun'
const accountRow = `${row} lg:justify-center lg:px-1 lg:text-sm`
const accountSymbol = `${symbol} lg:hidden`
/** Pages where people concentrate. On a phone the bar at the bottom makes room for them. */
const quiet = /^\/app\/(tutor|attempt)/

/** The frame around every signed-in page. */
export function AppLayout() {
  const me = useMe()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLDialogElement>(null)
  const menu = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const area = areaOf(pathname)
  const closed = useClosed()
  const available = areasFor(me.roles, closed)
  const platform = usePlatform()
  const part = partOf(pathname)
  const hasBar = !quiet.test(pathname)
  useIdleLogout(isInTeam(me))

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  // The menu can be longer than the screen. Then the current page has to be in sight.
  useEffect(() => {
    menu.current?.querySelector('[aria-current=page]')?.scrollIntoView({ block: 'nearest' })
  }, [pathname])

  const close = () => setOpen(false)
  return (
    <div className="min-h-dvh lg:grid print:block lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-action px-4 py-2 font-semibold text-on-action focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header
        className="sticky top-0 z-30 border-b-2 border-line bg-canvas print:hidden lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:bg-surface"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return
          close()
          toggle.current?.focus()
        }}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-4 lg:px-6">
          <Link to="/app" onClick={close} aria-label="ShikkhaSetu dashboard" className="rounded-md">
            <Logo />
          </Link>
          <div className="-mr-2 flex">
            <BellLink onOpen={close} />
            <button
              type="button"
              aria-label="Search"
              onClick={() => search.current?.showModal()}
              className="grid size-11 cursor-pointer place-items-center rounded-lg text-heading lg:hidden"
            >
              <Search aria-hidden="true" className="size-5.5" />
            </button>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-controls="app-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
              className="grid size-11 cursor-pointer place-items-center rounded-lg text-heading lg:hidden"
            >
              {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div
          id="app-menu"
          className={`${open ? 'block' : 'hidden'} h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain px-3 ${hasBar ? 'scroll-pb-24 pb-[calc(6rem+env(safe-area-inset-bottom))]' : 'pb-8'} lg:flex lg:h-auto lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-visible lg:pb-0`}
        >
          <button
            type="button"
            onClick={() => search.current?.showModal()}
            className="mb-3 hidden min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border border-edge bg-well px-3 text-left text-muted transition-colors hover:border-accent hover:text-heading lg:flex"
          >
            <Search aria-hidden="true" className="size-5 shrink-0" />
            <span className="flex-1">Search or jump to</span>
            <kbd aria-hidden="true" className="font-sans text-sm">
              {/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>
          {available.length > 1 && (
            <nav
              aria-label="Areas"
              className="mb-4 flex gap-1 rounded-lg border border-line bg-canvas p-1"
            >
              {available.map((name) => (
                <Link
                  key={name}
                  to={`/${name}`}
                  onClick={close}
                  aria-current={name === area ? 'true' : undefined}
                  className="flex min-h-10 flex-1 items-center justify-center rounded-md font-semibold text-muted transition-colors hover:text-heading aria-current:bg-surface aria-current:text-heading "
                >
                  {areaNames[name]}
                </Link>
              ))}
            </nav>
          )}
          {/* On a computer only this part scrolls, so that search and account stay in sight. */}
          <nav
            ref={menu}
            aria-label={areaNames[area]}
            className="grid content-start gap-4 lg:-mx-3 lg:-mt-1.5 lg:min-h-24 lg:flex-1 lg:gap-3 lg:scroll-py-3 lg:overflow-y-auto lg:overscroll-contain lg:px-3 lg:pt-1.5 lg:pb-3 lg:[scrollbar-width:thin]"
          >
            {groupsFor(area, me.roles, closed).map(({ group, items }) => (
              <div key={group}>
                {group && <p className="px-3 pb-1 text-sm font-semibold text-muted">{group}</p>}
                <ul className="grid gap-0.5">
                  {items.map(({ to, label, icon: Icon, end }) => (
                    <li key={to}>
                      <NavLink to={to} end={end} onClick={close} className={row}>
                        <Icon aria-hidden="true" className={symbol} />
                        {label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <nav
            aria-label="Account"
            className="mt-5 border-t border-line pt-4 lg:-mx-3 lg:mt-0 lg:px-3 lg:py-3"
          >
            <div className="flex items-center gap-3 pb-2 pl-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-sun font-display font-bold text-on-sun"
              >
                {(me.name || me.email).charAt(0).toUpperCase()}
              </span>
              <p className="min-w-0 flex-1 leading-snug">
                <span className="block truncate font-semibold text-heading">
                  {me.name || 'Your account'}
                </span>
                <span className="block truncate text-sm text-muted">{me.email}</span>
              </p>
              <DisplayMenu />
            </div>
            <ul className="grid gap-0.5 lg:grid-cols-3">
              <li>
                <NavLink to="/app/profile" onClick={close} className={accountRow}>
                  <User aria-hidden="true" className={accountSymbol} />
                  Profile
                </NavLink>
              </li>
              <li>
                <NavLink to="/app/settings" onClick={close} className={accountRow}>
                  <Settings aria-hidden="true" className={accountSymbol} />
                  <span>
                    Settings<span className="lg:sr-only"> and privacy</span>
                  </span>
                </NavLink>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className={`${accountRow} cursor-pointer`}
                >
                  <LogOut aria-hidden="true" className={accountSymbol} />
                  Log out
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main
        id="main"
        ref={main}
        tabIndex={-1}
        className={`min-w-0 ${hasBar ? 'pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0 print:pb-0' : ''}`}
      >
        {platform.data?.notice && (
          <Notice tone={platform.data.notice_tone} className="rounded-none print:hidden">
            {platform.data.notice}
          </Notice>
        )}
        {/* Only the team gets as far as this. Everyone else sees that the website is closed. */}
        {platform.data?.maintenance ? (
          <Notice tone="warning" className="rounded-none print:hidden">
            Maintenance is on, so only the team can use the website.{' '}
            {me.roles.includes('owner') && (
              <Link to="/admin/settings" className="text-link">
                Change it
              </Link>
            )}
          </Notice>
        ) : (
          part &&
          platform.data?.closed.includes(part) &&
          !closed.length && (
            <Notice tone="warning" className="rounded-none print:hidden">
              This part is closed for everyone except the team.
            </Notice>
          )
        )}
        {part && closed.includes(part) ? (
          <Closed part={part} />
        ) : (
          <Story page={pathname}>
            <Outlet />
          </Story>
        )}
      </main>
      {hasBar && <BottomBar area={area} onOpen={close} />}
      <CommandMenu dialog={search} />
      <ScrollRestoration getKey={placeOf} />
    </div>
  )
}

const Closed = ({ part }: { part: Part }) => (
  <Page title={parts[part]}>
    <Notice tone="warning">
      <p>This part of ShikkhaSetu is closed for now. Everything you saved in it is still there.</p>
      <Link to="/app" className="mt-2 inline-block text-link">
        Back to the dashboard
      </Link>
    </Notice>
  </Page>
)

/** The most used pages, within reach of a thumb. */
function BottomBar({ area, onOpen }: { area: Area; onOpen: () => void }) {
  const { roles } = useMe()
  const items = groupsFor(area, roles, useClosed())
    .flatMap((group) => group.items)
    .filter((item) => item.short)
  return (
    <nav
      aria-label="Quick access"
      className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-lg justify-between px-1.5">
        {items.map(({ to, short, icon: Icon, end }) => (
          <li key={to} className="min-w-0 flex-1">
            <NavLink
              to={to}
              end={end}
              onClick={onOpen}
              className="group relative flex h-17 flex-col items-center justify-center gap-1 rounded-lg text-[0.8125rem] font-semibold text-muted aria-[current=page]:text-heading"
            >
              <span className="absolute inset-x-1/3 top-0 h-0.5 rounded-full bg-sun opacity-0 transition-opacity group-aria-[current=page]:opacity-100" />
              <Icon
                aria-hidden="true"
                className="size-6 transition-colors group-aria-[current=page]:text-sun-ink"
              />
              {short}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
