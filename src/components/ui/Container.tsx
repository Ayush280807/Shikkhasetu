import type { ReactNode } from 'react'

/** Keeps content at a readable width with the same side margins everywhere. */
export function Container({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`mx-auto w-full max-w-[100rem] px-[max(1rem,5vw)] ${className}`}>
      {children}
    </div>
  )
}
