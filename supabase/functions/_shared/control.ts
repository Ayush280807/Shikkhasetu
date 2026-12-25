/**
 * The AI control unit. Every AI request in the platform goes through `generate` or `embed`
 * here, so no request can skip the limits, the budget or the usage log.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  type GenerateRequest,
  type Provider,
  ProviderError,
  type Recording,
  type Turn,
  type Usage,
} from './provider.ts'

export const slots = [
  'default',
  'advanced',
  'backup',
  'spare',
  'vision',
  'speech',
  'speech_backup',
  'embedding',
] as const
export type Slot = (typeof slots)[number]
export type Services = {
  /** How many seconds a request may wait for a free model. */
  patience?: number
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
  /** After how many seconds it is worth trying again. */
  wait?: number
  /** The model that refused before it wrote a word. Another one can take over. */
  refusedBy?: string
  constructor(status: number, code: string, message: string, detail?: string, wait?: number) {
    super(message)
    this.status = status
    this.code = code
    this.detail = detail
    this.wait = wait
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
  spoken: [
    429,
    'You have used all of today’s voice input. Please type. It starts again at midnight, Indian time.',
  ],
  budget: [503, 'The platform has reached its AI budget for this month.'],
  busy: [503, 'Many people are using the AI right now. Please try again in a few minutes.'],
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
        'The AI cannot answer right now. Please try again later.',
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
        error.wait || undefined,
      )
    default:
      return aiUnavailable(error.code)
  }
}

/** Problems of the service itself. Another model may still be able to answer. */
const isServiceFailure = (code: string) =>
  /^(no_key|network|timeout|stream_ended|provider_failed|empty|http_(400|401|403|404|408|429|5\d\d))$/.test(
    code,
  )

/** How many seconds a model is left alone after it refused, so that others are asked at once. */
function restFor({ code, wait }: ProviderError) {
  if (code === 'http_429') return Math.ceil(wait) || 20
  if (/^(no_key|http_40[13])$/.test(code)) return 60
  if (code === 'http_404') return 900
  // The request itself may be the reason, so everyone else can still use this model.
  return code === 'http_400' || code === 'empty' ? 0 : 15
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
      .in('slot', ['default', 'advanced', 'backup', 'spare'])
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

async function begin(services: Services, job: Job, inputTokens: number, skip: string[] = []) {
  const result = must(
    await services.db.rpc('begin_ai_request', {
      p_user: job.user,
      p_key: job.key,
      p_purpose: job.purpose,
      p_slot: job.slot,
      p_input: inputTokens,
      p_skip: skip,
    }),
  ) as { error?: string; reason?: string; wait?: number; id: number; model: Model }
  if (result.error) {
    const [status, message] = refusals[result.error]!
    throw new AppError(
      status,
      result.error,
      message,
      result.reason ?? undefined,
      result.wait ?? undefined,
    )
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
      seconds = 0,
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
        // Speech is paid by the hour.
        p_cost: seconds ? (seconds * result.model.input_usd) / 3600 : costOf(result.model, usage),
        p_latency: Date.now() - started,
        p_seconds: Math.round(seconds * 10) / 10,
      })
      if (saved.error) console.error('usage log', saved.error.message)
    },
  }
}

/** Notes a failure, and gives a model of a service that has a problem a rest. */
async function fail(
  services: Services,
  job: Job,
  request: Awaited<ReturnType<typeof begin>>,
  error: unknown,
  used: Usage,
  /** Whether the student has already seen a part of the answer. */
  written: boolean,
) {
  const code = error instanceof ProviderError ? error.code : (error as Error).name
  console.error('ai', job.purpose, request.model.model, code)
  await request.finish('failed', used, code)
  const problem = explain(error)
  if (!written && error instanceof ProviderError && isServiceFailure(code)) {
    problem.refusedBy = request.model.slot
    const seconds = restFor(error)
    if (seconds && job.purpose !== 'test') {
      const { provider, model } = request.model
      must(
        await services.db.rpc('rest_ai_model', {
          p_provider: provider,
          p_model: model,
          p_seconds: seconds,
          p_reason: code,
        }),
      )
    }
  }
  return problem
}

