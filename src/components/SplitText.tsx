import { Fragment, type ReactNode, useEffect, useRef } from 'react'
import { useHasMouse, useMotionAllowed } from '@/lib/motion'

/*
 * Adapted from the component SplitText of React Bits, https://reactbits.dev, copyright 2026 David
 * Haz, MIT with Commons Clause. The licence stands in docs/THIRD_PARTY.md.
 * Changed: the words are part of the finished page and rise with CSS, so that a slow phone shows
 * the headline before any script has arrived. The springs under the mouse are the original ones.
 */
const STIFFNESS = 180
const DAMPING = 19

/**
 * Words that rise one after the other. `from` continues the count of an earlier part. The spaces
 * stand between the words, not inside them, so that screen readers do not run them together.
 */
export function SplitText({ text, from = 0 }: { text: string; from?: number }) {
  return text.split(' ').map((word, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span data-word style={{ '--i': from + i } as React.CSSProperties} className="split-word">
        {word}
      </span>
    </Fragment>
  ))
}

/** A main heading made of SplitText. Its words lift a little where the mouse is. */
export function LiftedHeading({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  const isWanted = [useMotionAllowed(), useHasMouse()].every(Boolean)

  useEffect(() => {
    const box = heading.current
    if (!box || !isWanted) return
    const words = [...box.querySelectorAll<HTMLElement>('[data-word]')].map((element) => ({
      element,
      x: 0,
      y: 0,
      lift: 0,
      speed: 0,
    }))
    const size = parseFloat(getComputedStyle(box).fontSize)
    let pointer: { x: number; y: number } | null = null
    let frame = 0
    let last = 0

    function tick(now: number) {
      const seconds = Math.min(0.032, Math.max(0.001, (now - last) / 1000))
      last = now
      let moving = false
      for (const word of words) {
        const across = pointer ? (word.x - pointer.x) / (size * 1.8) : Infinity
        const down = pointer ? (word.y - pointer.y) / size : Infinity
        const target = -size * 0.14 * Math.exp(-(across ** 2 + down ** 2) / 2)
        word.speed += (STIFFNESS * (target - word.lift) - DAMPING * word.speed) * seconds
        word.lift += word.speed * seconds
        const rests = Math.abs(target - word.lift) < 0.02 && Math.abs(word.speed) < 0.05
        if (rests) Object.assign(word, { lift: target, speed: 0 })
        else moving = true
        word.element.style.translate =
          Math.abs(word.lift) > 0.01 ? `0 ${word.lift.toFixed(2)}px` : ''
      }
      frame = moving ? requestAnimationFrame(tick) : 0
    }
    function wake() {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    function follow(event: PointerEvent) {
      const place = box!.getBoundingClientRect()
      if (!pointer)
        for (const word of words) {
          const own = word.element.getBoundingClientRect()
          word.x = own.left + own.width / 2 - place.left
          word.y = own.top + own.height / 2 - place.top - word.lift
        }
      pointer = { x: event.clientX - place.left, y: event.clientY - place.top }
      wake()
    }
    function leave() {
      pointer = null
      wake()
    }
    box.addEventListener('pointermove', follow)
    box.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      box.removeEventListener('pointermove', follow)
      box.removeEventListener('pointerleave', leave)
      for (const { element } of words) element.style.translate = ''
    }
  }, [isWanted])

  return (
    <h1 ref={heading} className={className}>
      {children}
    </h1>
  )
}
