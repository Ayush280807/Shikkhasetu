import { Link } from 'react-router'
import { Road } from '@/components/scenery/Road'
import { Container } from '@/components/ui/Container'
import { Logo } from './Logo'
import { footerLinks } from './navigation'

export function Footer() {
  return (
    <footer className="night bg-[#071c30] print:hidden">
      <Road />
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
