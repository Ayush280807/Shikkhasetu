/**
 * The AI control unit. Every AI request in the platform goes through `generate` or `embed`
 * here, so no request can skip the limits, the budget or the usage log.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  type GenerateRequest,
  type Provider,
  ProviderError,
  type Turn,
  type Usage,
} from './provider.ts'

export const slots = ['default', 'advanced', 'backup', 'vision', 'embedding'] as const
export type Slot = (typeof slots)[number]
export type Services = {
  /** Database client with the backend's key. It bypasses RLS, so every query must check the user. */
  db: SupabaseClient
  /** Returns null when no key has been configured for that provider. */
  provider: (name: string) => Provider | null
}
type Model = {
  slot: Slot
  provider: string
  model: string
  input_usd: number
  cached_usd: number
  output_usd: number
  /** 0 means no limit. */
  max_input_tokens: number
  max_output_tokens: number
  min_similarity: number
}
type Job = { user: string; key: string; purpose: string; slot: Slot }

/** An expected problem, with a status code and a message written for the user. */
export class AppError extends Error {
  status: number
  code: string
  /** The technical reason. Only administrators see it. */
  detail?: string
  constructor(status: number, code: string, message: string, detail?: string) {
    super(message)
    this.status = status
    this.code = code
    this.detail = detail
  }
}

const refusals: Record<string, [number, string]> = {
  account: [403, 'Finish setting up your profile before using the AI features.'],
  disabled: [503, 'The AI features are switched off right now. Please try again later.'],
  paused: [503, 'This AI feature is paused right now. Please try again later.'],
  blocked: [403, 'The AI features are switched off for your account. Ask an administrator why.'],
  duplicate: [409, 'This request was already sent.'],
  minute: [429, 'You are sending requests very quickly. Wait a minute and try again.'],
  day: [429, 'You have used all of today’s AI requests. They reset at midnight, Indian time.'],
  failures: [429, 'Too many of your AI requests failed today. Please try again tomorrow.'],
  month: [429, 'You have used all of this month’s AI requests.'],
  budget: [503, 'The platform has reached its AI budget for this month.'],
}
const aiUnavailable = (detail?: string) =>
  new AppError(
    502,
    'ai_failed',
    'The AI service did not respond properly. Your request was not counted. Please try again.',
    detail,
  )
const tooLong = () =>
  new AppError(400, 'too_long', 'This is too long for the AI. Make it shorter and try again.')
const cutOff = () =>
  new AppError(
    502,
    'too_long',
    'The AI answer was cut off before it was finished. Try asking for less at once.',
  )

/** Turns a provider's failure into a message that tells the user what to do. */
function explain(error: unknown) {
  if (!(error instanceof ProviderError)) return aiUnavailable((error as Error).name)
  switch (error.code) {
    case 'no_key':
    case 'http_401':
    case 'http_403':
      return new AppError(
        503,
        'not_connected',
        'The AI is not connected yet. An administrator has to add a working key first.',
        error.code,
      )
    case 'http_413':
      return tooLong()
    case 'cut_off':
      return cutOff()
    case 'http_429':
      return new AppError(
        503,
        'busy',
        error.wait > 600
          ? 'The AI has reached its limit for now, because everyone shares it. Please try again later today or tomorrow.'
          : 'Many people are using the AI right now. Wait a minute and try again.',
        error.code,
      )
    default:
      return aiUnavailable(error.code)
  }
}

/** Checks the result of a database call. Details go to the log, never to the user. */
type DatabaseError = { message: string; code?: string }
export function must<R extends { data: unknown; error: DatabaseError | null }>(
  result: R,
): Extract<R, { error: null }>['data'] {
  if (!result.error) return result.data as Extract<R, { error: null }>['data']
  console.error('database', result.error.code, result.error.message)
  // These codes are raised on purpose by our own functions, with messages meant for people.
  if (result.error.code === 'PT429') throw new AppError(429, 'too_many', result.error.message)
  if (['22023', '42501', 'P0002'].includes(result.error.code ?? '')) {
    throw new AppError(400, 'invalid', result.error.message)
  }
  throw new AppError(500, 'server', 'Something went wrong on our side. Please try again.')
}

