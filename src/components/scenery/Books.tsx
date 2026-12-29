import type { CSSProperties } from 'react'

const [ink, brick, teal, paper, blue, amber] = [
  '#0c2a45',
  '#a5382a',
  '#0d6170',
  '#fdf8ec',
  '#1d4f7a',
  '#d8703c',
]
/** Spines on a stall: width, height, colour of the cover and of the title, and the title. */
const spines = [
  [44, 212, brick, paper, 'Physics'],
  [32, 176, ink, '', ''],
  [54, 250, teal, paper, 'Mathematics'],
  [30, 190, paper, '', ''],
  [46, 226, blue, paper, 'History'],
  [36, 168, amber, '', ''],
  [56, 270, ink, '#f7b92f', 'Electronics'],
  [40, 204, paper, ink, 'Botany'],
  [30, 182, brick, '', ''],
  [50, 238, teal, paper, 'Commerce'],
  [34, 160, ink, '', ''],
  [44, 220, amber, ink, 'Bengali'],
  [52, 256, blue, paper, 'Computing'],
  [30, 186, paper, '', ''],
  [48, 232, brick, paper, 'Zoology'],
] as const
const places = spines.reduce<number[]>((all, [width]) => [...all, all.at(-1)! + width + 5], [12])

/** Second-hand books as they stand on the stalls of College Street. Decoration only. */
export function Books({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 736 300" fill="none" aria-hidden="true" className={className}>
      {spines.map(([width, height, cover, text, title], i) => (
        <g key={places[i]} data-part="slide">
          <g className="grow-up" style={{ '--i': i } as CSSProperties}>
            <path d={`M${places[i]} 330V${300 - height}h${width}V330z`} fill={cover} />
            <path
              d={`M${places[i]} ${300 - height + 18}h${width}M${places[i]} ${300 - height + 26}h${width}`}
              stroke={text || '#f7b92f'}
              strokeWidth="3"
              strokeOpacity="0.85"
            />
            {title && (
              <text
                transform={`translate(${places[i]! + width / 2 + 7} 284) rotate(-90)`}
                fill={text}
                className="font-display text-[21px] font-extrabold"
              >
                {title}
              </text>
            )}
          </g>
        </g>
      ))}
    </svg>
  )
}
