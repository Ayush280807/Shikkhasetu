import type { ReactNode } from 'react'

/** Figures side by side. A wide table scrolls inside its own frame, never the whole page. */
export function Table({
  label,
  headings,
  rows,
  isNarrow = false,
}: {
  label: string
  /** Empty for a column that needs none, such as one with buttons. */
  headings: string[]
  /** The first cell names the row. */
  rows: ReactNode[][]
  /** For a table with few columns, which fits on a phone. */
  isNarrow?: boolean
}) {
  const cell = isNarrow ? 'px-3 py-3 sm:px-5' : 'px-4 py-3'
  return (
    <div className="relative overflow-x-auto panel" role="region" aria-label={label} tabIndex={0}>
      <table className={`w-full text-left ${isNarrow ? '' : 'min-w-150'}`}>
        <thead className="border-b border-line text-sm text-muted">
          <tr>
            {headings.map((heading, n) =>
              heading ? (
                <th
                  key={n}
                  scope="col"
                  className={`${cell} font-semibold ${isNarrow && n ? 'text-right' : ''}`}
                >
                  {heading}
                </th>
              ) : (
                <td key={n} />
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((value, n) =>
                n ? (
                  <td key={n} className={`${cell} ${isNarrow ? 'text-right' : ''}`}>
                    {value}
                  </td>
                ) : (
                  <th key={n} scope="row" className={`${cell} font-medium text-heading`}>
                    {value}
                  </th>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
