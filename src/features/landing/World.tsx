import { Taxi } from '@/components/scenery/Taxi'

/**
 * The river, the long bridge and a yellow taxi of Kolkata. While someone scrolls, the camera
 * follows the taxi and the sunset turns into night and into morning (see lib/crossing.ts).
 * Decoration only, so screen readers skip it. All sizes are in the unit --u, of which the world
 * is 900 high, so the drawing and the road signs always fit together.
 */
const WIDTH = 13600
const towers = Array.from({ length: 7 }, (_, i) => 1250 + i * 1950)
/** The cables of one tower: from the mast at the middle down to the road on both sides. */
const cables = Array.from({ length: 15 }, (_, i) =>
  [-1, 1].map((side) => `M700 ${118 + i * 15}L${700 + side * (665 - i * 42)} 640`).join(''),
).join('')
const lamps = Array.from({ length: Math.floor(WIDTH / 180) }, (_, i) => 90 + i * 180)
/** Houses on the far side: a row that never looks quite the same twice. */
const houses = Array.from({ length: 74 }, (_, i) => ({
  x: i * 82,
  width: 44 + ((i * 37) % 40),
  height: 24 + ((i * 53) % 74),
}))
const ripples = Array.from({ length: 100 }, (_, i) => ({
  x: (i * 487) % WIDTH,
  y: 735 + ((i * 61) % 150),
  length: 50 + ((i * 29) % 120),
}))
const stars = Array.from({ length: 46 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  top: `${(i * 23.9) % 62}%`,
  size: 2 + (i % 3),
}))
  // The words stand in this part of the sky.
  .filter(({ left, top }) => parseFloat(left) > 45 || parseFloat(top) > 26)

