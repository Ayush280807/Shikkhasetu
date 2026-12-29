/** A Kolkata tram with two carriages under its wire. Decoration only. */
export function Tram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 300" fill="none" aria-hidden="true" className={className}>
      <path d="M-900 34H1800" stroke="#571810" strokeWidth="4" />
      <g data-part="drive">
        <g className="drive-in">
          <path d="M610 92L540 36" stroke="#fdf8ec" strokeWidth="6" />
          <path d="M452 226h26" stroke="#0c2a45" strokeWidth="12" />
          <Carriage x={40} />
          <Carriage x={470} isFirst />
        </g>
      </g>
    </svg>
  )
}

const people = [
  ['#0c2a45', '#f7b92f'],
  ['#5b2b1d', '#0d6170'],
  ['#0c2a45', '#d8703c'],
  ['#3a1c12', '#1d4f7a'],
] as const

function Carriage({ x, isFirst = false }: { x: number; isFirst?: boolean }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M22 92h362l20 20H4z" fill="#123b63" />
      <path d="M6 112h396q8 0 8 10v112H0V122q0-10 6-10z" fill="#fdf8ec" />
      <path d="M0 184h410v50H0z" fill="#123b63" />
      <path d="M0 178h410v8H0z" fill="#f7b92f" />
      {[70, 142, 214, 286].map((at, i) => (
        <g key={at}>
          <path d={`M${at} 122h58v50h-58z`} fill="#cfe6ea" />
          {(isFirst ? i !== 1 : i !== 2) && (
            <>
              <path d={`M${at + 14} 172q2-20 16-20t16 20z`} fill={people[i]![1]} />
              <circle cx={at + 30} cy="143" r="9" fill={people[i]![0]} />
            </>
          )}
        </g>
      ))}
      {[14, 358].map((at) => (
        <path key={at} d={`M${at} 122h40v112h-40z`} fill="#0c2a45" />
      ))}
      {isFirst && <circle cx="404" cy="206" r="8" fill="#ffe39a" />}
      <path d="M44 234h322v14H44z" fill="#0c2a45" />
      {[92, 142, 268, 318].map((at) => (
        <g key={at} transform={`translate(${at} 252)`}>
          <circle r="18" fill="#071c30" />
          <g data-part="wheel">
            <circle r="9" fill="#c4d3df" />
            <path d="M-9 0H9M0-9V9" stroke="#071c30" strokeWidth="3" />
          </g>
        </g>
      ))}
    </g>
  )
}
