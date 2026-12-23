import {
  Activity,
  BookOpen,
  Bot,
  Camera,
  ChartNoAxesColumn,
  ClipboardList,
  Coins,
  FileText,
  Flag,
  GraduationCap,
  History,
  House,
  Library,
  ListChecks,
  LogOut,
  type LucideIcon,
  Menu,
  PencilLine,
  Settings,
  SlidersHorizontal,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Notice } from '@/components/ui/feedback'
import { useMe } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { db } from '@/lib/supabase'
import { Logo } from './Logo'

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean }
const areas: Record<'app' | 'teach' | 'admin', Item[]> = {
  app: [
    { to: '/app', label: 'Dashboard', icon: House, end: true },
    { to: '/app/tutor', label: 'AI tutor', icon: Bot },
    { to: '/app/snap', label: 'Snap & Learn', icon: Camera },
    { to: '/app/important-questions', label: 'Important questions', icon: ListChecks },
    { to: '/app/practice', label: 'Practice', icon: PencilLine },
    { to: '/app/quizzes', label: 'Quizzes and results', icon: ClipboardList },
    { to: '/app/classes', label: 'My classes', icon: Users },
    { to: '/app/subjects', label: 'Subjects', icon: BookOpen },
    { to: '/app/progress', label: 'Progress', icon: ChartNoAxesColumn },
    { to: '/app/history', label: 'History', icon: History },
  ],
  teach: [
    { to: '/teach', label: 'Overview', icon: House, end: true },
    { to: '/teach/classes', label: 'Classes', icon: Users },
    { to: '/teach/questions', label: 'Questions', icon: PencilLine },
    { to: '/teach/quizzes', label: 'Quizzes and worksheets', icon: ClipboardList },
    { to: '/teach/profile', label: 'Teacher profile', icon: GraduationCap },
  ],
  admin: [
    { to: '/admin', label: 'Overview', icon: House, end: true },
    { to: '/admin/users', label: 'Users and roles', icon: Users },
    { to: '/admin/teachers', label: 'Teacher applications', icon: UserCheck },
    { to: '/admin/academic', label: 'Academic structure', icon: BookOpen },
    { to: '/admin/documents', label: 'Documents', icon: FileText },
    { to: '/admin/questions', label: 'Question bank', icon: Library },
    { to: '/admin/important-questions', label: 'Important questions', icon: ListChecks },
    { to: '/admin/ai', label: 'AI settings and budget', icon: SlidersHorizontal },
    { to: '/admin/usage', label: 'AI usage', icon: Coins },
    { to: '/admin/reports', label: 'Content reports', icon: Flag },
    { to: '/admin/logs', label: 'Activity log', icon: Activity },
    { to: '/admin/settings', label: 'Platform settings', icon: Settings },
  ],
}
const areaNames = { app: 'Learn', teach: 'Teach', admin: 'Admin' } as const

const linkStyle = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium ${isActive ? 'bg-teal-soft text-navy' : 'text-ink hover:bg-mist'}`

/** The frame around every signed-in page. */
export function AppLayout() {
  const me = useMe()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)
  const area = pathname.startsWith('/teach')
    ? 'teach'
    : pathname.startsWith('/admin')
      ? 'admin'
      : 'app'
  const available = (['app', 'teach', 'admin'] as const).filter(
    (name) => name === 'app' || me.roles.includes(name === 'teach' ? 'teacher' : 'admin'),
  )
  const notice = useQuery({
    queryKey: ['notice'],
    queryFn: () =>
      load<{ notice: string }>(db().from('platform_settings').select('notice').single()),
  })

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  const close = () => setOpen(false)
  return (
    <div className="min-h-dvh lg:grid print:block lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-white px-4 py-2 font-semibold text-navy focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header
        className="sticky top-0 z-30 border-b border-line bg-white print:hidden lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0"
        onKeyDown={(event) => event.key === 'Escape' && close()}
      >
        <div className="flex h-16 items-center justify-between px-4 lg:px-6">
          <Link to="/app" onClick={close} aria-label="ShikkhaSetu dashboard" className="rounded-md">
            <Logo />
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="app-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
            className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-md text-navy lg:hidden"
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <div
          id="app-menu"
          className={`${open ? 'block' : 'hidden'} max-h-[calc(100dvh-4rem)] overflow-y-auto px-3 pb-5 lg:block lg:max-h-none`}
        >
          {available.length > 1 && (
            <nav aria-label="Areas" className="mb-3 flex gap-1 rounded-lg bg-mist p-1">
              {available.map((name) => (
                <Link
                  key={name}
                  to={`/${name}`}
                  onClick={close}
                  aria-current={name === area ? 'true' : undefined}
                  className={`flex min-h-11 flex-1 items-center justify-center rounded-md font-semibold ${name === area ? 'bg-white text-navy shadow-sm' : 'text-slate hover:text-navy'}`}
                >
                  {areaNames[name]}
                </Link>
              ))}
            </nav>
          )}
          <nav aria-label={areaNames[area]}>
            <ul className="grid gap-0.5">
              {areas[area].map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} onClick={close} className={linkStyle}>
                    <Icon aria-hidden="true" className="size-5 shrink-0 text-teal-deep" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Account" className="mt-4 border-t border-line pt-4">
            <p className="truncate px-3 pb-2 text-sm text-slate">{me.name || me.email}</p>
            <ul className="grid gap-0.5">
              <li>
                <NavLink to="/app/profile" onClick={close} className={linkStyle}>
                  <User aria-hidden="true" className="size-5 shrink-0 text-teal-deep" />
                  Profile
                </NavLink>
              </li>
              <li>
                <NavLink to="/app/settings" onClick={close} className={linkStyle}>
                  <Settings aria-hidden="true" className="size-5 shrink-0 text-teal-deep" />
                  Settings and privacy
                </NavLink>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => void db().auth.signOut({ scope: 'local' })}
                  className={`${linkStyle({ isActive: false })} w-full cursor-pointer`}
                >
                  <LogOut aria-hidden="true" className="size-5 shrink-0 text-teal-deep" />
                  Log out
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" ref={main} tabIndex={-1} className="min-w-0">
        {notice.data?.notice && (
          <Notice tone="warning" className="rounded-none">
            {notice.data.notice}
          </Notice>
        )}
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  )
}
