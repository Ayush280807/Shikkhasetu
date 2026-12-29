import type Lenis from 'lenis'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { useHasMouse, useMotionAllowed, whenIdle } from './motion'

/**
 * Softens the steps of a mouse wheel. The page still scrolls by itself, so the keyboard, the
 * scroll bar, searching in the page and links to a section work as always.
 */
export function useSmoothScroll(pathname: string) {
  const scroller = useRef<Lenis | null>(null)
  const isWanted = [useMotionAllowed(), useHasMouse()].every(Boolean)

  useEffect(() => {
    if (!isWanted) return
    let left = false
    const cancel = whenIdle(() => {
      import('lenis').then(
        ({ default: Smooth }) => {
          if (left) return
          scroller.current = new Smooth({
            autoRaf: true,
            lerp: 0.12,
            // These scroll by themselves.
            prevent: (element) => element.matches('dialog, textarea, select'),
          })
        },
        () => {},
      )
    })
    return () => {
      left = true
      cancel()
      scroller.current?.destroy()
      scroller.current = null
    }
  }, [isWanted])

  // A page that is still gliding must not take the next page along. This runs before the router
  // puts the new page at its place.
  useLayoutEffect(
    () => () => {
      scroller.current?.stop()
      scroller.current?.start()
    },
    [pathname],
  )
}
