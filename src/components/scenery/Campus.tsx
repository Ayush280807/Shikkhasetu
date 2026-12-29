import type { CSSProperties, ReactNode } from 'react'

const grid = (x: number, y: number, columns: number, rows: number, dx: number, dy: number) =>
  Array.from({ length: columns * rows }, (_, i) => [
    x + (i % columns) * dx,
    y + Math.floor(i / columns) * dy,
  ])
const windows = (places: number[][], width: number, height: number) =>
  places.map(([x, y]) => `M${x} ${y}h${width}v${height}h-${width}z`).join('')
const arches = (places: number[][], r: number, height: number) =>
  places.map(([x, y]) => `M${x} ${y! + height}v-${height}a${r} ${r} 0 0 1 ${2 * r} 0v${height}z`)

/** Old and new college buildings of Bengal side by side. Decoration only. */
export function Campus({ className }: { className?: string }) {
  return (
    <svg viewBox="122 0 754 320" fill="none" aria-hidden="true" className={className}>
      <Building i={3}>
        <path d="M730 340V70h142v270z" fill="#f7b92f" />
        <path d={windows(grid(748, 92, 4, 7, 29, 32), 18, 20)} fill="#a86f00" />
      </Building>
      {/* Red brick with rows of arches and a clock tower */}
      <Building i={2}>
        <path d="M480 340V150h260v190z" fill="#a5382a" />
        <path d="M570 340V84l40-48 40 48v256z" fill="#8a2c20" />
        <circle cx="610" cy="106" r="17" fill="#fdf8ec" />
        <path d="M610 95v11l8 6" stroke="#0c2a45" strokeWidth="3" />
        <path
          d={arches([...grid(496, 184, 2, 1, 36, 0), ...grid(664, 184, 2, 1, 36, 0)], 11, 32).join(
            '',
          )}
          fill="#fdf8ec"
        />
        <path
          d={arches([...grid(496, 254, 2, 1, 36, 0), ...grid(664, 254, 2, 1, 36, 0)], 11, 32).join(
            '',
          )}
          fill="#fdf8ec"
        />
        <path d="M480 150h90M650 150h90M480 228h90M650 228h90" stroke="#fdf8ec" strokeWidth="6" />
        <path d="M594 340v-62a16 16 0 0 1 32 0v62z" fill="#0c2a45" />
      </Building>
      {/* A hall with columns and a dome */}
      <Building i={0}>
        <path d="M140 340V196h330v144z" fill="#fdf8ec" />
        <path d="M205 196q8-92 100-104 92 12 100 104z" fill="#d7e4ea" />
        <path d="M296 92h18v-26h-18zM302 66V38h6v28z" fill="#fdf8ec" />
        <path d="M126 196h358v14H126zM180 178h250v18H180z" fill="#fdf8ec" />
        <path d="M126 210h358v7H126z" fill="#b9ccd6" />
        <path
          d="M172 218v102M214 218v102M256 218v102M354 218v102M396 218v102M438 218v102"
          stroke="#b9ccd6"
          strokeWidth="15"
        />
        <path d="M284 320v-62a21 21 0 0 1 42 0v62z" fill="#0c2a45" />
      </Building>
    </svg>
  )
}

const Building = ({ i, children }: { i: number; children: ReactNode }) => (
  <g data-part="slide">
    <g className="grow-up" style={{ '--i': i * 2 } as CSSProperties}>
      {children}
    </g>
  </g>
)
