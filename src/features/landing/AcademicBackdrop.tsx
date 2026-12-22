/** Faint notation behind the hero, taken from the three pilot subjects. Decoration only. */
export function AcademicBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 640"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 hidden size-full lg:block text-navy opacity-[0.07]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <g fill="currentColor" stroke="none" fontFamily="Georgia, serif" fontStyle="italic">
        <text x="60" y="58" fontSize="34">
          T(n) = 2T(n/2) + n
        </text>
        <text x="470" y="600" fontSize="38">
          ∀x ∃y P(x, y)
        </text>
        <text x="60" y="610" fontSize="34">
          O(log n)
        </text>
        <text x="930" y="60" fontSize="36">
          A ∪ B ⊆ C
        </text>
      </g>
      <g transform="translate(-20 0)">
        <path d="M560 60 L500 130 M560 60 L620 130 M500 130 L465 200 M500 130 L535 200 M620 130 L655 200" />
        <g className="fill-mist">
          <circle cx="560" cy="60" r="16" />
          <circle cx="500" cy="130" r="16" />
          <circle cx="620" cy="130" r="16" />
          <circle cx="465" cy="200" r="16" />
          <circle cx="535" cy="200" r="16" />
          <circle cx="655" cy="200" r="16" />
        </g>
      </g>
    </svg>
  )
}
