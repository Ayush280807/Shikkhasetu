import type { ReactNode } from 'react'
import { Link, type To } from 'react-router'
import { type ButtonSize, buttonStyle } from './buttonStyle'

/** A link that looks like a button. Use it for navigation, and a real <button> for actions. */
export function ButtonLink({
  to,
  state,
  children,
  variant,
  size,
  className = '',
}: {
  to: To
  state?: unknown
  children: ReactNode
  variant?: 'primary' | 'secondary'
  size?: ButtonSize
  className?: string
}) {
  return (
    <Link to={to} state={state} className={`${buttonStyle(variant, size)} ${className}`}>
      {children}
    </Link>
  )
}
