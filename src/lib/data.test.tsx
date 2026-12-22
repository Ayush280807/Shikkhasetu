import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { explain, useAction } from './data'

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

it('never shows raw database errors', () => {
  const raw = 'duplicate key value violates unique constraint "x_pkey"'
  expect(explain({ code: '23505', message: raw }).message).toBe('This already exists.')
  expect(
    explain({ code: '42501', message: 'new row violates row-level security policy' }).message,
  ).toBe('You do not have permission to do this.')
  expect(explain({ code: '22023', message: 'Enter your name.' }).message).toBe('Enter your name.')
})
