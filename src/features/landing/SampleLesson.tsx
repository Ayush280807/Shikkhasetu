import { useState } from 'react'
import { Button } from '@/components/ui/Button'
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
      className="rounded-2xl border border-line bg-surface/90 p-4 shadow-float backdrop-blur-sm sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sample-title" className="text-xl font-bold">
          Try it: binary search
        </h2>
        <fieldset className="flex rounded-lg bg-canvas p-1">
          <legend className="sr-only">Lesson language</legend>
          {lessonLanguages.map((code) => (
            <label
              key={code}
              lang={code}
              className="flex min-h-9 cursor-pointer items-center rounded-md px-3 font-[family-name:system-ui] text-sm font-semibold text-muted transition-colors hover:text-heading has-checked:bg-raised has-checked:text-heading has-focus-visible:outline-3 has-focus-visible:outline-accent"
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
        <p id="pick-label" className="mt-5 text-muted">
          {text.pick}
        </p>
        <div role="group" aria-labelledby="pick-label" className="mt-2 grid grid-cols-9 gap-1">
          {numbers.map((number, index) => {
            const inRange = index >= step.low && index <= step.high
            const isMid = index === step.mid
            let look = 'bg-canvas text-muted line-through'
            if (inRange) look = 'bg-accent-soft text-heading'
            // The number under the lamp.
            if (isMid) look = 'bg-sun text-on-sun shadow-[0_0_26px_-2px_rgb(242_184_75/0.6)]'
            return (
              <button
                key={number}
                type="button"
                aria-pressed={number === target}
                onClick={() => restart(number)}
                className={`relative h-12 cursor-pointer rounded-md font-display font-bold tabular-nums transition duration-300 hover:ring-2 hover:ring-accent ${look}`}
              >
                {number}
                {number === target && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 -bottom-2.5 h-1 rounded-full bg-accent"
                  />
                )}
              </button>
            )
          })}
        </div>

        <div
          aria-live="polite"
          className="mt-7 min-h-24 border-l-3 border-sun pl-4 text-lg text-heading"
        >
          <p key={message} className="animate-settle">
            {message}
          </p>
        </div>

        <div className="mt-4 flex min-h-12 gap-3">
          {found ? (
            <Button onClick={() => restart()} className="flex-1">
              {text.restart}
            </Button>
          ) : (
            (['go-left', 'go-right'] as const).map((half) => (
              <Button
                key={half}
                variant="secondary"
                onClick={() => choose(half)}
                className="flex-1"
              >
                {half === 'go-left' ? text.left : text.right}
              </Button>
            ))
          )}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted">
        A pre-written sample of the teaching style. It is not a live AI answer.
      </p>
    </section>
  )
}
