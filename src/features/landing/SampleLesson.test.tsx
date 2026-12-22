import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { SampleLesson } from './SampleLesson'

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('gives a hint after a wrong choice, then continues after the right one', async () => {
  render(<SampleLesson />)
  expect(screen.getByText(/middle number is 27/)).toBeVisible()

  await press('Left half')
  expect(screen.getByText(/Not quite. 34 is bigger than 27/)).toBeVisible()

  await press('Right half')
  expect(screen.getByText(/middle number is 41/)).toBeVisible()

  await press('Left half')
  expect(screen.getByText(/Found 34 in 3 checks/)).toBeVisible()

  await press('Start again')
  expect(screen.getByText(/middle number is 27/)).toBeVisible()
})

it('starts over when another number is picked', async () => {
  render(<SampleLesson />)
  await press('Right half')
  await press('27')
  expect(screen.getByRole('button', { name: '27' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText(/Found 27 in 1 check\./)).toBeVisible()
})

it('switches language without losing progress, and marks the language for screen readers', async () => {
  render(<SampleLesson />)
  await press('Right half')

  await userEvent.click(screen.getByRole('radio', { name: 'বাংলা' }))
  expect(screen.getByText(/মাঝখানের সংখ্যা 41/).closest('[lang]')).toHaveAttribute('lang', 'bn')

  await userEvent.click(screen.getByRole('radio', { name: 'हिन्दी' }))
  expect(screen.getByText(/बीच की संख्या 41/).closest('[lang]')).toHaveAttribute('lang', 'hi')
})

it('says that it is a pre-written sample and not the AI tutor', () => {
  render(<SampleLesson />)
  expect(screen.getByText(/pre-written sample/)).toBeVisible()
})
