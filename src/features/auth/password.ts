import { UserError } from '@/lib/data'

/** The same rules as in supabase/config.toml. The server applies them too. */
export const passwordRule =
  'At least 10 characters, with a capital letter, a small letter and a number.'

export const passwordParts = [
  { text: '10 characters', isIn: (password: string) => password.length >= 10 },
  { text: 'a capital letter', isIn: (password: string) => /[A-Z]/.test(password) },
  { text: 'a small letter', isIn: (password: string) => /[a-z]/.test(password) },
  { text: 'a number', isIn: (password: string) => /\d/.test(password) },
]

export function passwordProblem(password: string) {
  if (password.length < 10) return 'Use at least 10 characters.'
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password))
    return 'Use at least one capital letter, one small letter and one number.'
  if (new TextEncoder().encode(password).length > 72) return 'Use a password under 72 characters.'
  return null
}

/**
 * Looks the password up in the public Have I Been Pwned list of leaked passwords. Only the
 * first five characters of a one-way fingerprint are sent, so the list never learns the
 * password. If the list cannot be reached, the check is skipped.
 */
export async function isLeaked(password: string) {
  try {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
    const fingerprint = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
    const response = await fetch(
      `https://api.pwnedpasswords.com/range/${fingerprint.slice(0, 5)}`,
      { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(4000) },
    )
    if (!response.ok) return false
    return (await response.text()).split(/\r?\n/).some((line) => {
      const [rest, times] = line.split(':')
      return rest === fingerprint.slice(5) && Number(times) > 0
    })
  } catch {
    return false
  }
}

/** Stops a weak or leaked password before it is sent to the sign-in service. */
export async function requireGoodPassword(password: string) {
  const problem = passwordProblem(password)
  if (problem) throw new UserError(problem, 'weak_password')
  if (await isLeaked(password))
    throw new UserError(
      'This password has appeared in a data leak on another website, so it is easy to guess. Choose a different one.',
      'leaked_password',
    )
}
