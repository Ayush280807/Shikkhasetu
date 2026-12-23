import { Link } from 'react-router'
import { Container } from '@/components/ui/Container'
import { Logo } from './Logo'
import { footerLinks } from './navigation'

export function Footer() {
  return (
    <footer className="bg-navy text-white print:hidden">
      <Container className="flex flex-col gap-8 py-12 md:flex-row md:items-start md:justify-between">
        <div className="max-w-md">
          <Logo onDark />
          <p className="mt-4 text-white/85">
            An independent student project. It is not affiliated with or endorsed by MAKAUT or any
            other university.
          </p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-10 gap-y-1">
            {footerLinks.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 items-center whitespace-nowrap underline-offset-4 hover:underline focus-visible:outline-sun"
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
