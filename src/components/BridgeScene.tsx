/**
 * The Vidyasagar Setu in the evening, drawn by hand. "Vidyasagar" is the sea of learning and
 * "setu" is a bridge, which is what this website is named after. Decoration only, so screen
 * readers skip it. It always shows the night, also between pages in light colours.
 */
const towers = [235, 565]
const cables = Array.from({ length: 13 }, (_, i) => i)
/** The road rises a little towards the middle of the river. */
const road = (x: number) => 268 + ((x - 400) / 400) ** 2 * 12
const lamps = Array.from({ length: 25 }, (_, i) => 16 + i * 32)
/** Houses on the far side: where they begin, how wide and how high they are. */
const houses = [
  [0, 34, 26],
  [38, 22, 40],
  [64, 40, 20],
  [110, 18, 48],
  [132, 34, 30],
  [280, 26, 28],
  [310, 20, 44],
  [334, 44, 22],
  [452, 30, 34],
  [486, 18, 24],
  [640, 24, 38],
  [668, 40, 24],
  [712, 20, 52],
  [736, 30, 30],
  [770, 30, 40],
] as const
/** Light on the water: where it lies, how far down, and how long it is. */
const ripples = [
  [112, 352, 40],
  [214, 344, 42],
  [222, 362, 28],
  [208, 384, 54],
  [226, 410, 22],
  [330, 366, 34],
  [386, 346, 26],
  [398, 392, 46],
  [470, 424, 30],
  [546, 344, 40],
  [554, 364, 24],
  [540, 390, 50],
  [690, 356, 36],
  [728, 404, 48],
] as const

export function BridgeScene({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 480"
      preserveAspectRatio="xMidYMax slice"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="setu-dusk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b84b" stopOpacity="0" />
          <stop offset="1" stopColor="#f2b84b" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="setu-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14516a" />
          <stop offset="1" stopColor="#0a2238" />
        </linearGradient>
        <radialGradient id="setu-lamp">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.95" />
          <stop offset="0.3" stopColor="#f2b84b" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f2b84b" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect y="120" width="800" height="200" fill="url(#setu-dusk)" />
      <g fill="#0d2b42">
        {houses.map(([x, width, height]) => (
          <rect key={x} x={x} y={320 - height} width={width} height={height} />
        ))}
        {/* The dome of the Victoria Memorial */}
        <path d="M372 320v-22h12v-8a18 18 0 0 1 14-17v-7h4v7a18 18 0 0 1 14 17v8h12v22z" />
      </g>
      <g fill="#f2b84b" opacity="0.55">
        {houses.map(([x, , height], i) => (
          <rect key={x} x={x + 6} y={326 - height + (i % 3) * 5} width="3" height="4" />
        ))}
      </g>
      <rect y="320" width="800" height="160" fill="url(#setu-river)" />

      {/* The fans of cables */}
      <g stroke="#8fb4cc" strokeOpacity="0.6" strokeWidth="1.1">
        {towers.flatMap((tower) =>
          cables.flatMap((i) =>
            [-1, 1].map((side) => {
              const x = tower + side * (20 + i * 12)
              return (
                <path
                  key={`${tower}${side}${i}`}
                  d={`M${tower} ${122 - i * 4.6}L${x} ${road(x)}`}
                />
              )
            }),
          ),
        )}
      </g>
      {towers.map((x) => (
        <g key={x} stroke="#d9e7f1" strokeLinecap="round">
          <path d={`M${x - 9} 330L${x - 5} 50M${x + 9} 330L${x + 5} 50`} strokeWidth="5" />
          <path d={`M${x - 6} 72h12M${x - 7} 132h14M${x - 8} 214h16`} strokeWidth="4" />
          <circle cx={x} cy="46" r="26" fill="url(#setu-lamp)" stroke="none" />
          <circle cx={x} cy="46" r="3.4" fill="#ffd98a" stroke="none" />
        </g>
      ))}
      <path d="M-10 281Q400 255 810 281" stroke="#d9e7f1" strokeWidth="6" />
      <path d="M-10 287Q400 261 810 287" stroke="#0a2238" strokeWidth="5" />
      <path d="M70 283v42M730 283v42" stroke="#d9e7f1" strokeWidth="5" />
      {lamps.map((x) => (
        <g key={x}>
          <circle cx={x} cy={road(x) - 7} r="11" fill="url(#setu-lamp)" />
          <circle cx={x} cy={road(x) - 7} r="1.7" fill="#ffe3a8" />
        </g>
      ))}

      <g stroke="#f2b84b" strokeLinecap="round" strokeWidth="2.2" strokeOpacity="0.5">
        {ripples.map(([x, y, length]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y}h${length}`} />
        ))}
      </g>
      {/* A country boat with a lantern */}
      <g transform="translate(606 382)">
        <path d="M-52 0Q0 22 56 -6Q46 21 4 24Q-38 22 -52 0Z" fill="#06121f" />
        <path d="M-20 8A22 20 0 0 1 22 7Z" fill="#17405c" />
        <circle cx="33" cy="-7" r="20" fill="url(#setu-lamp)" />
        <circle cx="33" cy="-7" r="2.6" fill="#ffe3a8" />
        <path
          d="M20 34h28M26 42h16"
          stroke="#f2b84b"
          strokeOpacity="0.6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}
