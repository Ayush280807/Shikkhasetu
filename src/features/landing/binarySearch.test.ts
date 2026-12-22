import { describe, expect, it } from 'vitest'
import { binarySearchSteps } from './binarySearch'

const values = [3, 8, 12, 19, 27, 34, 41, 56, 63]

describe('binarySearchSteps', () => {
  it.each(values)('finds %i within four checks', (target) => {
    const steps = binarySearchSteps(values, target)
    const last = steps.at(-1)!
    expect(last.outcome).toBe('found')
    expect(values[last.mid]).toBe(target)
    expect(steps.length).toBeLessThanOrEqual(4)
  })

  it('records the exact path to 34', () => {
    expect(binarySearchSteps(values, 34)).toEqual([
      { low: 0, high: 8, mid: 4, outcome: 'go-right' },
      { low: 5, high: 8, mid: 6, outcome: 'go-left' },
      { low: 5, high: 5, mid: 5, outcome: 'found' },
    ])
  })

  it.each([1, 20, 99])('stops without claiming to find %i, which is not in the list', (target) => {
    const steps = binarySearchSteps(values, target)
    expect(steps.some((step) => step.outcome === 'found')).toBe(false)
  })

  it('handles an empty list', () => {
    expect(binarySearchSteps([], 5)).toEqual([])
  })
})
