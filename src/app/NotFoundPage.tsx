import { Head } from '@/components/Head'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'

export function NotFoundPage() {
  return (
    <Container className="py-16 sm:py-24">
      <Head title="Page not found" hidden />
      <MissingSpan />
      <h1 className="mt-10 text-4xl font-extrabold sm:text-5xl">This page doesn’t exist</h1>
      <p className="mt-4 max-w-prose text-lg text-muted">
        The link may be old or mistyped. The home page has links to everything available so far.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink to="/">Go to the home page</ButtonLink>
        <ButtonLink to="/important-questions" variant="secondary">
          Find a paper
        </ButtonLink>
      </div>
    </Container>
  )
}

/** The bridge of the logo with one part missing. */
function MissingSpan() {
  return (
    <svg
      viewBox="0 0 560 104"
      fill="none"
      strokeWidth="6"
      strokeLinecap="round"
      aria-hidden="true"
      className="w-full max-w-xl"
    >
      <path
        d="M3 16H190M370 16H557M10 101a42 42 0 0 1 84 0M102 101a42 42 0 0 1 84 0M374 101a42 42 0 0 1 84 0M466 101a42 42 0 0 1 84 0"
        className="stroke-edge"
      />
      <path d="M212 16H352" strokeDasharray="1 22.2" className="stroke-sun-ink" />
    </svg>
  )
}
