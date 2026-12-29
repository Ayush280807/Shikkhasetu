import type { CSSProperties } from 'react'

/** A round red letter box, with letters on their way into it. Decoration only. */
export function LetterBox({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 520 320" fill="none" aria-hidden="true" className={className}>
      <g className="grow-up" style={{ '--i': 0 } as CSSProperties}>
        <path d="M330 340V94h120v246z" fill="#c8402f" />
        <path d="M390 340V94h60v246z" fill="#a5382a" />
        <path d="M316 94q4-46 74-50 70 4 74 50z" fill="#c8402f" />
        <path d="M390 44q70 4 74 50h-74z" fill="#a5382a" />
        <path d="M312 92h156v14H312zM322 286h136v40H322z" fill="#0c2a45" />
        <path d="M350 128h80v13h-80z" fill="#0c2a45" />
        <path d="M352 162h76v52h-76z" fill="#fdf8ec" />
        <path d="M364 178h52M364 190h36" stroke="#0c2a45" strokeWidth="5" />
      </g>
      {[
        [40, 170, -14],
        [150, 84, 9],
        [226, 196, -6],
      ].map(([x, y, turn], i) => (
        <g key={x} data-part="slide">
          <g className="fly-in" style={{ '--i': i + 3 } as CSSProperties}>
            <g transform={`translate(${x} ${y}) rotate(${turn})`}>
              <path d="M0 0h86v56H0z" fill="#fdf8ec" />
              <path d="M0 0l43 32L86 0" stroke="#0c2a45" strokeWidth="4" />
            </g>
          </g>
        </g>
      ))}
    </svg>
  )
}