export function World() {
  return (
    <div aria-hidden="true" className="world">
      <div className="world-sky bg-[#123b63]" />
      <div data-part="sunset" className="world-rings world-sunset" />
      <div data-part="night" className="world-sky bg-[#071c30] opacity-0">
        {stars.map(({ left, top, size }) => (
          <i
            key={left}
            className="absolute rounded-full bg-paper"
            style={{ left, top, width: size, height: size }}
          />
        ))}
        <svg viewBox="0 0 60 60" className="absolute top-[9%] right-[7%] w-[8svh] fill-paper">
          <path d="M41 4a28 28 0 1 0 15 38A24 24 0 0 1 41 4z" />
        </svg>
      </div>
      <div data-part="dawn" className="world-sky bg-[#bfe3e4] opacity-0" />
      <div data-part="sunrise" className="world-rings world-sunrise opacity-0" />

      <svg data-part="far" viewBox="0 0 6000 900" className="world-layer w-[calc(var(--u)*6000)]">
        <g className="fill-[#0a2338]">
          <path
            d={houses
              .map(({ x, width, height }) => `M${x} 706v-${height}h${width}v${height}z`)
              .join('')}
          />
          {/* The dome of the Victoria Memorial */}
          <path d="M1330 706v-50h60v-26h32q4-52 58-62v-26h10v26q54 10 58 62h32v26h60v50z" />
        </g>
        {/* The Howrah Bridge */}
        <path
          d="M2380 694H3420M2420 688Q2570 640 2672 520Q2770 626 2900 630Q3030 626 3128 520Q3230 640 3380 688M2640 694L2668 520L2704 694M3096 694L3132 520L3160 694M2470 694L2510 662L2550 694L2590 612L2640 694M2704 694L2740 590L2790 694L2830 624L2900 694L2970 624L3010 694L3060 590L3096 694M3160 694L3210 612L3250 694L3290 662L3330 694"
          stroke="#0a2338"
          strokeWidth="10"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Palms on the bank */}
        <path
          d="M900 706q-6-60 6-112M1980 706q8-50-4-96M4120 706q-6-60 6-118M4180 706q6-44 0-84"
          stroke="#0a2338"
          strokeWidth="9"
          fill="none"
        />
        <path
          d="M906 594q-46-30-66 8q34-14 66-8q-26-44-52-40q34 10 52 40q8-46 44-42q-34 12-44 42q40-20 62 14q-32-18-62-14zM1976 610q-46-30-66 8q34-14 66-8q-26-44-52-40q34 10 52 40q8-46 44-42q-34 12-44 42q40-20 62 14q-32-18-62-14zM4126 588q-46-30-66 8q34-14 66-8q-26-44-52-40q34 10 52 40q8-46 44-42q-34 12-44 42q40-20 62 14q-32-18-62-14z"
          className="fill-[#0a2338]"
        />
      </svg>

      <div className="absolute inset-x-0 bottom-0 h-[calc(var(--u)*216)] bg-[#0d5a6c]" />
      <div
        data-part="night"
        className="absolute inset-x-0 bottom-0 h-[calc(var(--u)*216)] bg-[#08304a] opacity-0"
      />
      <Boat />

      <svg
        data-part="near"
        viewBox={`0 0 ${WIDTH} 900`}
        fill="none"
        className="world-layer"
        style={{ width: `calc(var(--u) * ${WIDTH})` }}
      >
        <defs>
          <radialGradient id="lamplight">
            <stop offset="0" stopColor="#ffe39a" stopOpacity="0.95" />
            <stop offset="0.3" stopColor="#f7b92f" stopOpacity="0.35" />
            <stop offset="1" stopColor="#f7b92f" stopOpacity="0" />
          </radialGradient>
          <g id="tower">
            <path d={cables} stroke="#fdf8ec" strokeOpacity="0.8" strokeWidth="3" />
            <path d="M682 830L693 90h14l11 740z" fill="#fdf8ec" />
            <path d="M700 90h7l11 740h-18z" fill="#c4d3df" />
            <path d="M676 830h48v22h-48z" fill="#c4d3df" />
          </g>
        </defs>
        <path
          d={ripples.map(({ x, y, length }) => `M${x} ${y}h${length}`).join('')}
          stroke="#7ad8da"
          strokeOpacity="0.4"
          strokeWidth="5"
        />
        {towers.map((x) => (
          <use key={x} href="#tower" x={x - 700} />
        ))}
        <path d={lamps.map((x) => `M${x} 640v-62h22`).join('')} stroke="#c4d3df" strokeWidth="5" />
        <g data-part="glow" opacity="0">
          {lamps.map((x) => (
            <circle key={x} cx={x + 22} cy="582" r="58" fill="url(#lamplight)" />
          ))}
          {towers.map((x) => (
            <circle key={x} cx={x} cy="88" r="110" fill="url(#lamplight)" />
          ))}
        </g>
        <path d={`M0 640H${WIDTH}V652H0z`} fill="#fdf8ec" />
        <path d={`M0 652H${WIDTH}V686H0z`} fill="#0a2338" />
        <path d={`M0 669H${WIDTH}`} stroke="#f7b92f" strokeWidth="4" strokeDasharray="46 46" />
      </svg>

      <div data-part="taxi" className="world-taxi">
        <div
          data-part="glow"
          className="absolute top-[38%] left-[94%] h-[70%] w-[130%] bg-[linear-gradient(90deg,rgb(255_227_154/0.75),transparent)] opacity-0 [clip-path:polygon(0_22%,100%_0,100%_100%,0_42%)]"
        />
        <Taxi className="relative w-full" />
      </div>
    </div>
  )
}

/** A country boat with its round roof of bamboo. */
function Boat() {
  return (
    <svg
      data-part="boat"
      viewBox="0 0 220 90"
      className="absolute bottom-[calc(var(--u)*92)] left-[74%] w-[calc(var(--u)*190)]"
    >
      <path d="M4 48q106 26 212-8q-20 42-66 44H76Q26 82 4 48z" className="fill-[#071c30]" />
      <path d="M62 56q2-36 42-36t42 34q-42 8-84 2z" className="fill-brick" />
      <path d="M190 46V4" stroke="#071c30" strokeWidth="4" />
      <circle cx="104" cy="44" r="6" className="fill-sun" />
    </svg>
  )
}
