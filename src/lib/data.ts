import { useMutation, useQueryClient } from '@tanstack/react-query'
import { db } from './supabase'

/** An error whose message was written for the person using the site. */
export class UserError extends Error {
  code: string
  /** After how many seconds it is worth trying again. */
  wait?: number
  constructor(message: string, code = '', wait?: number) {
    super(message)
    this.code = code
    this.wait = wait
  }
}

/** Waits, unless the person stops it. */
export const pause = (seconds: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, seconds * 1000)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason as Error)
    })
  })
/** For how long the AI is busy, when that is short enough to simply wait for it. */
export const shortWait = (error: unknown) =>
  error instanceof UserError && ['busy', 'minute'].includes(error.code) && error.wait! <= 65
    ? error.wait!
    : null

const GENERIC = 'Something went wrong. Please try again.'
const OFFLINE = 'You seem to be offline. Check your connection and try again.'

type Failure = { message: string; code?: string }

/** Turns a database error into plain language. Raw database text is never shown. */
export function explain(error: Failure): UserError {
  const code = error.code ?? ''
  // Raised on purpose by our own database functions, with messages meant for people.
  if (['22023', 'P0002', 'PT401', 'PT429'].includes(code)) return new UserError(error.message, code)
  // The address holds an id that is damaged, or that belongs to something deleted or private.
  if (code === '22P02' || code === 'PGRST116')
    return new UserError(
      'This was not found. The link may be old, or it is not yours to see.',
      code,
    )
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

/**
 * Gets a new pass for this login. When the login was ended somewhere else there is none, so this
 * browser logs out too, and the page leads to the log-in and back. Without a connection the status
 * is 0, and nothing is decided.
 */
async function renewLogin() {
  const { auth } = db()
  const { data, error } = await auth.refreshSession()
  if (!data.session && [400, 401, 403].includes(error?.status ?? 0))
    await auth.signOut({ scope: 'local' })
  return data.session
}

/** The database says that the login has ended, for example by "log out on all devices". */
function explainRefusal(error: Failure) {
  if (error.code === 'PT401') void renewLogin()
  return explain(error)
}

/** Runs a database request and returns its data, or throws a readable error. */
export async function load<T>(
  request: PromiseLike<{ data: unknown; error: Failure | null }>,
): Promise<T> {
  const { data, error } = await request
  if (error) throw explainRefusal(error)
  return data as T
}

/** Saves something. An answer without rows means that nothing was changed, so it says so. */
export async function loadChange(
  request: PromiseLike<{ data: unknown; error: Failure | null }>,
): Promise<void> {
  const rows = await load<unknown[]>(request)
  if (!rows.length)
    throw new UserError(
      'Nothing was changed. This was deleted, or you do not have permission to change it.',
    )
}

export type Paged<T> = { rows: T[]; total: number }
export async function loadPage<T>(
  request: PromiseLike<{ data: unknown; count: number | null; error: Failure | null }>,
): Promise<Paged<T>> {
  const { data, count, error } = await request
  if (error) throw explainRefusal(error)
  return { rows: data as T[], total: count ?? 0 }
}

/** Calls one of the backend functions as the signed-in user, with details or with one file. */
export async function callBackend(name: string, body: object, signal?: AbortSignal) {
  const { auth } = db()
  const isFile = body instanceof Blob
  const ask = (session: { access_token: string } | null) =>
    fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': isFile ? 'application/octet-stream' : 'application/json',
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '',
        Authorization: `Bearer ${session?.access_token ?? ''}`,
      },
      body: isFile ? body : JSON.stringify(body),
      signal,
    })
  let response: Response
  try {
    response = await ask((await auth.getSession()).data.session)
    if (response.status === 401) {
      // The clock of this device may be wrong. Then a new session helps.
      const session = await renewLogin()
      if (session) response = await ask(session)
    }
  } catch (error) {
    if (signal?.aborted) throw error
    throw new UserError(OFFLINE, 'offline')
  }
  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as {
      message?: string
      code?: string
      wait?: number
    }
    throw new UserError(problem.message ?? GENERIC, problem.code, problem.wait)
  }
  return response
}
export async function backend<T>(name: string, body: object) {
  const ask = async () => (await (await callBackend(name, body)).json()) as T
  try {
    return await ask()
  } catch (error) {
    const seconds = shortWait(error)
    if (seconds === null) throw error
    await pause(seconds)
    return ask()
  }
}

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
