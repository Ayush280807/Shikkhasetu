import { Taxi } from './Taxi'

const lamps = [40, 150, 260, 370, 480, 590, 700, 810, 920, 1030, 1140, 1250, 1360, 1470, 1580]
const houses = Array.from({ length: 26 }, (_, i) => ({
  x: i * 64,
  width: 34 + ((i * 37) % 30),
  height: 18 + ((i * 53) % 60),
}))
const cables = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  .flatMap((i) => [-1, 1].map((side) => `M0 ${34 + i * 17}L${side * (430 - i * 37)} 400`))
  .join('')

/**
 * The bridge in the evening with the taxi on its way home, for the last part of the home page, the
 * pages for logging in and the dashboard. It fills the lower edge of its box. Decoration only.
 */
export function Evening({ className = '', taxi = true }: { className?: string; taxi?: boolean }) {
  return (
    <div aria-hidden="true" className={`overflow-clip ${className}`}>
      <svg
        viewBox="0 0 1600 640"
        preserveAspectRatio="xMidYMax slice"
        fill="none"
        className="absolute inset-x-0 bottom-0 h-[min(100%,40rem)] w-full"
      >
        <circle cx="1180" cy="470" r="420" fill="#1d4570" />
        <circle cx="1180" cy="470" r="330" fill="#3c4c70" />
        <circle cx="1180" cy="470" r="250" fill="#8a4a55" />
        <circle cx="1180" cy="470" r="175" fill="#d8703c" />
        <circle cx="1180" cy="470" r="100" fill="#f7b92f" />
        <path
          d={houses
            .map(({ x, width, height }) => `M${x} 474v-${height}h${width}v${height}`)
            .join('')}
          fill="#0a2338"
        />
        <path d="M0 430H1600V640H0z" fill="#0d5a6c" />
        <path
          d="M90 520h120M340 560h70M560 530h150M820 590h90M1010 540h60M1110 520h150M1150 560h90M1400 580h120"
          stroke="#f7b92f"
          strokeOpacity="0.6"
          strokeWidth="5"
        />
        <g data-part="sail">
          <path d="M620 548q80 20 160-6-15 32-50 33H674q-36-5-54-27z" fill="#071c30" />
          <path d="M664 554q2-27 32-27t32 26q-32 6-64 1z" fill="#a5382a" />
          <circle cx="696" cy="546" r="5" fill="#f7b92f" />
        </g>
        {[-250, 1180].map((x) => (
          <g key={x} transform={`translate(${x} 0)`}>
            <path d={cables} stroke="#fdf8ec" strokeOpacity="0.8" strokeWidth="2.4" />
            <path d="M-13 560L-5 14H5l8 546z" fill="#fdf8ec" />
            <path d="M0 14h5l8 546H0z" fill="#c4d3df" />
          </g>
        ))}
        <path d={lamps.map((x) => `M${x} 400v-44h15`).join('')} stroke="#c4d3df" strokeWidth="4" />
        {lamps.map((x) => (
          <g key={x} data-part="light">
            <circle cx={x + 15} cy="358" r="26" fill="#f7b92f" fillOpacity="0.28" />
            <circle cx={x + 15} cy="358" r="7" fill="#ffe39a" />
          </g>
        ))}
        <path d="M0 400H1600V408H0z" fill="#fdf8ec" />
        <path d="M0 408H1600V432H0z" fill="#0a2338" />
        {taxi && (
          <g data-part="drive">
            <svg x="700" y="322" width="190" height="83" overflow="visible">
              <g className="drive-in">
                <Taxi />
              </g>
            </svg>
          </g>
        )}
      </svg>
    </div>
  )
}