/**
 * A deliberately high estimate. English averages about 4 characters per token, but Bengali
 * and Hindi can need close to one token per character.
 */
export function estimateTokens(text: string) {
  const ascii = [...text].filter((letter) => letter <= '\x7f').length
  return Math.ceil(ascii / 3 + (text.length - ascii))
}
const IMAGE_TOKENS = 3000

/** Shortens a text to about this many tokens. */
export function clip(text: string, tokens: number) {
  if (estimateTokens(text) <= tokens) return text
  let used = 0
  let end = 0
  for (const letter of text) {
    used += letter <= '\x7f' ? 1 / 3 : letter.length
    if (used > tokens) break
    end += letter.length
  }
  return `${text.slice(0, end)}…`
}

/** The most input that every writing model can take. Infinity when there is no limit. */
export async function inputRoom(services: Services) {
  const limits = must(
    await services.db
      .from('ai_models')
      .select('max_input_tokens')
      .in('slot', ['default', 'advanced', 'backup'])
      .eq('is_enabled', true)
      .gt('max_input_tokens', 0),
  ) as { max_input_tokens: number }[]
  return Math.min(...limits.map((row) => row.max_input_tokens))
}

export const costOf = (model: Model, usage: Usage) =>
  ((usage.input - usage.cached) * model.input_usd +
    usage.cached * model.cached_usd +
    usage.output * model.output_usd) /
  1_000_000

async function begin(services: Services, job: Job, inputTokens: number) {
  const result = must(
    await services.db.rpc('begin_ai_request', {
      p_user: job.user,
      p_key: job.key,
      p_purpose: job.purpose,
      p_slot: job.slot,
      p_input: inputTokens,
    }),
  ) as { error?: string; id: number; model: Model }
  if (result.error) {
    const [status, message] = refusals[result.error]!
    throw new AppError(status, result.error, message)
  }
  const started = Date.now()
  let finished = false
  return {
    model: result.model,
    provider: services.provider(result.model.provider),
    async finish(
      status: 'ok' | 'incomplete' | 'failed',
      usage: Usage,
      error: string | null = null,
    ) {
      if (finished) return
      finished = true
      const saved = await services.db.rpc('finish_ai_request', {
        p_id: result.id,
        p_status: status,
        p_error: error,
        p_input: usage.input,
        p_cached: usage.cached,
        p_output: usage.output,
        p_cost: costOf(result.model, usage),
        p_latency: Date.now() - started,
      })
      if (saved.error) console.error('usage log', saved.error.message)
    },
  }
}

type Prompt = Pick<GenerateRequest, 'system' | 'turns' | 'schema'> & { signal?: AbortSignal }
const TIME_LIMIT_MS = 120_000
const nothing: Usage = { input: 0, cached: 0, output: 0 }

const sizeOf = ({ content }: Turn) =>
  typeof content === 'string'
    ? estimateTokens(content)
    : content.reduce(
        (sum, part) => sum + (part.type === 'text' ? estimateTokens(part.text) : IMAGE_TOKENS),
        0,
      )

/** Leaves out the oldest messages until the rest fits. The newest one is never left out. */
function fit(prompt: Prompt, room: number) {
  const system = estimateTokens(prompt.system + JSON.stringify(prompt.schema ?? ''))
  let turns = prompt.turns
  const size = () => turns.reduce((sum, turn) => sum + sizeOf(turn), system)
  while (size() > room && turns.length > 1) turns = turns.slice(turns[1]!.role === 'user' ? 1 : 2)
  return { turns, size: size() }
}

