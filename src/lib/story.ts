import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { crossTheBridge } from './crossing'
import { scenes } from './scenes'

gsap.registerPlugin(ScrollTrigger)

/** Parts that fade up, and lists whose entries do it one after the other. */
const RISING = '[data-rise], [data-rows] > *'

const play: Record<string, (element: HTMLElement) => (() => void) | undefined> = {
  ...scenes,
  crossing: crossTheBridge,
}

/**
 * Tells every page as a story while someone scrolls. Parts marked with data-rise fade up, and the
 * scenes marked with data-story are played. Loaded only after the page can be used, so nothing
 * that is already on the screen is hidden again. Parts that appear later are found as well.
 */
export function tellStory(root: HTMLElement) {
  const told = new Map<HTMLElement, () => void>()
  const met = new WeakSet<Element>()
  const hidden = new Set<HTMLElement>()

  function rise(group: HTMLElement[]) {
    // After a jump down the page, nobody waits for the parts that were skipped.
    const seen = group.filter((element) => element.getBoundingClientRect().bottom > 0)
    for (const element of group) {
      watcher.unobserve(element)
      hidden.delete(element)
      if (!seen.includes(element)) gsap.set(element, { clearProps: 'opacity,transform' })
    }
    gsap.to(seen, {
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: 'power3.out',
      stagger: { amount: Math.min(0.09 * (seen.length - 1), 0.45) },
      clearProps: 'opacity,transform',
    })
  }
  const watcher = new IntersectionObserver(
    (entries) => {
      const arrived = entries.filter((entry) => entry.isIntersecting)
      if (arrived.length) rise(arrived.map((entry) => entry.target as HTMLElement))
    },
    // Everything above the screen counts as well, so a jump down the page leaves nothing hidden.
    { rootMargin: '1000000px 0px -7% 0px' },
  )

  function start(element: HTMLElement) {
    const context = gsap.context(() => {}, element)
    let stop: (() => void) | undefined
    context.add(() => void (stop = play[element.dataset.story!]?.(element)))
    told.set(element, () => {
      stop?.()
      context.revert()
    })
  }
  // A scene is prepared when it is about one screen away, so that opening a page stays quick.
  const ahead = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        ahead.unobserve(target)
        start(target as HTMLElement)
      }
    },
    { rootMargin: '100% 0px' },
  )

  /** Looks for parts and scenes that are new, and forgets those that have left the page. */
  function look() {
    for (const [element, stop] of told)
      if (!element.isConnected) {
        stop()
        told.delete(element)
      }
    for (const element of root.querySelectorAll<HTMLElement>('[data-story]')) {
      if (told.has(element)) continue
      // The drive makes the page longer, so it has to be there before anything is measured.
      if (element.dataset.story === 'crossing') start(element)
      else {
        told.set(element, () => ahead.unobserve(element))
        ahead.observe(element)
      }
    }
    // First all places are measured and then all parts are hidden, which saves a slow phone work.
    const late = window.innerHeight * 0.95
    const below = [...root.querySelectorAll<HTMLElement>(RISING)].filter((element) => {
      if (met.has(element)) return false
      met.add(element)
      return element.getBoundingClientRect().top >= late
    })
    if (below.length) gsap.set(below, { opacity: 0, y: 64 })
    for (const element of below) {
      hidden.add(element)
      watcher.observe(element)
    }
  }
  look()

  let frame = 0
  const news = new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      look()
    })
  })
  news.observe(root, { childList: true, subtree: true })
  // An open answer moves everything below it, so the places are measured again.
  const measure = gsap.delayedCall(0.2, () => ScrollTrigger.refresh()).pause()
  let isKnown = false
  const size = new ResizeObserver(() => {
    if (isKnown) measure.restart(true)
    isKnown = true
  })
  size.observe(root)

  return {
    look,
    stop() {
      cancelAnimationFrame(frame)
      news.disconnect()
      size.disconnect()
      watcher.disconnect()
      ahead.disconnect()
      measure.kill()
      for (const stop of told.values()) stop()
      const rest = [...hidden, ...root.querySelectorAll(RISING)]
      gsap.killTweensOf(rest)
      gsap.set(rest, { clearProps: 'opacity,transform' })
    },
  }
}
