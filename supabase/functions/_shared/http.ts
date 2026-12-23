/** Request handling shared by every backend function: CORS, sign-in check and errors. */
import { AppError, type Services } from './control.ts'

export type Context = Services & {
  /** Websites allowed to call the backend from a browser. Empty means any. */
  allowedOrigins: string[]
  /** Keeps work running after the response has been sent, where the platform supports it. */
  background: (work: Promise<unknown>) => void
}
export type Handler = (request: Request, context: Context) => Promise<Response>
export type Caller = {
  user: string
  /** True when the code from an authenticator app was entered as well as the password. */
  twoStep: boolean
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
  // The admin role works only with two-step verification, the same rule as in the database.
  const held = (data ?? [])
    .map((row) => row.role as string)
    .filter((role) => role !== 'admin' || twoStep)
  if (!held.some((role) => roles.includes(role))) {
    throw new AppError(403, 'forbidden', 'You do not have permission to do this.')
  }
  return held
}

/** How completely the person signed in, from a token the sign-in service has already checked. */
function signInLevel(token: string) {
  const part = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/')
  return part ? (JSON.parse(atob(part)) as { aal?: string }).aal : undefined
}

/** Wraps an action with everything a request needs before it is allowed to run. */
export function endpoint(action: Action, maxBytes = 100_000): Handler {
  return async (request, context) => {
    const origin = request.headers.get('origin') ?? ''
    const allowed = context.allowedOrigins.length === 0 || context.allowedOrigins.includes(origin)
    const headers: Record<string, string> = {
      'Access-Control-Allow-Origin':
        context.allowedOrigins.length === 0 ? '*' : allowed ? origin : 'null',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
      'Access-Control-Allow-Methods': 'POST',
      Vary: 'Origin',
      'Cache-Control': 'no-store',
    }
    const reply = (status: number, body: unknown) => Response.json(body, { status, headers })

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    try {
      if (request.method !== 'POST') throw new AppError(405, 'method', 'Use POST.')
      // Stops other websites before anything is processed or paid for.
      if (origin && !allowed) throw new AppError(403, 'origin', 'This website is not allowed.')
      const token = request.headers.get('authorization')?.replace(/^Bearer /i, '')
      const { data } = token ? await context.db.auth.getUser(token) : { data: { user: null } }
      if (!data.user) throw new AppError(401, 'signed_out', 'Please sign in again.')
      const twoStep = signInLevel(token!) === 'aal2'
      if (!twoStep && data.user.factors?.some((factor) => factor.status === 'verified')) {
        throw new AppError(401, 'code_needed', 'Enter the code from your authenticator app first.')
      }
      const profile = await context.db
        .from('profiles')
        .select('status')
        .eq('id', data.user.id)
        .maybeSingle()
      if (profile.data?.status !== 'active') {
        throw new AppError(403, 'account', 'Your account is not active.')
      }

      const text = await request.text()
      if (text.length > maxBytes) throw new AppError(413, 'too_large', 'That is too large to send.')
      let body: unknown
      try {
        body = JSON.parse(text)
      } catch {
        throw invalid('The request could not be read.')
      }
      if (typeof body !== 'object' || body === null) throw invalid('The request could not be read.')

      const result = await action({
        user: data.user.id,
        twoStep,
        body: body as Record<string, unknown>,
        request,
        context,
      })
      if (result instanceof Response) {
        for (const [name, value] of Object.entries(headers)) result.headers.set(name, value)
        return result
      }
      return reply(200, result ?? {})
    } catch (error) {
      if (error instanceof AppError)
        return reply(error.status, { code: error.code, message: error.message })
      console.error('unexpected', (error as Error).name, (error as Error).message)
      return reply(500, {
        code: 'server',
        message: 'Something went wrong on our side. Please try again.',
      })
    }
  }
}
