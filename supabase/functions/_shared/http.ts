/** Request handling shared by every backend function: CORS, sign-in check and errors. */
import { AppError, type Services } from './control.ts'
import type { Web } from './web.ts'

export type Context = Services & {
  /** The address of this backend. */
  url: string
  /** Websites allowed to call the backend from a browser. Empty means none. */
  allowedOrigins: string[]
  /** The address of the owner's account, from the secret OWNER_ADMIN_EMAIL. Empty means none. */
  ownerEmail: string
  /** Keeps work running after the response has been sent, where the platform supports it. */
  background: (work: Promise<unknown>) => void
  /** The way to official websites. Only the functions in web.ts use it. */
  web: Web
}
export type Handler = (request: Request, context: Context) => Promise<Response>
export type Caller = {
  user: string
  email: string
  /** True when the code from an authenticator app was entered as well as the password. */
  twoStep: boolean
  /** When the password was last entered, in milliseconds. */
  signedInAt: number
  context: Context
}
type Action = (
  input: Caller & { body: Record<string, unknown>; request: Request },
) => Promise<unknown>

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const invalid = (message: string) => new AppError(400, 'invalid', message)

export function readId(value: unknown, name: string) {
  if (typeof value !== 'string' || !uuid.test(value))
    throw invalid(`${name} is missing or not valid.`)
  return value
}
export const readOptionalId = (value: unknown, name: string) =>
  value == null ? null : readId(value, name)

export function readText(value: unknown, name: string, max: number) {
  if (typeof value !== 'string' || !value.trim()) throw invalid(`${name} cannot be empty.`)
  if (value.length > max) throw invalid(`${name} is too long. The limit is ${max} characters.`)
  return value.trim()
}
export function readNumber(value: unknown, name: string, min: number, max: number) {
  if (!Number.isInteger(value) || (value as number) < min || (value as number) > max) {
    throw invalid(`${name} must be a whole number from ${min} to ${max}.`)
  }
  return value as number
}

export async function requireRole({ context, user, twoStep }: Caller, ...roles: string[]) {
  const { data } = await context.db.from('user_roles').select('role').eq('user_id', user)
  // Roles that can do more than teach work only with two-step verification, as in the database.
  const held = (data ?? [])
    .map((row) => row.role as string)
    .filter((role) => role === 'student' || role === 'teacher' || twoStep)
  if (!held.some((role) => roles.includes(role))) {
    await refuse(context, user, `needs.${roles.join('_or_')}`)
    throw new AppError(403, 'forbidden', 'You do not have permission to do this.')
  }
  return held
}

/** Notes in the activity log that someone tried what their role does not allow. */
export async function refuse({ db }: Context, user: string, action: string) {
  const { error } = await db.rpc('log_refused', { p_actor: user, p_action: action })
  if (error) console.error('log', error.message)
}

/** For actions that cannot be undone, so that an unlocked computer is not enough to do them. */
export function requireRecentSignIn({ signedInAt }: Caller, hours: number) {
  if (!(Date.now() - signedInAt < hours * 3_600_000)) {
    throw new AppError(
      403,
      'sign_in_again',
      'For your safety, log out and log in again. Then you can do this.',
    )
  }
}

/** How and when the person signed in, from a token the sign-in service has already checked. */
function readSignIn(token: string, lastSignIn = '') {
  const part = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/')
  const claims = (part ? JSON.parse(atob(part)) : {}) as {
    aal?: string
    amr?: { timestamp?: number }[]
  }
  // This session may be older than the last sign-in, which can be from another device.
  const times = (Array.isArray(claims.amr) ? claims.amr : [])
    .map((step) => Number(step.timestamp) * 1000)
    .filter(Number.isFinite)
  return {
    twoStep: claims.aal === 'aal2',
    signedInAt: times.length ? Math.max(...times) : Date.parse(lastSignIn),
  }
}

const tooLarge = () => new AppError(413, 'too_large', 'That is too large to send.')

/** Reads what a request brings, and stops as soon as it is longer than allowed. */
async function readBody(request: Request, limit: number) {
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for (const reader = request.body?.getReader(); reader;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel().catch(() => {})
      throw tooLarge()
    }
    parts.push(value)
  }
  return new Blob(parts)
}

