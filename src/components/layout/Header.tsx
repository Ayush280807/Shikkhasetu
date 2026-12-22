import { Menu, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Container } from '@/components/ui/Container'
import { Logo } from './Logo'
import { navigation } from './navigation'

export function Header() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-white"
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

        <nav aria-label="Main" className="hidden md:block">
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
          </ul>
        </nav>

        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen(!open)}
          className="-mr-2 grid size-11 cursor-pointer place-items-center rounded-md text-navy md:hidden"
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </Container>

      <nav
        id="mobile-menu"
        aria-label="Mobile"
        hidden={!open}
        className="border-t border-line bg-white md:hidden"
      >
        <Container>
          <ul className="py-2">
            {navigation.map((item) => (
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
