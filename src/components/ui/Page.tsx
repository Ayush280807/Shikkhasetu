import type { ReactNode } from 'react'
import { usePageTitle } from '@/lib/usePageTitle'

/** The heading and spacing shared by every page inside the app. */
export function Page({
  title,
  intro,
  actions,
  children,
}: {
  title: string
  intro?: ReactNode
  actions?: ReactNode
  children: ReactNode
}) {
  usePageTitle(title)
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-7 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl min-w-0">
          <h1 className="text-3xl font-bold break-words">{title}</h1>
          {intro && <div className="mt-2 text-slate">{intro}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
      </div>
      <div className="mt-7 grid grid-cols-1 gap-8">{children}</div>
    </div>
  )
}

export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="min-w-0">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 rounded-xl border border-line bg-white p-5 ${className}`}>
      {children}
    </div>
  )
}

/** A plain list of rows, used wherever items are listed. */
export function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      {children}
    </ul>
  )
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-slate">{label}</dt>
      <dd className="font-display text-3xl font-bold text-navy">{value}</dd>
      {note && <dd className="text-sm text-slate">{note}</dd>}
    </div>
  )
}
export const Stats = ({ children }: { children: ReactNode }) => (
  <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-xl border border-line bg-white p-5 sm:grid-cols-4">
    {children}
  </dl>
)

/** A percentage with a bar. The number is always written out, so colour is never the only clue. */
export function Meter({
  label,
  value,
  note,
}: {
  label: string
  value: number | null
  note?: string
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-navy">{label}</span>
        <span className="shrink-0 text-slate">
          {value === null ? 'No results yet' : `${value}%`}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-teal" style={{ width: `${value ?? 0}%` }} />
      </div>
      {note && <p className="mt-1 text-sm text-slate">{note}</p>}
    </div>
  )
}

export function Pager({
  page,
  size,
  total,
  onChange,
}: {
  page: number
  size: number
  total: number
  onChange: (page: number) => void
}) {
  const last = Math.max(Math.ceil(total / size) - 1, 0)
  if (last === 0) return null
  const button =
    'min-h-11 cursor-pointer rounded-lg border border-navy/30 bg-white px-4 font-semibold text-navy disabled:cursor-not-allowed disabled:opacity-50'
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      <button
        type="button"
        className={button}
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>
      <span className="text-slate">
        Page {page + 1} of {last + 1}
      </span>
      <button
        type="button"
        className={button}
        disabled={page >= last}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </nav>
  )
}
