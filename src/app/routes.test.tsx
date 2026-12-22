import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { navigation } from '@/components/layout/navigation'
import { phases } from '@/features/roadmap/roadmap'
import { RouteError } from './RouteError'
import { routes } from './routes'

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(() => vi.restoreAllMocks())

it('shows the landing page', async () => {
  open('/')
  expect(
    await screen.findByRole('heading', { level: 1, name: /teacher who never gives up/ }),
  ).toBeVisible()
  expect(document.title).toBe('A teacher who never gives up | ShikkhaSetu')
})

it('shows every phase on the roadmap', async () => {
  open('/roadmap')
  await screen.findByRole('heading', { level: 1, name: 'Roadmap' })
  for (const phase of phases) {
    expect(screen.getByRole('heading', { level: 2, name: phase.title })).toBeVisible()
  }
})

it('shows a helpful page for unknown addresses', async () => {
  const router = open('/no-such-page')
  await userEvent.click(await screen.findByRole('link', { name: 'Go to the home page' }))
  expect(router.state.location.pathname).toBe('/')
})

it('has a section on the landing page for every # link in the navigation', async () => {
  open('/')
  await screen.findByRole('heading', { level: 1 })
  for (const { to } of navigation) {
    const id = to.split('#')[1]
    if (id) expect(document.getElementById(id), to).not.toBeNull()
  }
})

it('opens the mobile menu, closes it with Escape, and closes it after navigating', async () => {
  const router = open('/')
  const toggle = await screen.findByRole('button', { name: 'Open menu' })
  await userEvent.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')

  await userEvent.keyboard('{Escape}')
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(toggle).toHaveFocus()

  await userEvent.click(toggle)
  const menu = screen.getByRole('navigation', { name: 'Mobile' })
  await userEvent.click(within(menu).getByRole('link', { name: 'Roadmap' }))
  await screen.findByRole('heading', { level: 1, name: 'Roadmap' })
  expect(router.state.location.pathname).toBe('/roadmap')
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('main')).toHaveFocus()
})

it('shows a recovery page instead of a blank screen when a page crashes', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  function Broken(): never {
    throw new Error('test crash')
  }
  const router = createMemoryRouter([
    { path: '/', element: <Broken />, errorElement: <RouteError /> },
  ])
  render(<RouterProvider router={router} />)
  expect(await screen.findByRole('button', { name: 'Reload page' })).toBeVisible()
})
