import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Head } from '@/components/Head'
import { Button } from '@/components/ui/Button'
import { Container } from '@/components/ui/Container'

/** Shown if a page crashes or its code fails to download, instead of a blank screen. */
export function RouteError() {
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main>
      <Head title="Something went wrong" />
      <Container className="py-20 sm:py-28">
        <h1 className="text-4xl font-extrabold">This page didn’t load</h1>
        <p className="mt-4 max-w-prose text-lg text-muted">
          Check your internet connection, then reload. If it keeps happening, go back to the home
          page.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Button onClick={() => window.location.reload()}>Reload page</Button>
          <a href="/" className="text-link">
            Go to the home page
          </a>
        </div>
      </Container>
    </main>
  )
}
