export type SearchStep = {
  /** First and last positions still being searched. */
  low: number
  high: number
  mid: number
  outcome: 'found' | 'go-left' | 'go-right'
}

/** Runs binary search on an ascending list and records every step it takes. */
export function binarySearchSteps(values: readonly number[], target: number): SearchStep[] {
  const steps: SearchStep[] = []
  let low = 0
  let high = values.length - 1

  while (low <= high) {
    const mid = Math.floor((low + high) / 2)
    const value = values[mid]!
    if (value === target) {
      steps.push({ low, high, mid, outcome: 'found' })
      break
    }
    if (value < target) {
      steps.push({ low, high, mid, outcome: 'go-right' })
      low = mid + 1
    } else {
      steps.push({ low, high, mid, outcome: 'go-left' })
      high = mid - 1
    }
  }
  return steps
}
