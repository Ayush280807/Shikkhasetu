import type { CSSProperties, ReactNode } from 'react'
import { learningModes } from './content'
import { World } from './World'

/**
 * The beginning of the home page. As finished HTML it is a poster with four road signs below it.
 * As soon as lib/crossing.ts has arrived, the same parts become a drive over the bridge: the page
 * scrolls, the poster stays, and the taxi stops at one sign after the other.
 */
export function Crossing({ children }: { children: ReactNode }) {
  return (
    <section data-story="crossing" className="crossing night">
      <div className="crossing-stage">
        <World />
        <div data-part="hero" className="crossing-hero">
          {children}
        </div>
        <div id="how" data-part="how" className="crossing-how">
          <h2 data-part="caption" className="crossing-caption">
            Four ways to work through a topic
          </h2>
          <ol data-part="near" className="crossing-signs">
            {learningModes.map(({ name, sign, ask, does }, i) => (
              <li
                key={name}
                data-part="sign"
                className="crossing-sign"
                // Each sign stands just before a tower of the bridge (see World.tsx).
                style={{ '--at': 3110 + i * 1950 } as CSSProperties}
              >
                <p lang={ask.lang} data-part="ask" className="crossing-ask">
                  {ask.text}
                </p>
                <div className="crossing-board">
                  <h3 className="text-[length:clamp(1.8rem,min(max(4vw,5.4svh),7svh),4rem)]">
                    {name}
                  </h3>
                  {/* Road signs in West Bengal stand in three languages. */}
                  <p aria-hidden="true" className="crossing-scripts">
                    <span lang="bn">{sign.bn}</span>
                    <span lang="hi">{sign.hi}</span>
                  </p>
                  <p className="mt-3 text-lg leading-snug text-white sm:text-xl">{does}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p data-part="arrival" className="crossing-arrival">
          Good morning. Let’s find your paper.
        </p>
      </div>
      <div data-part="marker" className="absolute inset-x-0" />
    </section>
  )
}
