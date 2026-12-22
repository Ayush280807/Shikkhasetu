import type { ReactNode } from 'react'
import { Link } from 'react-router'

const styles = {
  primary: 'bg-navy text-white hover:bg-navy-deep',
  secondary: 'border border-navy/30 bg-white text-navy hover:border-navy',
}

/** A link that looks like a button. Use it for navigation, and a real <button> for actions. */
export function ButtonLink({
  to,
  children,
  variant = 'primary',
  className = '',
}: {
  to: string
  children: ReactNode
  variant?: keyof typeof styles
  className?: string
}) {
  return (
    <Link
      to={to}
      className={`inline-flex min-h-12 items-center justify-center rounded-lg px-5 font-semibold transition-colors ${styles[variant]} ${className}`}
    >
      {children}
    </Link>
  )
}
