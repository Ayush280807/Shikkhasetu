/**
 * The AI control unit. Every AI request in the platform goes through `generate` or `embed`
 * here, so no request can skip the limits, the budget or the usage log.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { type GenerateRequest, type Provider, ProviderError, type Usage } from './provider.ts'

export type Slot = 'default' | 'advanced' | 'embedding'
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
  max_output_tokens: number
}
type Job = { user: string; key: string; purpose: string; slot: Slot }

/** An expected problem, with a status code and a message written for the user. */
export class AppError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const refusals: Record<string, [number, string]> = {
  account: [403, 'Finish setting up your profile before using the AI features.'],
  disabled: [503, 'The AI features are switched off right now. Please try again later.'],
  duplicate: [409, 'This request was already sent.'],
  minute: [429, 'You are sending requests very quickly. Wait a minute and try again.'],
  day: [429, 'You have used all of today’s AI requests. They reset at 5:30 am IST.'],
  month: [429, 'You have used all of this month’s AI requests.'],
  budget: [503, 'The platform has reached its AI budget for this month.'],
}
export const aiUnavailable = () =>
  new AppError(
    502,
    'ai_failed',
    'The AI service did not respond properly. Your request was not counted. Please try again.',
  )

/** Checks the result of a database call. Details go to the log, never to the user. */
type DatabaseError = { message: string; code?: string }
export function must<R extends { data: unknown; error: DatabaseError | null }>(
  result: R,
): Extract<R, { error: null }>['data'] {
  if (!result.error) return result.data as Extract<R, { error: null }>['data']
  console.error('database', result.error.code, result.error.message)
  // These codes are raised on purpose by our own functions, with messages meant for people.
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

export const costOf = (model: Model, usage: Usage) =>
  ((usage.input - usage.cached) * model.input_usd +
    usage.cached * model.cached_usd +
    usage.output * model.output_usd) /
  1_000_000

async function begin(services: Services, job: Job, inputTokens: number) {
  const priced = must(
    await services.db.from('ai_models').select('*').eq('slot', job.slot).maybeSingle(),
  ) as Model | null
  if (!priced) throw new AppError(503, 'disabled', refusals.disabled![1])
  const estimate = costOf(priced, {
    input: inputTokens,
    cached: 0,
    output: priced.max_output_tokens,
  })
  const result = must(
    await services.db.rpc('begin_ai_request', {
      p_user: job.user,
      p_key: job.key,
      p_purpose: job.purpose,
      p_slot: job.slot,
      p_estimate: estimate,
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

/** Streams an answer. The last event says whether the answer was cut off. */
export async function* generate(services: Services, job: Job, prompt: Prompt) {
  const inputTokens =
    estimateTokens(prompt.system + JSON.stringify(prompt.schema ?? '')) +
    prompt.turns
      .flatMap((turn) =>
        typeof turn.content === 'string'
          ? [{ type: 'text' as const, text: turn.content }]
          : turn.content,
      )
      .reduce(
        (sum, part) => sum + (part.type === 'text' ? estimateTokens(part.text) : IMAGE_TOKENS),
        0,
      )
  const request = await begin(services, job, inputTokens)
  let written = ''
  // Used when the provider never reports usage, for example when the student closes the page.
  const guess = () => ({ input: inputTokens, cached: 0, output: estimateTokens(written) })
  try {
    if (!request.provider) throw new ProviderError('no_key')
    const limit = AbortSignal.timeout(TIME_LIMIT_MS)
    const stream = request.provider.generate({
      model: request.model.model,
      system: prompt.system,
      turns: prompt.turns,
      schema: prompt.schema,
      maxOutputTokens: request.model.max_output_tokens,
      effort: job.slot === 'advanced' ? 'medium' : 'low',
      signal: prompt.signal ? AbortSignal.any([prompt.signal, limit]) : limit,
    })
    for await (const event of stream) {
      if (event.type === 'text') written += event.text
      else await request.finish(event.incomplete ? 'incomplete' : 'ok', event.usage)
      yield event
    }
  } catch (error) {
    // A student who closes the page has still used a request, so it is counted.
    if (prompt.signal?.aborted) {
      await request.finish('incomplete', guess(), 'stopped')
      return
    }
    const code = error instanceof ProviderError ? error.code : (error as Error).name
    console.error('ai', job.purpose, request.model.model, code)
    await request.finish('failed', written ? guess() : { input: 0, cached: 0, output: 0 }, code)
    throw aiUnavailable()
  } finally {
    // Reached without finishing only when the reader stopped early.
    await request.finish('incomplete', guess(), 'stopped')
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
  if (incomplete)
    throw new AppError(
      502,
      'too_long',
      'The AI answer was cut off before it was finished. Try asking for less at once.',
    )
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
    return result.vectors
  } catch (error) {
    await request.finish(
      'failed',
      { input: 0, cached: 0, output: 0 },
      error instanceof ProviderError ? error.code : 'unknown',
    )
    throw aiUnavailable()
  }
}