const MAX_BYTES = 100_000

type Options = {
  /** Lets administrators send more than MAX_BYTES. */
  adminBytes?: number
  /** Keeps working during maintenance, so every action has to check for itself who may use it. */
  inMaintenance?: boolean
}

/** Wraps an action with everything a request needs before it is allowed to run. */
export const endpoint = (action: Action, { adminBytes = MAX_BYTES, inMaintenance }: Options = {}) =>
  guard(async (caller, request) => {
    let limit = MAX_BYTES
    if (Number(request.headers.get('content-length')) > limit && adminBytes > limit) {
      await requireRole(caller, 'admin')
      limit = adminBytes
    }
    let body: unknown
    const text = await (await readBody(request, limit)).text()
    try {
      body = JSON.parse(text)
    } catch {
      throw invalid('The request could not be read.')
    }
    if (typeof body !== 'object' || body === null) throw invalid('The request could not be read.')
    return action({ ...caller, body: body as Record<string, unknown>, request })
  }, inMaintenance)

/** The same for a request that brings one file. Its details stand in the address. */
export const fileEndpoint = (
  maxBytes: number,
  action: (input: Caller & { file: Blob; details: URLSearchParams }) => Promise<unknown>,
) =>
  guard(async (caller, request) => {
    const file = await readBody(request, maxBytes)
    return action({ ...caller, file, details: new URL(request.url).searchParams })
  })

/** The checks before every action: the website, the signed-in person and their account. */
function guard(
  work: (caller: Caller, request: Request) => Promise<unknown>,
  inMaintenance = false,
): Handler {
  return async (request, context) => {
    const origin = request.headers.get('origin') ?? ''
    const allowed = context.allowedOrigins.includes(origin)
    const headers: Record<string, string> = {
      // Without this header a browser refuses to show the answer to the website that asked.
      ...(allowed && {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Max-Age': '7200',
      }),
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    }
    const reply = (status: number, body: unknown) => Response.json(body, { status, headers })

    if (request.method === 'OPTIONS')
      return new Response(null, { status: allowed ? 204 : 403, headers })
    try {
      if (request.method !== 'POST') throw new AppError(405, 'method', 'Use POST.')
      // Stops other websites before anything is processed or paid for.
      if (origin && !allowed) throw new AppError(403, 'origin', 'This website is not allowed.')
      const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
      const { data } = token ? await context.db.auth.getUser(token) : { data: { user: null } }
      if (!data.user) throw new AppError(401, 'signed_out', 'Please sign in again.')
      const { twoStep, signedInAt } = readSignIn(token!, data.user.last_sign_in_at)
      if (!twoStep && data.user.factors?.some((factor) => factor.status === 'verified')) {
        throw new AppError(401, 'code_needed', 'Enter the code from your authenticator app first.')
      }
      const { id, email = '' } = data.user
      const { data: state } = await context.db.rpc('caller_state', {
        p_user: id,
        p_two_step: twoStep,
      })
      if (state === 'maintenance' && !inMaintenance) {
        throw new AppError(
          503,
          'maintenance',
          'ShikkhaSetu is closed for maintenance. Please try again later.',
        )
      }
      if (state === 'busy') {
        const message = 'That were very many requests in a short time. Please wait a minute.'
        throw new AppError(429, 'minute', message, undefined, 60)
      }
      if (state !== 'active' && state !== 'maintenance') {
        throw new AppError(403, 'account', 'Your account is not active.')
      }

      const result = await work({ user: id, email, twoStep, signedInAt, context }, request)
      if (result instanceof Response) {
        for (const [name, value] of Object.entries(headers)) result.headers.set(name, value)
        return result
      }
      return reply(200, result ?? {})
    } catch (error) {
      if (error instanceof AppError)
        return reply(error.status, {
          code: error.code,
          message: error.message,
          ...(error.wait && { wait: error.wait }),
        })
      console.error('unexpected', (error as Error).name, (error as Error).message)
      return reply(500, {
        code: 'server',
        message: 'Something went wrong on our side. Please try again.',
      })
    }
  }
}
