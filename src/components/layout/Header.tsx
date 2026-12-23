import { Menu, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'
import { useAuth } from '@/features/auth/auth'
import { Logo } from './Logo'
import { navigation } from './navigation'

export function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)
  const signedIn = useAuth().status === 'signedIn'
  const account = signedIn
    ? [{ label: 'Open dashboard', to: '/app' }]
    : [
        { label: 'Log in', to: '/login' },
        { label: 'Create account', to: '/register' },
      ]

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-white print:hidden"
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
          <ul className="flex items-center gap-7">
            {navigation.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="rounded-sm py-2 font-medium text-ink underline-offset-8 hover:text-teal-deep hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {!signedIn && (
              <li>
                <Link
                  to="/login"
                  className="rounded-sm py-2 font-medium text-ink underline-offset-8 hover:text-teal-deep hover:underline"
                >
                  Log in
                </Link>
              </li>
            )}
            <li>
              <ButtonLink to={account.at(-1)!.to}>{account.at(-1)!.label}</ButtonLink>
            </li>
          </ul>
        </nav>

        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen(!open)}
          className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-md text-navy lg:hidden"
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </Container>

      <nav
        id="mobile-menu"
        aria-label="Mobile"
        hidden={!open}
        className="border-t border-line bg-white lg:hidden"
      >
        <Container>
          <ul className="py-2">
            {[...navigation, ...account].map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={close}
                  className="flex min-h-12 items-center text-lg font-medium text-navy"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </nav>
    </header>
  )
}
