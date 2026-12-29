import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { backend, explain, load, useAction } from './data'

const auth = vi.hoisted(() => ({ getSession: vi.fn(), refreshSession: vi.fn(), signOut: vi.fn() }))
vi.mock('./supabase', () => ({ db: () => ({ auth }) }))

it('shows a saved item even when the list was still loading', async () => {
  const saved: string[] = []
  const waiting: (() => void)[] = []
  function List() {
    const list = useQuery({
      queryKey: ['items'],
      queryFn: () => {
        const found = [...saved]
        return new Promise<string[]>((done) => waiting.push(() => done(found)))
      },
    })
    const add = useAction(async () => void saved.push('New item'))
    return (
      <>
        <button onClick={() => add.mutate()}>Add</button>
        {list.data?.join() ?? 'Loading'}
      </>
    )
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <List />
    </QueryClientProvider>,
  )
  await userEvent.click(screen.getByRole('button'))
  // The first request answers last, with the old list.
  await expect.poll(() => waiting.length).toBe(2)
  waiting[1]!()
  waiting[0]!()
  expect(await screen.findByText('New item')).toBeVisible()
})

it('asks the backend again when only the session was too old', async () => {
  const session = (access_token: string | null, status?: number) => ({
    data: { session: access_token && { access_token } },
    error: status === undefined ? null : { status },
  })
  const used: (string | null)[] = []
  vi.stubGlobal('fetch', async (_: string, { headers }: RequestInit) => {
    used.push(new Headers(headers).get('Authorization'))
    return used.at(-1) === 'Bearer new'
      ? Response.json({ ok: true })
      : Response.json({ message: 'Please sign in again.' }, { status: 401 })
  })
  auth.getSession.mockResolvedValue(session('old'))
  auth.refreshSession.mockResolvedValueOnce(session('new'))
  expect(await backend('assist', {})).toEqual({ ok: true })
  expect(used).toEqual(['Bearer old', 'Bearer new'])
  // Without a connection nobody knows, so the person stays logged in.
  auth.refreshSession.mockResolvedValueOnce(session(null, 0))
  await expect(backend('assist', {})).rejects.toThrow('Please sign in again.')
  expect(auth.signOut).not.toHaveBeenCalled()
  // A session that was ended somewhere else has no successor.
  auth.refreshSession.mockResolvedValueOnce(session(null, 400))
  await expect(backend('assist', {})).rejects.toThrow('Please sign in again.')
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  expect(used).toHaveLength(4)
  vi.unstubAllGlobals()
})

it('never shows raw database errors', () => {
  const raw = 'duplicate key value violates unique constraint "x_pkey"'
  expect(explain({ code: '23505', message: raw }).message).toBe('This already exists.')
  expect(
    explain({ code: '42501', message: 'new row violates row-level security policy' }).message,
  ).toBe('You do not have permission to do this.')
  expect(explain({ code: '22023', message: 'Enter your name.' }).message).toBe('Enter your name.')
})

it('logs out when the database says that the login was ended somewhere else', async () => {
  auth.signOut.mockClear()
  const refused = Promise.resolve({ data: null, error: { code: 'PT401', message: 'It ended.' } })
  auth.refreshSession.mockResolvedValueOnce({ data: { session: null }, error: { status: 400 } })
  await expect(load(refused)).rejects.toThrow('It ended.')
  await expect.poll(() => auth.signOut.mock.calls).toEqual([[{ scope: 'local' }]])
  // Without a connection nobody knows, so the person stays logged in.
  auth.signOut.mockClear()
  auth.refreshSession.mockResolvedValueOnce({ data: { session: null }, error: { status: 0 } })
  await expect(load(refused)).rejects.toThrow('It ended.')
  await new Promise((done) => setTimeout(done, 20))
  expect(auth.signOut).not.toHaveBeenCalled()
})
