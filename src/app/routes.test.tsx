import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, type RouteObject, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { navigation } from '@/components/layout/navigation'
import { RequireUser } from '@/features/auth/RequireUser'
import { Providers } from './Providers'
import { RouteError } from './RouteError'
import { routes } from './routes'

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  )
  return router
}

afterEach(() => vi.restoreAllMocks())

it('shows the landing page', async () => {
  open('/')
  expect(
    await screen.findByRole('heading', { level: 1, name: /teacher who never gives up/ }),
  ).toBeVisible()
  expect(document.title).toBe('AI tutor for college students in West Bengal | ShikkhaSetu')
})

it.each([
  ['/about', 'About'],
  ['/features', 'Features'],
  ['/contact', 'Contact'],
  ['/universities', 'Universities of West Bengal'],
  ['/privacy', 'Privacy policy'],
  ['/terms', 'Terms'],
  ['/login', 'Log in'],
  ['/register', 'Create your account'],
  ['/forgot-password', 'Reset your password'],
])('opens %s', async (path, title) => {
  open(path)
  expect(await screen.findByRole('heading', { level: 1, name: title })).toBeVisible()
})

it.each(['/app', '/teach', '/admin/users', '/onboarding'])(
  'sends visitors from %s to the log-in page and remembers where they were going',
  async (path) => {
    const router = open(path)
    await screen.findByRole('heading', { level: 1, name: 'Log in' })
    expect(router.state.location.pathname + router.state.location.search).toBe(
      `/login?next=${encodeURIComponent(path)}`,
    )
  },
)

it('has a guard in front of every page of the study area, for teachers and in the control panel', () => {
  type Guard = { role?: string }
  const found: Record<string, Guard[]> = {}
  function walk(list: RouteObject[], guards: Guard[]) {
    for (const route of list) {
      const element = route.element as { type?: unknown; props?: Guard } | undefined
      const now = element?.type === RequireUser ? [...guards, element.props!] : guards
      if (route.path) found[route.path] = now
      walk(route.children ?? [], now)
    }
  }
  walk(routes, [])
  const inside = Object.entries(found).filter(([path]) =>
    /^\/(app|teach|admin|onboarding)(\/|$)/.test(path),
  )
  expect(inside.length).toBeGreaterThan(50)
  for (const [path, guards] of inside) {
    expect(guards.length, path).toBeGreaterThan(0)
    const roles = guards.map(({ role }) => role)
    if (path.startsWith('/teach')) expect(roles, path).toContain('teacher')
    if (path.startsWith('/admin'))
      expect(
        roles.some((role) => role === 'reviewer' || role === 'admin' || role === 'owner'),
        path,
      ).toBe(true)
  }
})

it('says plainly that accounts are not open when no database is connected', async () => {
  open('/register')
  expect(await screen.findByText(/Accounts are not open yet/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Create account' })).not.toBeInTheDocument()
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
  await userEvent.click(within(menu).getByRole('link', { name: 'Log in' }))
  await screen.findByRole('heading', { level: 1, name: 'Log in' })
  expect(router.state.location.pathname).toBe('/login')
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  // The focus moves just after the new page was drawn.
  await waitFor(() => expect(screen.getByRole('main')).toHaveFocus())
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
