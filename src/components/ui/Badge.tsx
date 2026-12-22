import type { ReactNode } from 'react'

const tones = {
  navy: 'bg-navy text-white',
  teal: 'bg-teal-soft text-teal-deep',
  sun: 'bg-sun-soft text-ink',
  outline: 'border border-slate/50 text-slate',
}

export type BadgeTone = keyof typeof tones

export function Badge({ children, tone }: { children: ReactNode; tone: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-sm font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  )
}
