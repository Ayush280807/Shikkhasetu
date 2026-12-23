import { type PointerEvent, type ReactNode, useRef } from 'react'
import { Container } from '@/components/ui/Container'

/**
 * The top of the landing page: a dark desk covered in notes from every branch, and one lamp.
 * The lamp follows the mouse and brings out the notes it shines on. It only moves two layers,
 * so the browser never has to redraw them. Phones and people who prefer less motion get a
 * lamp that stays where it is.
 */
export function NightDesk({ children }: { children: ReactNode }) {
  const desk = useRef<HTMLDivElement>(null)
  function follow(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !desk.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = desk.current.getBoundingClientRect()
    desk.current.style.setProperty('--x', `${Math.round(event.clientX - box.left)}px`)
    desk.current.style.setProperty('--y', `${Math.round(event.clientY - box.top)}px`)
  }
  return (
    <div
      ref={desk}
      onPointerMove={follow}
      className="@container relative overflow-hidden [--x:56vw] [--y:5rem]"
    >
      <svg aria-hidden="true" className="absolute hidden">
        <Notes />
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 print:hidden">
        <svg className="absolute top-0 left-[calc(50%-55rem)] hidden h-200 w-440 text-heading opacity-[0.055] lg:block">
          <use href="#desk-notes" />
        </svg>
        <div className="absolute top-0 left-0 size-[60rem] translate-x-[calc(var(--x)-30rem)] translate-y-[calc(var(--y)-30rem)] bg-[radial-gradient(closest-side,rgb(242_184_75/0.15),rgb(242_184_75/0.05)_45%,transparent)] transition-transform duration-700 ease-out-soft" />
        <div className="absolute top-0 left-0 hidden size-[38rem] translate-x-[calc(var(--x)-19rem)] translate-y-[calc(var(--y)-19rem)] overflow-hidden mask-[radial-gradient(closest-side,black_20%,transparent)] transition-transform duration-700 ease-out-soft lg:block">
          <svg className="absolute top-0 left-[calc(50cqw-55rem)] h-200 w-440 max-w-none translate-x-[calc(19rem-var(--x))] translate-y-[calc(19rem-var(--y))] text-sun-ink opacity-45 transition-transform duration-700 ease-out-soft">
            <use href="#desk-notes" />
          </svg>
        </div>
      </div>
      <Container className="relative grid items-center gap-12 pt-12 pb-16 sm:pt-20 lg:grid-cols-[1.08fr_1fr] lg:gap-14 lg:pt-24 lg:pb-28">
        {children}
      </Container>
    </div>
  )
}

/** Notation from the streams on this site. Drawn once and shown twice, dim and lit. */
function Notes() {
  return (
    <g id="desk-notes" fill="none" stroke="currentColor" strokeWidth="2">
      <g
        fill="currentColor"
        stroke="none"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
      >
        <text x="330" y="58" fontSize="30">
          T(n) = 2T(n/2) + n
        </text>
        <text x="96" y="330" fontSize="32">
          V = I R
        </text>
        <text x="86" y="640" fontSize="30">
          PV = nRT
        </text>
        <text x="860" y="62" fontSize="32">
          ∇ · E = ρ / ε₀
        </text>
        <text x="1480" y="96" fontSize="32">
          A ∪ B ⊆ C
        </text>
        <text x="1540" y="560" fontSize="32">
          σ = F / A
        </text>
        <text x="360" y="700" fontSize="32">
          ∀x ∃y P(x, y)
        </text>
        <text x="1010" y="716" fontSize="32">
          ∮ dQ / T ≤ 0
        </text>
      </g>
      {/* A binary tree */}
      <path d="M850 150 794 214M850 150l56 64M794 214l-32 62M794 214l32 62" />
      {[
        [850, 150],
        [794, 214],
        [906, 214],
        [762, 276],
        [826, 276],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="15" className="fill-canvas" />
      ))}
      {/* A resistor in a circuit */}
      <path d="M84 430h40l8-14 16 28 16-28 16 28 16-28 16 28 8-14h40v70M84 430v70h72M188 500h72M156 484v32M188 474v52" />
      {/* A beam on two supports with a load */}
      <path d="M1508 300h190M1528 300l-14 24h28zM1678 300l-14 24h28zM1600 226v66M1590 278l10 16 10-16" />
      {/* A sine wave on its axis */}
      <path d="M690 650h190M700 650c20-60 40-60 60 0s40 60 60 0 30-46 44-26" />
      {/* A NAND gate and a benzene ring */}
      <path d="M1190 26h30a24 24 0 0 1 0 48h-30zM1168 38h22M1168 62h22M1256 50h24" />
      <circle cx="1250" cy="50" r="6" />
      <path d="m1420 640 38 22v44l-38 22-38-22v-44z" />
      <circle cx="1420" cy="684" r="24" />
    </g>
  )
}
