import { useEffect, useState, useSyncExternalStore } from 'react'

function useMedia(query: string) {
  return useSyncExternalStore(
    (listener) => {
      const media = window.matchMedia?.(query)
      media?.addEventListener('change', listener)
      return () => media?.removeEventListener('change', listener)
    },
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  )
}

/** False for people whose device asks for less motion. Follows the setting while a page is open. */
export const useMotionAllowed = () => useMedia('(prefers-reduced-motion: no-preference)')

/** A mouse or a touchpad. Fingers scroll best the way the phone does it. */
export const useHasMouse = () => useMedia('(hover: hover) and (pointer: fine)')

/** Whether the person asked the browser to download as little as possible. */
export const savesData = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** Waits until the page can be used, so that decoration never slows down the first visit. */
export function whenIdle(run: () => void) {
  if (!window.requestIdleCallback) {
    const timer = setTimeout(run, 300)
    return () => clearTimeout(timer)
  }
  const id = window.requestIdleCallback(run, { timeout: 2500 })
  return () => window.cancelIdleCallback(id)
}

/** Entries of this list glide to their new places when others come or go. Use it as a ref. */
export function useAnimatedList<T extends HTMLElement>() {
  const [list, setList] = useState<T | null>(null)
  const moves = useMotionAllowed()
  useEffect(() => {
    if (!list || !moves) return
    let stop = () => {}
    let left = false
    import('@formkit/auto-animate').then(
      ({ default: animate }) => {
        if (left) return
        const lively = animate(list, { duration: 220 })
        stop = () => (lively.destroy ?? lively.disable)()
      },
      () => {}, // Without it, the entries simply change at once.
    )
    return () => {
      left = true
      stop()
    }
  }, [list, moves])
  return setList
}
