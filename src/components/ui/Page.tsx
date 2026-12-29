import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Banner, type Place } from '@/components/Banner'
import { Head, type HeadProps } from '@/components/Head'
import { itemAt } from '@/components/layout/areas'
import { useEntrance } from '@/lib/entrance'
import { Button } from './Button'
import { Container } from './Container'
import { Tile } from './Tile'

/** The heading and spacing shared by every page inside the app. */
export function Page({
  title,
  intro,
  actions,
  back,
  wide = false,
  head,
  place,
  small,
  children,
}: {
  title: string
  intro?: ReactNode
  actions?: ReactNode
  /** The page above this one, for pages that are not in the menu. */
  back?: { to: string; label: string }
  /** For pages with figures or tables that need more room. */
  wide?: boolean
  /** For pages that anyone can find with a search engine. */
  head?: Partial<HeadProps>
  /** The picture at the top, for pages that everyone can open without logging in. */
  place?: Place
  small?: boolean
  children: ReactNode
}) {
  const entrance = useEntrance()
  const { pathname } = useLocation()
  const item = itemAt(pathname)
  // The same page inside the study area keeps the plain heading of that area.
  if (place && !pathname.startsWith('/app'))
    return (
      <>
        <Head title={title} {...head} />
        <Banner place={place} small={small} title={title} back={back} actions={actions}>
          {intro}
        </Banner>
        <Container className="grid grid-cols-1 gap-12 py-12 sm:gap-16 sm:py-16">
          {children}
        </Container>
      </>
    )
  return (
    <div
      className={`mx-auto w-full ${entrance} px-(--page-gap,1rem) pt-6 pb-12 sm:px-(--page-gap,2rem) sm:pt-10 ${wide ? 'max-w-7xl' : 'max-w-(--page-width,64rem)'}`}
    >
      <Head title={title} {...head} />
      {back && (
        <Link
          to={back.to}
          className="mb-3 -ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-md pr-2 font-semibold text-muted transition-colors hover:text-heading print:hidden"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex max-w-3xl min-w-0 gap-4">
          {item && !item.end && (
            <span className="hidden sm:block">
              <Tile icon={item.icon} tone={item.tone} size="large" />
            </span>
          )}
          <div className="min-w-0 sm:pt-1.5">
            <h1 className="text-3xl break-words sm:text-[2.5rem]">{title}</h1>
            {intro && <div className="mt-2 text-muted">{intro}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap gap-3 print:hidden">{actions}</div>}
      </div>
      <div className="mt-8 grid grid-cols-1 gap-9">{children}</div>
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
      <div data-rise className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div data-rise className={`min-w-0 panel p-5 sm:p-6 ${className}`}>
      {children}
    </div>
  )
}

/** A plain list of rows between lines, used wherever items are listed. */
export function List({ children }: { children: ReactNode }) {
  return (
    <ul data-rows className="divide-y-2 divide-line border-y-2 border-line">
      {children}
    </ul>
  )
}

/** One row of a list that opens a page. The arrow moves a little under the pointer. */
export function RowLink({
  to,
  children,
  aside,
}: {
  to: string
  children: ReactNode
  aside?: ReactNode
}) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-4 px-3 py-4 transition-[padding] duration-200 hover:painted-sun hover:pl-6 sm:px-4"
    >
      <span className="min-w-0 flex-1">{children}</span>
      {aside && <span className="shrink-0 text-muted">{aside}</span>}
      <ChevronRight
        aria-hidden="true"
        className="size-5 shrink-0 text-muted transition-transform group-hover:-translate-x-1 group-hover:text-heading"
      />
    </Link>
  )
}

/** One row of a list that unfolds. */
export function Disclosure({
  title,
  aside,
  onOpen,
  children,
}: {
  title: ReactNode
  aside?: ReactNode
  /** For content that is only loaded when somebody wants to see it. */
  onOpen?: () => void
  children: ReactNode
}) {
  return (
    <details
      className="group soft-open min-w-0 flex-1"
      onToggle={(event) => event.currentTarget.open && onOpen?.()}
    >
      <summary className="flex min-h-14 list-none items-center gap-4 px-5 py-3 text-heading transition-colors hover:bg-raised [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 font-semibold break-words">{title}</span>
        {aside && <span className="shrink-0 text-muted">{aside}</span>}
        <ChevronDown
          aria-hidden="true"
          className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180"
        />
      </summary>
      <div className="px-5 pt-1 pb-5">{children}</div>
    </details>
  )
}

/** Parts of one page that have their own address. */
export function TabLinks({
  label,
  tabs,
  current,
}: {
  label: string
  tabs: { key: string; to: string; label: string }[]
  current: string
}) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max min-w-full gap-1 border-b border-line">
        {tabs.map((tab) => (
          <li key={tab.key}>
            <Link
              to={tab.to}
              replace
              preventScrollReset
              aria-current={tab.key === current ? 'page' : undefined}
              className="relative inline-flex min-h-12 items-center rounded-t-md px-4 font-semibold whitespace-nowrap text-muted transition-colors after:absolute after:inset-x-4 after:-bottom-px after:h-0.75 after:scale-x-0 after:rounded-t-full after:bg-sun after:transition-transform after:duration-300 hover:text-heading aria-[current=page]:text-heading aria-[current=page]:after:scale-x-100"
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    // The number stands first, so that numbers side by side stay in one line.
    <div className="flex min-w-0 flex-col">
      <dt className="order-2 mt-1 leading-snug text-muted">{label}</dt>
      <dd className="order-1 text-3xl leading-tight font-semibold tracking-tight text-heading tabular-nums">
        {value}
      </dd>
      {note && <dd className="order-3 mt-0.5 text-sm text-muted">{note}</dd>}
    </div>
  )
}
export const Stats = ({
  children,
  className = 'grid-cols-2 sm:grid-cols-4',
}: {
  children: ReactNode
  className?: string
}) => <dl className={`grid gap-6 panel p-5 sm:p-6 ${className}`}>{children}</dl>

/** A percentage as a ring, for places where a bar would be too wide. */
export function Ring({ value }: { value: number }) {
  return (
    <span className="relative grid size-13 shrink-0 place-items-center text-sm font-semibold text-heading tabular-nums">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="absolute inset-0 -rotate-90"
      >
        <circle cx="20" cy="20" r="17.5" strokeWidth="3.6" className="stroke-accent-soft" />
        {value > 0 && (
          <circle
            cx="20"
            cy="20"
            r="17.5"
            strokeWidth="3.6"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${Math.min(value, 100)} 100`}
            className="stroke-mark"
          />
        )}
      </svg>
      {value}%
    </span>
  )
}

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
    <span className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-heading">{label}</span>
        <span className="shrink-0 text-muted tabular-nums">
          {value === null ? 'No results yet' : `${value}%`}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="mt-2 block h-2 overflow-hidden rounded-full bg-accent-soft"
      >
        <span
          className="block h-full animate-grow rounded-full bg-mark"
          style={{ width: `${Math.min(value ?? 0, 100)}%` }}
        />
      </span>
      {note && <span className="mt-1.5 block text-sm text-muted">{note}</span>}
    </span>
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
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3">
      <Button
        variant="secondary"
        size="small"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </Button>
      <span className="text-muted tabular-nums">
        Page {page + 1} of {last + 1}
      </span>
      <Button
        variant="secondary"
        size="small"
        disabled={page >= last}
        onClick={() => onChange(page + 1)}
      >
        Next
      </Button>
    </nav>
  )
}
