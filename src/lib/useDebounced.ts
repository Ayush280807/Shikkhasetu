import { useEffect, useState } from 'react'

/** The value after typing has stopped for a moment, so that not every key asks the server. */
export function useDebounced<T>(value: T, wait = 300) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}
