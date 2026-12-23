import { afterEach, expect, test, vi } from 'vitest'
import { isLeaked, passwordProblem, requireGoodPassword } from './password'

afterEach(() => vi.unstubAllGlobals())
/** The SHA-1 fingerprint of "Kolkata2026rain", worked out with a separate tool. */
const full = '7D9CD64246350965AAB3D66820D88F678C811B27'

test('weak passwords are refused with a reason', () => {
  expect(passwordProblem('Short1a')).toMatch(/10 characters/)
  expect(passwordProblem('alllowercase1')).toMatch(/capital/)
  expect(passwordProblem('NoNumbersHere')).toMatch(/number/)
  expect(passwordProblem(`Aa1${'অ'.repeat(30)}`)).toMatch(/72/)
  expect(passwordProblem('Kolkata2026rain')).toBeNull()
})

test('only the first five characters of the fingerprint leave the device', async () => {
  const fetched = vi.fn(async () => new Response(`${full.slice(5)}:12\r\n${'0'.repeat(35)}:0`))
  vi.stubGlobal('fetch', fetched)
  expect(await isLeaked('Kolkata2026rain')).toBe(true)
  expect(fetched).toHaveBeenCalledWith(
    `https://api.pwnedpasswords.com/range/${full.slice(0, 5)}`,
    expect.anything(),
  )
  await expect(requireGoodPassword('Kolkata2026rain')).rejects.toThrow(/data leak/)
})

test('padding rows with a count of zero are not leaks, and an outage does not block people', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(`${full.slice(5)}:0`)),
  )
  expect(await isLeaked('Kolkata2026rain')).toBe(false)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Promise.reject(new TypeError('offline'))),
  )
  await expect(requireGoodPassword('Kolkata2026rain')).resolves.toBeUndefined()
})
