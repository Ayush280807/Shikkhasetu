/** "Setu" means bridge, so the mark is an arch bridge. */
export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight ${onDark ? 'text-white' : 'text-navy'}`}
    >
      <svg
        viewBox="0 0 32 24"
        className="h-6 w-8"
        fill="none"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M4 19a12 12 0 0 1 24 0" className="stroke-sun" strokeWidth="3" />
        <path d="M2 19h28M10 9.5V19M16 7v12M22 9.5V19" stroke="currentColor" strokeWidth="2.4" />
      </svg>
      ShikkhaSetu
    </span>
  )
}
