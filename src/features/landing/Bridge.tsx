import { learningModes } from './content'

/**
 * The four ways to learn as four towers of a bridge. While someone scrolls, the lamps light up
 * one after the other and the cable is drawn between them (see "light-up" in index.css).
 */
export function Bridge() {
  return (
    <ol className="lamp-row mt-12 grid sm:mt-16 lg:grid-cols-4">
      {learningModes.map((mode, i) => (
        <li
          key={mode.name}
          style={{ '--i': i } as React.CSSProperties}
          className="relative border-l border-line pb-12 pl-7 last:pb-0 lg:pr-6 lg:pb-2"
        >
          <span
            aria-hidden="true"
            className="light-up absolute -top-0.5 -left-2 z-10 size-4 rounded-full bg-sun shadow-[0_0_0_5px_rgb(242_184_75/0.16),0_0_30px_8px_rgb(242_184_75/0.3)]"
          />
          {i < learningModes.length - 1 && (
            <svg
              aria-hidden="true"
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              fill="none"
              className="absolute top-1.5 left-0 hidden h-16 w-full overflow-visible lg:block"
            >
              <path
                d="M0 0C24 44 76 44 100 0"
                pathLength="1"
                vectorEffect="non-scaling-stroke"
                className="draw stroke-sun-ink/55"
                strokeWidth="1.5"
              />
              <path
                d="M20 25V60M40 32V60M60 32V60M80 25V60M0 60H100"
                vectorEffect="non-scaling-stroke"
                className="stroke-line"
              />
            </svg>
          )}
          <h3 className="-mt-2 text-2xl font-bold lg:mt-28">{mode.name}</h3>
          <p
            lang={mode.ask.lang}
            // The device has letters for these few words, so no Bengali font is downloaded.
            className={`mt-4 w-fit max-w-sm rounded-2xl rounded-bl-sm bg-accent-soft px-4 py-2.5 text-heading ${mode.ask.lang === 'bn' ? 'font-[family-name:system-ui]' : ''}`}
          >
            {mode.ask.text}
          </p>
          <p className="mt-4 max-w-sm text-muted">{mode.does}</p>
        </li>
      ))}
    </ol>
  )
}
