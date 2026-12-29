import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { AuthContext } from './auth'
import { RegisterPage } from './AuthPages'

const signUp = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase', () => ({ db: () => ({ auth: { signUp } }), isConfigured: true }))
vi.mock('@/lib/platform', () => ({ usePlatform: () => ({ data: undefined }) }))
vi.mock('./password', async (original) => ({
  ...(await original<typeof import('./password')>()),
  requireGoodPassword: async () => {},
}))

afterEach(() => vi.unstubAllGlobals())

/** Registers with an address, and returns what the page says afterwards. */
async function register(identities: object[]) {
  vi.stubGlobal('fetch', async () => Response.json({ external: { google: false } }))
  // With email confirmation, Supabase gives no error for a known address. Only this list is empty.
  signUp.mockResolvedValueOnce({
    data: { session: null, user: { id: 'made-up', identities } },
    error: null,
  })
  const page = render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext value={{ status: 'signedOut', me: null }}>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </AuthContext>
    </QueryClientProvider>,
  )
  await userEvent.type(screen.getByLabelText('Name'), 'Rina')
  await userEvent.type(screen.getByLabelText('Email'), 'rina@example.test')
  await userEvent.type(screen.getByLabelText('Password'), 'Long-enough-1')
  await userEvent.click(screen.getByRole('checkbox'))
  await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() =>
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Check your email'),
  )
  const text = page.container.textContent
  page.unmount()
  return text
}

it('says the same after registering, whether the address already has an account or not', async () => {
  const unknown = await register([{ id: '1' }])
  expect(await register([])).toBe(unknown)
  expect(unknown).toContain('An address that already has an account gets no new link.')
})
