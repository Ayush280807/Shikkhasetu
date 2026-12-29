import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { savesData, useMotionAllowed } from '@/lib/motion'

type Told = { look: () => void; stop: () => void }

/**
 * Lets the parts of a page that are marked with data-rise fade up while someone scrolls, and plays
 * the scenes marked with data-story. Every page is complete without it: people who prefer less
 * motion or save data simply see everything at once, and the animations are not even downloaded.
 */
export function Story({ page, children }: { page: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const told = useRef<Told>(null)
  const moves = useMotionAllowed()
  useEffect(() => {
    if (!moves || savesData()) return
    let left = false
    import('@/lib/story').then(
      ({ tellStory }) => {
        if (!left && root.current) told.current = tellStory(root.current)
      },
      () => {},
    )
    return () => {
      left = true
      told.current?.stop()
      told.current = null
    }
  }, [moves])
  // The next page gets its full length before the router looks for the old place in it.
  useLayoutEffect(() => told.current?.look(), [page])
  return <div ref={root}>{children}</div>
}
