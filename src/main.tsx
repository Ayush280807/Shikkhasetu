import '@fontsource-variable/inter'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/noto-sans-bengali'
import '@fontsource-variable/noto-sans-devanagari'
import '@/styles/index.css'

import { hydrate } from '@tanstack/react-query'
import { startTransition, StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { createBrowserRouter, matchRoutes, RouterProvider } from 'react-router'
import { createQueries, Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { prepareRichText } from '@/components/ui/RichText'
import { setArrivedFinished } from '@/lib/entrance'
import { pageMark } from '@/lib/pageMark'
import { reloadAfterUpdate } from '@/lib/reloadOnce'

/** Downloads the code of the page that is open, so that the first drawing is complete. */
async function loadFirstPage() {
  const matches = matchRoutes(routes, window.location) ?? []
  await Promise.all(
    matches.map(async ({ route }) => {
      if (typeof route.lazy !== 'function') return
      Object.assign(route, await route.lazy(), { lazy: undefined })
    }),
  )
  return matches.at(-1)?.route.path === '*' ? '*' : window.location.pathname
}

async function start() {
  const root = document.getElementById('root')
  if (!root) throw new Error('Missing #root element in index.html')
  // If the code cannot be downloaded, the router tries again and then shows its error page.
  const page = await loadFirstPage().catch(() => null)
  const queries = createQueries()
  const data = document.getElementById('page-data')?.textContent
  if (data) hydrate(queries, JSON.parse(data))
  const router = createBrowserRouter(routes)
  const app = (
    <StrictMode>
      <Providers data={queries}>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>
  )
  // The build wrote public pages as finished HTML (see prerender.tsx). React takes over such a
  // page when it is the one that is open. Everything else is drawn from the start.
  const finished = page !== null && !window.location.search && root.dataset.page === pageMark(page)
  if (!finished) return void createRoot(root).render(app)
  if (root.querySelector('[data-renderer]')) await prepareRichText()
  setArrivedFinished(true)
  const leave = router.subscribe(({ location }) => {
    if (location.pathname === page) return
    setArrivedFinished(false)
    leave()
  })
  // As a transition this happens in small steps, and taps are answered in between.
  startTransition(() => void hydrateRoot(root, app))
}

reloadAfterUpdate()
void start()
