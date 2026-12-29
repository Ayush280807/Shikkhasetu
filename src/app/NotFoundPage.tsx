import { Head } from '@/components/Head'
import { Taxi } from '@/components/scenery/Taxi'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'

export function NotFoundPage() {
  return (
    <div className="overflow-clip night bg-[#123b63]">
      <Head title="Page not found" hidden />
      <Container className="pt-12 pb-16 sm:pt-20">
        <h1 className="max-w-[9em] text-[length:clamp(2.6rem,6.2vw,6rem)] leading-[0.98] tracking-[-0.03em]">
          This page doesn’t exist
        </h1>
        <p className="mt-6 max-w-[34rem] text-lg leading-snug sm:text-xl">
          The link may be old or mistyped. The home page has links to everything available so far.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink to="/">Go to the home page</ButtonLink>
          <ButtonLink to="/important-questions" variant="secondary">
            Find a paper
          </ButtonLink>
        </div>
      </Container>
      <MissingSpan />
    </div>
  )
}

/** A bridge with one part missing. The taxi stops in time. */
function MissingSpan() {
  return (
    <div aria-hidden="true" className="relative h-56 sm:h-72">
      <div className="absolute inset-x-0 bottom-0 h-24 bg-river sm:h-32" />
      {['left-0 w-[58%] [--from:270deg]', 'right-0 w-[18%] [--from:90deg]'].map((side) => (
        <div key={side} className={`absolute top-24 bottom-0 sm:top-32 ${side}`}>
          <div className="h-7 border-t-4 border-paper bg-[#0a2338]" />
          <div className="h-full bg-[repeating-linear-gradient(var(--from),transparent_0_4rem,#c4d3df_4rem_5rem)]" />
        </div>
      ))}
      <Taxi className="absolute top-7 left-[58%] drive-in w-40 -translate-x-[108%] sm:top-8 sm:w-56" />
    </div>
  )
}
