import { gsap } from 'gsap'

/** The parts of a scene by their name. */
const partsOf = (scene: Element) => (name: string) => scene.querySelectorAll(`[data-part=${name}]`)
const isBelow = (element: Element) => element.getBoundingClientRect().top > window.innerHeight * 0.9
/** A timeline that follows the scroll bar while an element is on the screen. */
const follow = (trigger: Element, start: string, end: string) =>
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger, start, end, scrub: 0.6, invalidateOnRefresh: true },
  })
/** A timeline that plays once, as soon as an element is on the screen. */
const once = (trigger: Element, start = 'clamp(top 78%)') =>
  gsap.timeline({
    defaults: { ease: 'power2.out' },
    scrollTrigger: { trigger, start, once: true },
  })

type Scene = (element: HTMLElement) => undefined
export const scenes: Record<string, Scene> = {
  /** The picture at the top of a page: things drive, sail or slide on while it scrolls away. */
  banner(banner) {
    const part = partsOf(banner)
    const away = follow(banner, 'top 64', 'bottom top')
    const width = () => banner.offsetWidth
    if (part('drive').length) away.to(part('drive'), { x: () => width() * 0.5 }, 0)
    if (part('wheel').length)
      away.to(part('wheel'), { rotation: 900, transformOrigin: '50% 50%' }, 0)
    if (part('sail').length) away.to(part('sail'), { x: () => width() * -0.16 }, 0)
    part('slide').forEach((element, i) => {
      away.to(element, { y: 24 + ((i * 7) % 5) * 26 }, 0)
    })
  },

  /** The board of courses: each line is ruled in yellow from left to right. */
  board(board) {
    if (!isBelow(board)) return
    for (const line of partsOf(board)('rule'))
      gsap.from(line, {
        scaleX: 0,
        transformOrigin: '0 50%',
        duration: 1.1,
        ease: 'power3.inOut',
        scrollTrigger: { trigger: line, start: 'clamp(top 92%)', once: true },
      })
  },

  /** Rubber stamps: each one comes down on the paper, and the paper gives way a little. */
  stamps(paper) {
    if (!isBelow(paper)) return
    for (const stamp of partsOf(paper)('stamp'))
      gsap
        .timeline({ scrollTrigger: { trigger: stamp, start: 'clamp(top 80%)', once: true } })
        .from(stamp, { scale: 2.6, opacity: 0, rotation: 14, duration: 0.32, ease: 'power4.in' })
        .fromTo(paper, { y: 5 }, { y: 0, duration: 0.35, ease: 'elastic.out(1.2, 0.4)' })
  },

  /** A teacher's red pen: strikes out, writes above, and ticks, as far as someone has scrolled. */
  pen(sheet) {
    const strokes = partsOf(sheet)('stroke')
    const write = follow(sheet, 'top 72%', 'top 22%')
    strokes.forEach((stroke, i) => {
      write.fromTo(
        stroke,
        { strokeDasharray: 1, strokeDashoffset: 1.02 },
        { strokeDashoffset: 0, duration: 1 },
        i * 0.8,
      )
    })
    if (partsOf(sheet)('note').length)
      write.from(partsOf(sheet)('note'), { opacity: 0, x: -14, duration: 0.6, stagger: 1 }, 0.9)
  },

  /** The numbers of the sample lesson are dealt like cards. */
  deal(board) {
    if (!isBelow(board)) return
    once(board, 'clamp(top 72%)').from(partsOf(board)('card'), {
      y: 90,
      rotation: 18,
      opacity: 0,
      duration: 0.65,
      ease: 'back.out(1.5)',
      stagger: 0.06,
      clearProps: 'all',
    })
  },

  /** The end of the home page: the taxi comes home over the bridge, and the lamps go on. */
  evening(scene) {
    const part = partsOf(scene)
    const width = () => scene.offsetWidth
    follow(scene, 'top bottom', 'bottom bottom')
      .fromTo(part('drive'), { x: () => width() * -0.75 }, { x: 0, ease: 'power1.out' }, 0)
      .fromTo(
        part('wheel'),
        { rotation: -1300 },
        { rotation: 0, transformOrigin: '50% 50%', ease: 'power1.out' },
        0,
      )
      .from(part('sail'), { x: () => width() * 0.14 }, 0)
    if (isBelow(scene))
      once(scene, 'clamp(top 60%)').from(part('light'), {
        opacity: 0,
        duration: 0.4,
        stagger: 0.07,
      })
  },
}
