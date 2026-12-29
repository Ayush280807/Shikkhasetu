/** The yellow Ambassador taxi of Kolkata, with a student on the back seat. Decoration only. */
export function Taxi({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 104" fill="none" aria-hidden="true" className={className}>
      <g data-part="body">
        <path
          d="M11 79V60c0-12 8-16 30-18 17-1 22-6 33-18C84 12 95 8 118 8c26 0 38 5 50 19 6 7 12 11 23 13 24 3 38 9 39 23v16z"
          fill="#f7b92f"
        />
        <path d="M11 79V66h219v13z" fill="#d9960f" />
        <path d="M11 57h217q2 3 2 9H11z" fill="#123b63" />
        <path d="M69 41c9-13 17-23 35-24v24z" fill="#cfe6ea" />
        <path d="M112 17c25-1 38 7 50 24h-50z" fill="#cfe6ea" />
        {/* The student */}
        <path d="M78 41c0-8 4-11 9-11s9 3 9 11z" fill="#a5382a" />
        <circle cx="87" cy="25.5" r="6" fill="#0c2a45" />
        <path d="M108 17v62M64 44v35M168 42v37" stroke="#c4860b" strokeWidth="2" />
        <path d="M72 50h9M117 50h9" stroke="#0c2a45" strokeWidth="3" strokeLinecap="round" />
        <path d="M100 8V1h28v7z" fill="#fdf8ec" />
        <circle cx="224" cy="59" r="6" fill="#fdf8ec" />
        <path d="M8 52h7v11H8z" fill="#a5382a" />
        <path d="M4 79h232" stroke="#dfe7ee" strokeWidth="6" strokeLinecap="round" />
        <path d="M31 80a21 21 0 0 1 42 0zM169 80a21 21 0 0 1 42 0z" fill="#0c2a45" />
      </g>
      {[52, 190].map((x) => (
        <g key={x} transform={`translate(${x} 85)`}>
          <circle r="17" fill="#091c2f" />
          <g data-part="wheel">
            <circle r="8.5" fill="#dfe7ee" />
            <path d="M-8.5 0h17M0-8.5v17" stroke="#091c2f" strokeWidth="2.5" />
          </g>
        </g>
      ))}
    </svg>
  )
}
