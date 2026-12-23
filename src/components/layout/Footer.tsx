import { Link } from 'react-router'
import { Container } from '@/components/ui/Container'
import { Logo } from './Logo'
import { footerLinks } from './navigation'

export function Footer() {
  return (
    <footer className="bg-surface print:hidden">
      <Viaduct />
      <Container className="flex flex-col gap-10 pt-10 pb-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <Logo />
          <p className="mt-4 text-muted">
            An independent student project. It is not affiliated with or endorsed by MAKAUT or any
            other university.
          </p>
        </div>
        <nav aria-label="Footer" className="shrink-0">
          <ul className="grid grid-cols-[auto_auto] justify-start gap-x-10 gap-y-1">
            {footerLinks.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 items-center whitespace-nowrap text-ink underline-offset-4 transition-colors hover:text-heading hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  )
}

/** The bridge from the logo, repeated along the edge of the page. Decoration only. */
function Viaduct() {
  return (
    <svg aria-hidden="true" className="block h-9 w-full bg-canvas text-line" fill="none">
      <pattern id="arch" width="72" height="36" patternUnits="userSpaceOnUse">
        <rect width="72" height="36" className="fill-surface" />
        <path d="M6 36a30 28 0 0 1 60 0" className="fill-canvas" stroke="currentColor" />
        <path d="M0 .5h72" stroke="currentColor" />
      </pattern>
      <rect width="100%" height="36" fill="url(#arch)" />
    </svg>
  )
}
