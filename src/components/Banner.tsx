import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Books } from './scenery/Books'
import { Campus } from './scenery/Campus'
import { Evening } from './scenery/Evening'
import { LetterBox } from './scenery/LetterBox'
import { Road } from './scenery/Road'
import { Tram } from './scenery/Tram'
import { SplitText } from './SplitText'
import { Container } from './ui/Container'

/** Each part of the public website has its own place in Kolkata and its own paint. */
const places = {
  books: { paint: 'painted-sun', Picture: Books },
  campus: { paint: 'painted-river', Picture: Campus },
  tram: { paint: 'painted-brick', Picture: Tram },
  letters: { paint: 'painted-river', Picture: LetterBox },
  river: { paint: 'night bg-[#123b63]', Picture: null },
  paper: { paint: 'daylight bg-paper', Picture: undefined },
}
export type Place = keyof typeof places

/** The painted top of a public page: a big title, and a picture that moves while one scrolls. */
export function Banner({
  place,
  title,
  back,
  actions,
  small = false,
  children,
}: {
  place: Place
  title: string
  back?: { to: string; label: string }
  actions?: ReactNode
  /** For the many pages of single courses, papers and universities, which have long names. */
  small?: boolean
  children?: ReactNode
}) {
  const { paint, Picture } = places[place]
  return (
    <div data-story="banner" className={`relative isolate overflow-clip print:bg-none ${paint}`}>
      <Container
        className={`relative z-10 ${small ? 'pt-6 pb-10 sm:pt-8 sm:pb-14' : `pt-10 sm:pt-16 ${place === 'paper' ? 'pb-10 sm:pb-16' : place === 'river' ? 'pb-60 sm:pb-72 lg:min-h-[max(33rem,40vw)]' : 'pb-52 sm:pb-64 lg:min-h-[max(27rem,33vw)] lg:pb-20'}`}`}
      >
        {back && (
          <Link
            to={back.to}
            className="mb-3 -ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-md pr-2 font-semibold underline-offset-4 hover:underline print:hidden"
          >
            <ChevronLeft aria-hidden="true" className="size-5" />
            {back.label}
          </Link>
        )}
        <h1
          className={
            small
              ? 'max-w-[22em] text-[length:clamp(1.85rem,3.7vw,3.4rem)] leading-[1.05] break-words'
              : 'max-w-[9em] text-[length:clamp(2.6rem,6.2vw,6rem)] leading-[0.98] tracking-[-0.03em]'
          }
        >
          <SplitText text={title} />
        </h1>
        {children && (
          <div
            className={`${small ? 'mt-3 max-w-3xl' : 'mt-6 max-w-[34rem] lg:max-w-[min(34rem,40vw)]'} text-lg leading-snug sm:text-xl`}
          >
            {children}
          </div>
        )}
        {actions && <div className="mt-6 flex flex-wrap gap-3 print:hidden">{actions}</div>}
      </Container>
      {!small && Picture === null && (
        <Evening className="absolute inset-x-0 bottom-0 -z-10 h-full max-lg:h-72" />
      )}
      {!small && Picture && (
        <Picture className="absolute right-[max(-2rem,-2vw)] bottom-6 h-44 w-auto max-w-none sm:h-56 lg:right-[3vw] lg:h-auto lg:w-[49vw] print:hidden" />
      )}
      {Picture !== null && place !== 'paper' && <Road className="print:hidden" />}
    </div>
  )
}
