import type { ReactNode } from 'react'

const tones = {
  navy: 'bg-heading text-canvas',
  teal: 'bg-accent-soft text-accent',
  sun: 'bg-sun-soft text-sun-ink',
  danger: 'bg-danger-soft text-danger',
  outline: 'border border-edge text-muted',
}

export type BadgeTone = keyof typeof tones

export function Badge({ children, tone }: { children: ReactNode; tone: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm leading-snug font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
