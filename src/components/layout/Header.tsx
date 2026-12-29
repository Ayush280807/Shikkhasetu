import { Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Taxi } from '@/components/scenery/Taxi'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/features/auth/auth'
import { glide } from '@/lib/glide'
import { Logo } from './Logo'
import { navigation } from './navigation'
import { DisplayMenu } from './DisplayMenu'

/** The section of the landing page that is in the middle of the screen. */
function useSectionInView(pathname: string) {
  const [section, setSection] = useState('')
  useEffect(() => {
    if (pathname !== '/' || !('IntersectionObserver' in window)) return
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries)
          setSection((now) => (isIntersecting ? target.id : now === target.id ? '' : now))
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    // The drive over the bridge moves the place of its section (see lib/crossing.ts).
    const watch = () => {
      watcher.disconnect()
      setSection('')
      for (const { to } of navigation) {
        const element = document.getElementById(to.split('#')[1] ?? '')
        if (element) watcher.observe(element)
      }
    }
    watch()
    window.addEventListener('sections', watch)
    return () => {
      window.removeEventListener('sections', watch)
      watcher.disconnect()
      setSection('')
    }
  }, [pathname])
  return section
}

export function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()
  const section = useSectionInView(pathname)
  const close = () => setOpen(false)
  const signedIn = useAuth().status === 'signedIn'
  const account = signedIn
    ? [{ label: 'Open dashboard', to: '/app' }]
    : [
        { label: 'Log in', to: '/login' },
        { label: 'Create account', to: '/register' },
      ]
  const isCurrent = (to: string) => {
    const [path, hash] = to.split('#')
    return hash ? pathname === '/' && section === hash : pathname.startsWith(path!)
  }
  const follow = (to: string) => {
    close()
    if (to.includes('#') && pathname === '/') glide()
  }

  // The page behind the open menu must not scroll, and a wide screen has no such menu.
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const wide = window.matchMedia?.('(min-width: 64rem)')
    wide?.addEventListener('change', close)
    return () => {
      document.body.style.overflow = ''
      wide?.removeEventListener('change', close)
    }
  }, [open])

  return (
    <header
      className="sticky top-0 z-40 bg-canvas print:hidden"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        close()
        toggle.current?.focus()
      }}
    >
      <Container className="flex h-16 items-center justify-between">
        <Link to="/" onClick={close} aria-label="ShikkhaSetu home" className="rounded-md">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {[...navigation, ...account.slice(0, -1)].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => follow(item.to)}
                  aria-current={isCurrent(item.to) ? 'true' : undefined}
                  className="relative inline-flex min-h-11 items-center rounded-md px-2 font-medium whitespace-nowrap text-muted transition-colors after:absolute after:inset-x-2 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-sun after:transition-transform after:duration-300 hover:text-heading hover:after:scale-x-100 aria-current:text-heading aria-current:after:scale-x-100 xl:px-3.5 xl:after:inset-x-3.5"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <DisplayMenu className="mr-2" />
            </li>
            <li>
              <ButtonLink to={account.at(-1)!.to} size="small" className="whitespace-nowrap">
                {account.at(-1)!.label}
              </ButtonLink>
            </li>
          </ul>
        </nav>

        <div className="-mr-2 flex items-center lg:hidden">
          <DisplayMenu />
          <button
            ref={toggle}
            type="button"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen(!open)}
            className="grid size-11 cursor-pointer place-items-center rounded-lg text-heading"
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </Container>

      <nav
        id="mobile-menu"
        aria-label="Mobile"
        data-lenis-prevent
        hidden={!open}
        className="absolute inset-x-0 top-full h-[calc(100dvh-4rem)] overflow-y-auto bg-canvas lg:hidden"
      >
        <Container className="flex min-h-full flex-col justify-between gap-8 pt-4 pb-10">
          <ul className="animate-settle divide-y divide-line">
            {navigation.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={() => follow(item.to)}
                  aria-current={isCurrent(item.to) ? 'true' : undefined}
                  className="flex min-h-16 items-center font-display text-2xl font-bold text-heading aria-current:text-sun-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="grid gap-3">
            {account.toReversed().map((item, i) => (
              <li key={item.to} onClick={close}>
                <ButtonLink to={item.to} variant={i ? 'secondary' : 'primary'} className="w-full">
                  {item.label}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </Container>
      </nav>
      <Way />
    </header>
  )
}

/** How far one has read: a taxi drives along the edge of the header while the page is scrolled. */
const Way = () => (
  <div aria-hidden="true" className="way">
    <i className="way-line" />
    <Taxi className="way-taxi" />
  </div>
)
