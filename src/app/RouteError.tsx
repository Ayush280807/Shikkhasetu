import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import { Container } from '@/components/ui/Container'
import { usePageTitle } from '@/lib/usePageTitle'

/** Shown if a page crashes or its code fails to download, instead of a blank screen. */
export function RouteError() {
  const error = useRouteError()
  usePageTitle('Something went wrong')

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main>
      <Container className="py-20 sm:py-28">
        <h1 className="text-4xl font-extrabold">This page didn’t load</h1>
        <p className="mt-4 max-w-prose text-lg text-slate">
          Check your internet connection, then reload. If it keeps happening, go back to the home
          page.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-12 cursor-pointer rounded-lg bg-navy px-5 font-semibold text-white transition-colors hover:bg-navy-deep"
          >
            Reload page
          </button>
          <a href="/" className="font-semibold text-teal-deep underline underline-offset-4">
            Go to the home page
          </a>
        </div>
      </Container>
    </main>
  )
}
