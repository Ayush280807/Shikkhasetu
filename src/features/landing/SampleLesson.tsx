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
    <section aria-labelledby="sample-title" className="grid gap-x-16 lg:grid-cols-[1fr_1.9fr]">
      <div className="flex flex-col items-start gap-6">
        <h2
          id="sample-title"
          data-rise
          className="text-[length:clamp(2.25rem,5vw,4.25rem)] leading-[1.02]"
        >
          Try it: binary search
        </h2>
        <fieldset className="flex rounded-lg border-2 border-edge">
          <legend className="sr-only">Lesson language</legend>
          {lessonLanguages.map((code) => (
            <label
              key={code}
              lang={code}
              className="flex min-h-11 cursor-pointer items-center px-4 font-[family-name:system-ui] font-semibold text-ink transition-colors hover:text-heading has-checked:bg-heading has-checked:text-canvas has-focus-visible:outline-3 has-focus-visible:outline-accent"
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

      <div lang={language} className="lg:row-span-2">
        <p id="pick-label" className="text-lg max-lg:mt-8">
          {text.pick}
        </p>
        <div
          role="group"
          aria-labelledby="pick-label"
          className="mt-3 grid grid-cols-9 gap-1 sm:gap-2"
        >
          {numbers.map((number, index) => {
            const inRange = index >= step.low && index <= step.high
            const isMid = index === step.mid
            let look = 'border-line text-muted line-through'
            if (inRange) look = 'border-heading bg-heading text-canvas'
            if (isMid) look = 'border-sun bg-sun text-on-sun -translate-y-2.5'
            return (
              <button
                key={number}
                data-part="card"
                type="button"
                aria-pressed={number === target}
                onClick={() => restart(number)}
                className={`relative aspect-[3/4] cursor-pointer rounded-md border-2 font-display font-extrabold tabular-nums transition-[background-color,border-color,color,translate] duration-300 hover:border-accent sm:text-2xl lg:text-4xl ${look}`}
              >
                {number}
                {number === target && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-3 h-1.5 bg-accent"
                  />
                )}
              </button>
            )
          })}
        </div>

        <div
          aria-live="polite"
          className="mt-9 min-h-28 text-xl leading-snug font-semibold text-heading sm:min-h-24 sm:text-3xl"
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

      <p className="mt-6 max-w-sm self-end text-muted">
        A pre-written sample of the teaching style. It is not a live AI answer.
      </p>
    </section>
  )
}
