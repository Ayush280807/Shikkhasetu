import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'
import { usePageTitle } from '@/lib/usePageTitle'

export function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <Container className="py-20 sm:py-28">
      <h1 className="text-4xl font-extrabold sm:text-5xl">This page doesn’t exist</h1>
      <p className="mt-4 max-w-prose text-lg text-slate">
        The link may be old or mistyped. The home page has links to everything available so far.
      </p>
      <ButtonLink to="/" className="mt-8">
        Go to the home page
      </ButtonLink>
    </Container>
  )
}
