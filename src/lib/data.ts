import { useMutation, useQueryClient } from '@tanstack/react-query'
import { db } from './supabase'

/** An error whose message was written for the person using the site. */
export class UserError extends Error {
  code: string
  constructor(message: string, code = '') {
    super(message)
    this.code = code
  }
}

const GENERIC = 'Something went wrong. Please try again.'
const OFFLINE = 'You seem to be offline. Check your connection and try again.'

type Failure = { message: string; code?: string }

/** Turns a database error into plain language. Raw database text is never shown. */
export function explain(error: Failure): UserError {
  const code = error.code ?? ''
  // Raised on purpose by our own database functions, with messages meant for people.
  if (code === '22023' || code === 'P0002') return new UserError(error.message, code)
  if (code === '42501') {
    const raw = /permission denied|row-level security/.test(error.message)
    return new UserError(raw ? 'You do not have permission to do this.' : error.message, code)
  }
  if (code === '23505') return new UserError('This already exists.', code)
  if (code === '23503' || code === '23001')
    return new UserError('This is still in use, so it cannot be removed.', code)
  if (code === '23514' || code === '23502' || code === '22001') {
    return new UserError(
      'Some details are missing or too long. Check the form and try again.',
      code,
    )
  }
  if (/fetch/i.test(error.message)) return new UserError(OFFLINE, 'offline')
  console.error(code, error.message)
  return new UserError(GENERIC, code)
}

/** Runs a database request and returns its data, or throws a readable error. */
export async function load<T>(
  request: PromiseLike<{ data: unknown; error: Failure | null }>,
): Promise<T> {
  const { data, error } = await request
  if (error) throw explain(error)
  return data as T
}

export type Paged<T> = { rows: T[]; total: number }
export async function loadPage<T>(
  request: PromiseLike<{ data: unknown; count: number | null; error: Failure | null }>,
): Promise<Paged<T>> {
  const { data, count, error } = await request
  if (error) throw explain(error)
  return { rows: data as T[], total: count ?? 0 }
}

/** Calls one of the backend functions as the signed-in user. */
export async function callBackend(name: string, body: object, signal?: AbortSignal) {
  const { data } = await db().auth.getSession()
  let response: Response
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
        Authorization: `Bearer ${data.session?.access_token ?? ''}`,
      },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new UserError(OFFLINE, 'offline')
  }
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as { message?: string; code?: string }
    throw new UserError(problem.message ?? GENERIC, problem.code)
  }
  return response
}
export const backend = async <T>(name: string, body: object) =>
  (await (await callBackend(name, body)).json()) as T

/** A save, delete or similar. Afterwards it refreshes everything on screen that may have changed. */
export function useAction<Input = void, Output = unknown>(
  action: (input: Input) => Promise<Output>,
  onDone?: (output: Output, input: Input) => void,
) {
  const queries = useQueryClient()
  return useMutation<Output, Error, Input>({
    mutationFn: action,
    onSuccess: async (output, input) => {
      onDone?.(output, input)
      // A list that is still loading may already miss this change, so start it again.
      await queries.cancelQueries()
      await queries.invalidateQueries()
    },
  })
}