type Prompt = Pick<GenerateRequest, 'system' | 'turns' | 'schema'> & {
  signal?: AbortSignal
  /** The longest answer that makes sense. Free plans count it before the first word is written. */
  maxOutput?: number
}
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
export async function* generateWith(
  services: Services,
  job: Job,
  prompt: Prompt,
  skip: string[] = [],
) {
  const request = await begin(services, job, fit(prompt, Infinity).size, skip)
  const room = request.model.max_input_tokens || Infinity
  const { turns, size } = fit(prompt, room)
  if (size > room) {
    await request.finish('failed', nothing, 'too_long')
    throw tooLong()
  }
  let written = ''
  let used = nothing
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
      maxOutputTokens: Math.min(request.model.max_output_tokens, prompt.maxOutput ?? Infinity),
      effort: job.slot === 'advanced' ? 'medium' : 'low',
      signal: prompt.signal ? AbortSignal.any([prompt.signal, limit]) : limit,
    })
    for await (const event of stream) {
      const seen = written.trim() !== ''
      if (event.type === 'text') {
        written += event.text
        // Blank lines are held back, because another model can only take over before the first word.
        if (written.trim())
          yield { ...event, text: seen ? event.text : written, model: request.model.model }
        continue
      }
      if (!seen) {
        // All the room went into thinking. The tokens were still used.
        used = event.usage
        throw new ProviderError('empty')
      }
      await request.finish(event.incomplete ? 'incomplete' : 'ok', event.usage)
      yield { ...event, model: request.model.model }
    }
  } catch (error) {
    // A student who closes the page has still used a request, so it is counted.
    if (prompt.signal?.aborted) {
      await request.finish('incomplete', guess(), 'stopped')
      return
    }
    const seen = written.trim() !== ''
    throw await fail(services, job, request, error, seen ? guess() : used, seen)
  } finally {
    // Reached without finishing only when the reader stopped early.
    await request.finish('incomplete', guess(), 'stopped')
  }
}

/** Streams an answer from the first model that is free. */
export async function* generate(services: Services, job: Job, prompt: Prompt) {
  const refused: string[] = []
  let patience = services.patience ?? 0
  let reason: AppError | undefined
  while (true) {
    try {
      yield* generateWith(services, job, prompt, refused)
      return
    } catch (error) {
      if (!(error instanceof AppError) || prompt.signal?.aborted) throw error
      if (error.refusedBy) {
        refused.push(error.refusedBy)
        reason ??= error
        // It thought until no room was left, so the next one should think less.
        if (error.detail === 'empty' && job.slot === 'advanced') job = { ...job, slot: 'default' }
        continue
      }
      const short = error.wait !== undefined && error.wait <= patience
      if (short && (error.code === 'busy' || error.code === 'minute')) {
        patience -= error.wait!
        await new Promise((resolve) => setTimeout(resolve, error.wait! * 1000))
        refused.length = 0
        continue
      }
      // When every model has refused, the first reason is the one that explains it.
      if (error.code !== 'busy' || !reason) throw error
      reason.wait = error.wait ?? reason.wait
      reason.refusedBy = undefined
      throw reason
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

/** The website records at 4,000 bytes a second. Used when the provider does not tell the length. */
const BYTES_PER_SECOND = 4000

/** Turns speech into text with the first voice model that is free. Only the text comes back. */
export async function transcribe(services: Services, job: Job, recording: Recording) {
  const expected = Math.ceil(recording.sound.size / BYTES_PER_SECOND)
  const refused: string[] = []
  while (true) {
    const request = await begin(services, job, expected, refused)
    try {
      if (!request.provider) throw new ProviderError('no_key')
      const { text, seconds = expected } = await request.provider.transcribe(
        request.model.model,
        recording,
        AbortSignal.timeout(45_000),
      )
      await request.finish('ok', nothing, null, seconds)
      return text
    } catch (error) {
      const problem = await fail(services, job, request, error, nothing, false)
      if (!problem.refusedBy || job.purpose === 'test') throw problem
      refused.push(problem.refusedBy)
    }
  }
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
