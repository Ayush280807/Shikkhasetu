import { useState } from 'react'
import { binarySearchSteps } from './binarySearch'
import { lessonLanguages, lessonText, type LessonLanguage } from './lessonText'

const numbers = [3, 8, 12, 19, 27, 34, 41, 56, 63]

/**
 * A small working lesson on binary search. The student chooses which half to keep, and a
 * wrong choice gets a hint instead of the answer. All logic runs in the browser: no AI.
 */
export function SampleLesson() {
  const [language, setLanguage] = useState<LessonLanguage>('en')
  const [target, setTarget] = useState(34)
  const [stepIndex, setStepIndex] = useState(0)
  const [needsHint, setNeedsHint] = useState(false)

  const text = lessonText[language]
  const steps = binarySearchSteps(numbers, target)
  const step = steps[stepIndex]!
  const mid = numbers[step.mid]!
  const found = step.outcome === 'found'

  function restart(nextTarget = target) {
    setTarget(nextTarget)
    setStepIndex(0)
    setNeedsHint(false)
  }

  function choose(half: 'go-left' | 'go-right') {
    if (half === step.outcome) {
      setStepIndex(stepIndex + 1)
      setNeedsHint(false)
    } else {
      setNeedsHint(true)
    }
  }

  let message = text.ask(mid, target)
  if (found) message = text.found(target, steps.length, numbers.length)
  else if (needsHint)
    message = target > mid ? text.hintBigger(mid, target) : text.hintSmaller(mid, target)

  return (
    <section
      aria-labelledby="sample-title"
      className="rounded-2xl border border-line bg-white p-4 shadow-[0_18px_50px_-24px_rgb(18_59_99/0.35)] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sample-title" className="text-xl font-bold">
          Try it: binary search
        </h2>
        <fieldset className="flex rounded-lg bg-mist p-1">
          <legend className="sr-only">Lesson language</legend>
          {lessonLanguages.map((code) => (
            <label
              key={code}
              lang={code}
              className="flex min-h-9 cursor-pointer items-center rounded-md px-3 text-sm font-semibold text-slate transition-colors has-checked:bg-white has-checked:text-navy has-checked:shadow-sm has-focus-visible:outline-3 has-focus-visible:outline-teal"
            >
              <input
                type="radio"
                name="lesson-language"
                value={code}
                checked={language === code}
                onChange={() => setLanguage(code)}
                className="sr-only"
              />
              {lessonText[code].name}
            </label>
          ))}
        </fieldset>
      </div>

      <div lang={language}>
        <p id="pick-label" className="mt-5 text-slate">
          {text.pick}
        </p>
        <div role="group" aria-labelledby="pick-label" className="mt-2 grid grid-cols-9 gap-1">
          {numbers.map((number, index) => {
            const inRange = index >= step.low && index <= step.high
            const isMid = index === step.mid
            let look = 'bg-mist text-slate line-through'
            if (inRange) look = 'bg-teal-soft text-navy'
            if (isMid) look = found ? 'bg-navy text-white' : 'bg-sun text-ink'
            return (
              <button
                key={number}
                type="button"
                aria-pressed={number === target}
                onClick={() => restart(number)}
                className={`relative h-12 cursor-pointer rounded-md font-display font-bold tabular-nums transition-colors duration-300 hover:ring-2 hover:ring-teal ${look}`}
              >
                {number}
                {number === target && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 -bottom-2 h-1 rounded-full bg-teal"
                  />
                )}
              </button>
            )
          })}
        </div>

        <div aria-live="polite" className="mt-6 min-h-24 border-l-4 border-sun pl-4 text-lg">
          <p key={message} className="animate-settle">
            {message}
          </p>
        </div>

        <div className="mt-4 flex min-h-12 gap-3">
          {found ? (
            <button
              type="button"
              onClick={() => restart()}
              className="min-h-12 flex-1 cursor-pointer rounded-lg bg-navy px-4 font-semibold text-white transition-colors hover:bg-navy-deep"
            >
              {text.restart}
            </button>
          ) : (
            (['go-left', 'go-right'] as const).map((half) => (
              <button
                key={half}
                type="button"
                onClick={() => choose(half)}
                className="min-h-12 flex-1 cursor-pointer rounded-lg border border-navy/30 bg-white px-4 font-semibold text-navy transition-colors hover:border-navy hover:bg-mist"
              >
                {half === 'go-left' ? text.left : text.right}
              </button>
            ))
          )}
        </div>
      </div>

      <p className="mt-4 text-sm text-slate">
        A pre-written sample of the teaching style. The AI tutor isn’t built yet.
      </p>
    </section>
  )
}
