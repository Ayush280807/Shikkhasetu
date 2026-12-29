import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** The height of the header, which stays above the stage. */
const HEADER = 64
/** How far one scrolls for one second of the timeline, in hundredths of the screen. */
const PACE = { wide: 72, narrow: 58 }

/**
 * The drive over the bridge (features/landing/Crossing.tsx). Everything hangs on one timeline that
 * follows the scroll bar: the camera, the taxi, the sky and the lamps. It stands still where there
 * is something to read. Returns a function that turns the drive back into the poster.
 */
export function crossTheBridge(section: HTMLElement) {
  const parts = <T extends Element = HTMLElement>(name: string) => [
    ...section.querySelectorAll<T>(`[data-part=${name}]`),
  ]
  const [stage] = section.children as unknown as HTMLElement[]
  const [hero, marker, how, taxi] = ['hero', 'marker', 'how', 'taxi'].map((n) => parts(n)[0]!)
  const signs = parts('sign')
  const place = section.getBoundingClientRect()
  const isPast = place.bottom < HEADER * 2
  const wantsSigns = window.location.hash === '#how'
  const wide = window.matchMedia('(min-width: 48rem)')
  // The words of the poster have to end above the taxi, and on a computer, where they stand beside
  // it, above the road. Otherwise it stays a poster. The signs need some height as well.
  const words = hero!.lastElementChild!.getBoundingClientRect().bottom - place.top
  const { top, bottom } = taxi!.getBoundingClientRect()
  const ground = parts('near')[0]!.getBoundingClientRect().bottom
  const free = window.innerHeight - HEADER - (wide.matches ? ground - bottom : ground - top - 28)
  const isLow = window.innerHeight < (wide.matches ? 540 : 510) || words > free
  // Nobody who already reads the signs is thrown off the page.
  if (isLow || (place.top < 0 && !isPast && !wantsSigns)) return () => {}

  // Everything is measured at once. Asking in between makes a slow phone lay out the page again.
  const size = { width: 0, taxi: 0, wheel: 0, cameras: [] as number[] }
  function measure() {
    size.width = stage!.clientWidth
    size.taxi = taxi!.offsetLeft
    size.wheel = Math.PI * taxi!.offsetWidth * 0.142
    // The camera stands so that a sign is beside the taxi, or above it on a phone.
    const cameras = signs.map((sign) => sign.offsetLeft - (wide.matches ? size.width * 0.44 : 16))
    size.cameras = [...cameras, cameras.at(-1)! + size.width * 0.95]
  }
  const stops = [...signs, null].map((_, i) => () => size.cameras[i]!)
  const parked = () => size.width * (wide.matches ? 0.07 : 0.05) - size.taxi
  const turns = (distance: number) => (distance / size.wheel) * 360

  const oldHeight = section.offsetHeight
  const oldPlace = window.scrollY
  section.dataset.playing = ''
  measure()

  const context = gsap.context(() => {
    const drive = gsap.timeline({ defaults: { ease: 'sine.inOut' }, paused: true })
    let time = 0.3
    const labels: number[] = []
    stops.forEach((camera, i) => {
      const isLast = i === signs.length
      const takes = i === 0 || isLast ? 1.3 : 1.1
      const from = () => (i ? stops[i - 1]!() : 0)
      drive
        .to(parts('near'), { x: () => -camera(), duration: takes }, time)
        .to(parts('far'), { x: () => -camera() * 0.2, duration: takes }, time)
        .to(parts('boat'), { x: () => -camera() * 0.42, duration: takes }, time)
        .to(
          parts('wheel'),
          {
            rotation: () => turns(camera() + (isLast ? size.width : 0)),
            transformOrigin: '50% 50%',
            duration: takes,
          },
          time,
        )
        // The taxi leans back when it leaves and forward when it stops.
        .to(parts('body'), { rotation: -2.2, transformOrigin: '30% 100%', duration: 0.2 }, time)
        .to(parts('body'), { rotation: 1.6, duration: 0.3 }, time + takes - 0.45)
        .to(parts('body'), { rotation: 0, duration: 0.15 }, time + takes - 0.12)
      if (i === 0) {
        drive
          .to(hero!, { x: () => -(camera() - from()), duration: takes }, time)
          .to(taxi!, { x: parked, duration: takes }, time)
          .to(parts('sunset'), { yPercent: 112, duration: takes + 0.7, ease: 'sine.in' }, time)
          .from(parts('caption'), { autoAlpha: 0, y: 40, duration: 0.35 }, time + takes - 0.45)
      }
      if (i === 1) {
        drive
          .to(parts('night'), { opacity: 1, duration: takes }, time - 0.1)
          .to(parts('glow'), { opacity: 1, duration: 0.5 }, time + 0.3)
      }
      if (isLast) {
        drive
          .to(taxi!, { x: () => size.width * 1.05 - size.taxi, duration: takes + 0.3 }, time)
          .to(parts('caption'), { autoAlpha: 0, y: -40, duration: 0.3 }, time)
          .to(parts('dawn'), { opacity: 1, duration: takes }, time - 0.35)
          .to(parts('night'), { opacity: 0, duration: takes }, time - 0.35)
          .to(parts('glow'), { opacity: 0, duration: 0.5 }, time + 0.1)
          .fromTo(
            parts('sunrise'),
            { opacity: 0, yPercent: 60 },
            { opacity: 1, yPercent: 0, duration: takes + 0.1, ease: 'sine.out' },
            time,
          )
          .fromTo(
            parts('arrival'),
            { autoAlpha: 0, y: 70 },
            { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' },
            time + takes - 0.45,
          )
      }
      time += takes
      labels.push(time)
      if (isLast) return void (time += 0.45)
      drive.from(
        signs[i]!.querySelector('[data-part=ask]'),
        { scale: 0, rotation: -8, autoAlpha: 0, duration: 0.28, ease: 'back.out(1.8)' },
        time - 0.12,
      )
      time += 0.65
    })
    drive.set({}, {}, time)
    section.style.setProperty('--way', `${time * PACE[wide.matches ? 'wide' : 'narrow']}svh`)

    ScrollTrigger.create({
      trigger: section,
      start: `top ${HEADER}`,
      end: 'bottom bottom',
      animation: drive,
      scrub: 0.5,
      invalidateOnRefresh: true,
      onRefreshInit: measure,
      onRefresh: ({ start, end }) => {
        // Links to the signs stop at the first one. The browser leaves 5.5rem free above a target.
        const way = (label: number) => ((end - start) * label) / time
        marker!.style.top = `${way(labels[0]! + 0.25) + 88 - HEADER}px`
        marker!.style.height = `${way(labels[signs.length - 1]! - labels[0]!)}px`
      },
    })
  }, section)

  how!.removeAttribute('id')
  marker!.id = 'how'
  window.dispatchEvent(new Event('sections'))
  if (wantsSigns && place.top < 0) marker!.scrollIntoView()
  else if (oldPlace > 0) {
    // After a reload the browser remembers the place in the long page, otherwise in the short one.
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    const isBack = visit?.type !== 'navigate'
    window.scrollTo(0, oldPlace + (isPast && !isBack ? section.offsetHeight - oldHeight : 0))
  }

  // Someone who tabs back to the buttons of the poster has to see them.
  const showHero = () => {
    if (section.getBoundingClientRect().top < -HEADER)
      window.scrollTo(0, section.offsetTop - HEADER)
  }
  hero!.addEventListener('focusin', showHero)

  return () => {
    hero!.removeEventListener('focusin', showHero)
    context.revert()
    delete section.dataset.playing
    section.style.removeProperty('--way')
    marker!.removeAttribute('id')
    how!.id = 'how'
    window.dispatchEvent(new Event('sections'))
  }
}
