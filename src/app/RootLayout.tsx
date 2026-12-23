import { useEffect, useRef } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'

/** The frame around every page: skip link, header, page content, footer. */
export function RootLayout() {
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const previousPath = useRef(pathname)

  // After moving to a new page, put keyboard and screen-reader focus on its content.
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  return (
    <div className="flex min-h-dvh flex-col [--page-width:72rem]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-action px-4 py-2 font-semibold text-on-action focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Header />
      {/* While something loads, the footer waits below the screen, so that nothing jumps. */}
      <main id="main" ref={main} tabIndex={-1} className="flex-1 has-data-loading:min-h-dvh">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  )
}