/** Streams an answer from one model. The last event says whether the answer was cut off. */
export async function* generateWith(services: Services, job: Job, prompt: Prompt) {
  const request = await begin(services, job, fit(prompt, Infinity).size)
  const room = request.model.max_input_tokens || Infinity
  const { turns, size } = fit(prompt, room)
  if (size > room) {
    await request.finish('failed', nothing, 'too_long')
    throw tooLong()
  }
  let written = ''
  // Used when the provider never reports usage, for example when the student closes the page.
  const guess = () => ({ input: size, cached: 0, output: estimateTokens(written) })
  try {
    if (!request.provider) throw new ProviderError('no_key')
    const limit = AbortSignal.timeout(TIME_LIMIT_MS)
    const stream = request.provider.generate({
      model: request.model.model,
      system: prompt.system,
      turns,
      schema: prompt.schema,
      maxOutputTokens: request.model.max_output_tokens,
      effort: job.slot === 'advanced' ? 'medium' : 'low',
      signal: prompt.signal ? AbortSignal.any([prompt.signal, limit]) : limit,
    })
    for await (const event of stream) {
      if (event.type === 'text') written += event.text
      else await request.finish(event.incomplete ? 'incomplete' : 'ok', event.usage)
      yield { ...event, model: request.model.model }
    }
  } catch (error) {
    // A student who closes the page has still used a request, so it is counted.
    if (prompt.signal?.aborted) {
      await request.finish('incomplete', guess(), 'stopped')
      return
    }
    const code = error instanceof ProviderError ? error.code : (error as Error).name
    console.error('ai', job.purpose, request.model.model, code)
    await request.finish('failed', written ? guess() : nothing, code)
    throw explain(error)
  } finally {
    // Reached without finishing only when the reader stopped early.
    await request.finish('incomplete', guess(), 'stopped')
  }
}

/** Streams an answer. When the chosen model is busy or down, the backup model answers. */
export async function* generate(services: Services, job: Job, prompt: Prompt) {
  try {
    yield* generateWith(services, job, prompt)
  } catch (error) {
    // These codes come before the first word. The backup model cannot read pictures.
    const refused = error instanceof AppError && /^http_(429|5\d\d)$/.test(error.detail ?? '')
    if (!refused || job.slot === 'vision') throw error
    try {
      yield* generateWith(services, { ...job, slot: 'backup' }, prompt)
    } catch (second) {
      // Without a backup model, the first problem is the one to show.
      throw second instanceof AppError && second.code === 'disabled' ? error : second
    }
  }
}

/** Collects a structured answer and checks it. Anything malformed is an error, never shown. */
export async function generateJson<T, Raw>(
  services: Services,
  job: Job,
  prompt: Prompt & { schema: NonNullable<Prompt['schema']> },
  check: (value: Raw) => T | null,
): Promise<T> {
  let text = ''
  let incomplete = true
  for await (const event of generate(services, job, prompt)) {
    if (event.type === 'text') text += event.text
    else incomplete = event.incomplete
  }
  if (incomplete) throw cutOff()
  let value: T | null = null
  try {
    value = check(JSON.parse(text))
  } catch {
    // Handled below, together with answers that fail the check.
  }
  if (value === null) throw aiUnavailable()
  return value
}

export async function embed(services: Services, job: Omit<Job, 'slot'>, texts: string[]) {
  const request = await begin(
    services,
    { ...job, slot: 'embedding' },
    estimateTokens(texts.join('')),
  )
  try {
    if (!request.provider) throw new ProviderError('no_key')
    const result = await request.provider.embed(
      request.model.model,
      texts,
      AbortSignal.timeout(30_000),
    )
    await request.finish('ok', { input: result.tokens, cached: 0, output: 0 })
    return { vectors: result.vectors, minSimilarity: request.model.min_similarity }
  } catch (error) {
    await request.finish(
      'failed',
      nothing,
      error instanceof ProviderError ? error.code : (error as Error).name,
    )
    throw explain(error)
  }
}
