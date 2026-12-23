import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { normaliseMaths } from '@/components/ui/Markdown'
import { Timer } from '@/features/student/AttemptPage'
import { browserStore } from './browserStore'
import { explain } from './data'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('maths in answers', () => {
  it('accepts the brackets that AI models like to write', () => {
    expect(normaliseMaths('So \\(x^2\\) and \\( y \\).')).toBe('So $x^2$ and $y$.')
    expect(normaliseMaths('Then \\[a+b\\] holds')).toBe('Then \n$$\na+b\n$$\n holds')
    expect(normaliseMaths('An open \\(x stays')).toBe('An open \\(x stays')
    expect(normaliseMaths('Code `\\(x\\)` stays')).toBe('Code `\\(x\\)` stays')
  })

  it('stays fast when a long text never closes them', () => {
    const text = '\\['.repeat(200_000)
    const start = performance.now()
    expect(normaliseMaths(text)).toBe(text)
    // The old pattern needed more than 40 seconds for this.
    expect(performance.now() - start).toBeLessThan(1000)
  })
})

describe('values kept in the browser', () => {
  it('are removed at logout, but choices about the device stay', () => {
    browserStore.set('answers-1', '{}')
    localStorage.setItem('theme', 'light')
    expect(browserStore.get('answers-1')).toBe('{}')
    browserStore.clear()
    expect(browserStore.get('answers-1')).toBeNull()
    expect(localStorage.getItem('theme')).toBe('light')
  })

  it('never break a page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    browserStore.set('answers-1', '{}')
    expect(browserStore.get('answers-1')).toBeNull()
  })
})

it('explains damaged links and limits in plain words', () => {
  expect(explain({ code: '22P02', message: 'invalid input syntax for type uuid' }).message).toMatch(
    /not found/,
  )
  expect(explain({ code: 'PGRST116', message: 'JSON object requested' }).message).toMatch(
    /not found/,
  )
  expect(explain({ code: 'PT429', message: 'Please wait.' }).message).toBe('Please wait.')
})

it('hands the quiz in once, when the time is over', () => {
  vi.useFakeTimers()
  const onEnd = vi.fn()
  render(<Timer deadline={Date.now() + 65_000} onEnd={onEnd} />)
  expect(screen.getByRole('timer')).toHaveTextContent('1:05 left')
  act(() => vi.advanceTimersByTime(60_000))
  expect(screen.getByRole('timer')).toHaveTextContent('0:05 left')
  expect(onEnd).not.toHaveBeenCalled()
  act(() => vi.advanceTimersByTime(10_000))
  expect(onEnd).toHaveBeenCalledTimes(1)
  expect(screen.getByRole('timer')).toHaveTextContent('Time is up')
})
