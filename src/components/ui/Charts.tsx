import { type KeyboardEvent, type PointerEvent, useState } from 'react'
import { formatCount } from '@/lib/format'

export type Point = { label: string; value: number }

/** The top of the axis: a round number that can also be split in half. */
function roundUp(most: number) {
  if (most <= 2) return 2
  const step = 10 ** Math.floor(Math.log10(most))
  return [1, 2, 4, 6, 8, 10].map((n) => n * step).find((n) => n >= most && n % 2 === 0)!
}

/**
 * Values over time: columns for amounts, a line for scores. Pointing at the chart, or moving
 * through it with the arrow keys, shows one value. The table below holds all of them.
 */
export function TimeChart({
  points,
  name,
  kind = 'columns',
  top,
  format = formatCount,
}: {
  points: Point[]
  /** What the values are, such as "New accounts". */
  name: string
  kind?: 'columns' | 'line'
  /** The highest value of the axis, for scores that have a fixed maximum. */
  top?: number
  format?: (value: number) => string
}) {
  const [at, setAt] = useState<number | null>(null)
  if (!points.length) return null
  const last = points.length - 1
  const highest = top ?? roundUp(Math.max(...points.map((point) => point.value)))
  const x = (i: number) => (100 * (i + 0.5)) / points.length
  const y = (value: number) => 100 - (100 * value) / highest
  const line = points.map((point, i) => `${x(i)} ${y(point.value)}`).join('L')
  const shown = at === null ? null : points[Math.min(at, last)]!

  function point(event: PointerEvent<HTMLElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const slot = Math.floor(((event.clientX - box.left) / box.width) * points.length)
    setAt(Math.max(0, Math.min(slot, last)))
  }
  function move(event: KeyboardEvent) {
    const now = at ?? last
    const next = {
      ArrowLeft: now - 1,
      ArrowDown: now - 1,
      ArrowRight: now + 1,
      ArrowUp: now + 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setAt(Math.max(0, Math.min(next, last)))
  }

  return (
    <figure>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
        <div aria-hidden="true" className="relative w-9 text-right text-sm text-muted tabular-nums">
          {[0, highest / 2, highest].map((tick) => (
            <span
              key={tick}
              className="absolute right-0 -translate-y-1/2 leading-none"
              style={{ top: `${y(tick)}%` }}
            >
              {format(tick)}
            </span>
          ))}
        </div>
        <div
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={at ?? last}
          aria-valuetext={`${points[at ?? last]!.label}: ${format(points[at ?? last]!.value)}`}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setAt(null)}
          onFocus={(event) => event.currentTarget.matches(':focus-visible') && setAt(at ?? last)}
          onBlur={() => setAt(null)}
          onKeyDown={move}
          className="relative my-2 h-44 cursor-crosshair touch-pan-y rounded-sm"
        >
          {[0, 50, 100].map((height) => (
            <span
              key={height}
              className="absolute inset-x-0 h-px bg-line"
              style={{ top: `${height}%` }}
            />
          ))}
          {kind === 'columns' ? (
            <span
              className={`absolute inset-0 flex items-end ${points.length > 45 ? 'gap-px' : 'gap-0.5'}`}
            >
              {points.map((item, i) => (
                <span key={i} className="flex h-full min-w-0 flex-1 items-end justify-center">
                  <span
                    className={`w-full max-w-6 rounded-t-sm bg-mark transition-opacity ${at === null || at === i ? '' : 'opacity-45'}`}
                    style={{ height: `${100 - y(item.value)}%` }}
                  />
                </span>
              ))}
            </span>
          ) : (
            <>
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="absolute inset-0 size-full overflow-visible"
              >
                <path d={`M${x(0)} 100L${line}L${x(last)} 100Z`} className="fill-mark/10" />
                <path
                  d={`M${line}`}
                  fill="none"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="stroke-mark"
                />
              </svg>
              {at !== null && (
                <span className="absolute inset-y-0 w-px bg-edge" style={{ left: `${x(at)}%` }} />
              )}
              {points.map((item, i) => (
                <span
                  key={i}
                  className="absolute size-2.5 -translate-1/2 rounded-full bg-mark ring-2 ring-surface"
                  style={{ left: `${x(i)}%`, top: `${y(item.value)}%` }}
                />
              ))}
            </>
          )}
          {shown && at !== null && (
            <span
              className="pointer-events-none absolute -top-2 z-10 rounded-lg border border-line bg-raised px-3 py-1.5 whitespace-nowrap shadow-float"
              style={{
                left: `${x(Math.min(at, last))}%`,
                transform: `translate(${-x(Math.min(at, last))}%, -100%)`,
              }}
            >
              <strong className="text-heading">{format(shown.value)}</strong>{' '}
              <span className="text-sm text-muted">{shown.label}</span>
            </span>
          )}
        </div>
        <div
          aria-hidden="true"
          className="col-start-2 mt-1 flex justify-between gap-3 text-sm text-muted"
        >
          <span>{points[0]!.label}</span>
          {last > 0 && <span>{points[last]!.label}</span>}
        </div>
      </div>
      <details className="mt-3 soft-open">
        <summary className="w-fit py-2 text-sm font-semibold text-accent">Show the numbers</summary>
        <div className="mt-1 max-h-72 overflow-y-auto" tabIndex={0} role="region" aria-label={name}>
          <table className="w-full max-w-sm text-left tabular-nums">
            <tbody className="divide-y divide-line">
              {points.map((item, i) => (
                <tr key={i}>
                  <th scope="row" className="py-1.5 pr-4 font-normal text-muted">
                    {item.label}
                  </th>
                  <td className="py-1.5 text-right font-semibold text-heading">
                    {format(item.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

/** Amounts side by side, the largest first. Each bar has its value written next to it. */
export function RankedBars({
  rows,
  format = formatCount,
}: {
  rows: Point[]
  format?: (value: number) => string
}) {
  const most = Math.max(...rows.map((row) => row.value), 1)
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li key={row.label}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words text-ink">{row.label}</span>
            <span className="shrink-0 font-semibold text-heading tabular-nums">
              {format(row.value)}
            </span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-2">
            <div
              className="h-full min-w-0.5 animate-grow rounded-r-sm bg-mark"
              style={{ width: `${(100 * row.value) / most}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
