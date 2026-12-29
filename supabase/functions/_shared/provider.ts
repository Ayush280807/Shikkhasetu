/**
 * AI providers behind one small interface. The rest of the platform never knows which
 * company is answering, so a provider can be changed from the admin page.
 */

export type Part = { type: 'text'; text: string } | { type: 'image'; dataUrl: string }
export type Turn = { role: 'user' | 'assistant'; content: string | Part[] }
export type Usage = { input: number; cached: number; output: number }
export type GenerateRequest = {
  model: string
  system: string
  turns: Turn[]
  maxOutputTokens: number
  effort: 'low' | 'medium'
  /** When set, the answer is JSON that follows this schema. */
  schema?: { name: string; schema: Record<string, unknown> }
  signal?: AbortSignal
}
export type GenerateEvent =
  { type: 'text'; text: string } | { type: 'end'; usage: Usage; incomplete: boolean }

/** A short recording, in one of the kinds that browsers make. */
export type Recording = {
  sound: Blob
  type: 'webm' | 'ogg' | 'mp4' | 'wav'
  /** Set when the person chose the language. Otherwise the model finds out. */
  language?: 'en' | 'bn' | 'hi'
}
/** What was said. The length is only known when the provider reports it. */
export type Spoken = { text: string; seconds?: number }

export interface Provider {
  generate(request: GenerateRequest): AsyncGenerator<GenerateEvent>
  transcribe(model: string, recording: Recording, signal?: AbortSignal): Promise<Spoken>
  embed(
    model: string,
    texts: string[],
    signal?: AbortSignal,
  ): Promise<{ vectors: number[][]; tokens: number }>
}

/** A failure with a short code that is safe to log and show. Provider text is never exposed. */
export class ProviderError extends Error {
  code: string
  /** How many seconds the provider asked us to wait. */
  wait: number
  constructor(code: string, wait = 0) {
    super(code)
    this.code = code
    this.wait = wait
  }
}

export const EMBEDDING_SIZE = 1536

type Settings = { baseUrl: string; apiKey: string; fetch?: typeof fetch }

async function call(settings: Settings, path: string, body: unknown, signal?: AbortSignal) {
  const isForm = body instanceof FormData
  const send = () =>
    (settings.fetch ?? fetch)(`${settings.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        // The browser or server adds the right header to a form by itself.
        ...(!isForm && { 'Content-Type': 'application/json' }),
      },
      body: isForm ? body : JSON.stringify(body),
      signal,
    })
  let response: Response
  try {
    response = await send()
    // One retry, only for temporary problems and only before any output has been produced.
    // When the provider asks for a longer wait, the backup model is the faster way.
    const wait = Number(response.headers.get('retry-after') ?? 0.8)
    if ((response.status === 429 || response.status >= 500) && wait <= 2) {
      await response.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, wait * 1000))
      response = await send()
    }
  } catch (error) {
    throw new ProviderError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network')
  }
  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    // Groq's way to say that an answer with a schema became too long to finish.
    if (problem?.error?.code === 'json_validate_failed') throw new ProviderError('cut_off')
    throw new ProviderError(
      `http_${response.status}`,
      Number(response.headers.get('retry-after')) || 0,
    )
  }
  return response
}

/** Reads the JSON payloads of a server-sent event stream. */
export async function* readEvents(
  body: ReadableStream<Uint8Array>,
  // Each company sends its own shapes, so callers check the few fields they use.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): AsyncGenerator<Record<string, any>> {
  const reader = body
    .pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>)
    .getReader()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) return
      buffer += value
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop()!
      for (const line of lines) {
        const data = line.startsWith('data:') ? line.slice(5).trim() : ''
        if (data && data !== '[DONE]') yield JSON.parse(data)
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
}

async function embed(settings: Settings, model: string, texts: string[], signal?: AbortSignal) {
  const response = await call(
    settings,
    '/embeddings',
    { model, input: texts, dimensions: EMBEDDING_SIZE },
    signal,
  )
  const result = await response.json()
  const vectors = (result.data as { index: number; embedding: number[] }[])
    .sort((a, b) => a.index - b.index)
    .map((item) => item.embedding)
  if (vectors.length !== texts.length || vectors.some((v) => v.length !== EMBEDDING_SIZE)) {
    throw new ProviderError('bad_embedding')
  }
  return { vectors, tokens: Number(result.usage?.total_tokens ?? 0) }
}

type Segment = { text: string; no_speech_prob?: number; avg_logprob?: number }
/**
 * Speech models invent words for silence. The numbers they report, with the limits of Whisper's
 * own program, show which parts were only silence or noise.
 */
const isSilence = ({ no_speech_prob = 0, avg_logprob = 0 }: Segment) =>
  no_speech_prob > 0.6 && avg_logprob < -1

async function transcribe(
  settings: Settings,
  model: string,
  { sound, type, language }: Recording,
  options: Record<string, string>,
  signal?: AbortSignal,
): Promise<Spoken> {
  const form = new FormData()
  form.set('file', sound, `speech.${type}`)
  form.set('model', model)
  if (language) form.set('language', language)
  for (const [name, value] of Object.entries(options)) form.set(name, value)
  const response = await call(settings, '/audio/transcriptions', form, signal)
  const result = (await response.json()) as {
    text?: unknown
    duration?: unknown
    segments?: Segment[]
  }
  if (typeof result.text !== 'string') throw new ProviderError('bad_transcript')
  const parts = Array.isArray(result.segments) ? result.segments : []
  const text = parts.some(isSilence)
    ? parts
        .filter((part) => !isSilence(part))
        .map((part) => part.text.trim())
        .join(' ')
    : result.text
  const seconds = Number(result.duration)
  return { text: text.trim(), ...(seconds > 0 && { seconds }) }
}

/** OpenAI's Responses API. */
export function openai(settings: Settings): Provider {
  return {
    embed: (model, texts, signal) => embed(settings, model, texts, signal),
    transcribe: (model, recording, signal) => transcribe(settings, model, recording, {}, signal),
    async *generate(request) {
      const response = await call(
        settings,
        '/responses',
        {
          model: request.model,
          instructions: request.system,
          input: request.turns.map((turn) => ({
            role: turn.role,
            content:
              typeof turn.content === 'string'
                ? turn.content
                : turn.content.map((part) =>
                    part.type === 'text'
                      ? { type: 'input_text', text: part.text }
                      : { type: 'input_image', image_url: part.dataUrl },
                  ),
          })),
          max_output_tokens: request.maxOutputTokens,
          reasoning: { effort: request.effort },
          ...(request.schema && {
            text: { format: { type: 'json_schema', strict: true, ...request.schema } },
          }),
          stream: true,
          // Ask the provider not to keep the conversation for later retrieval.
          store: false,
        },
        request.signal,
      )
      for await (const event of readEvents(response.body!)) {
        if (event.type === 'response.output_text.delta') yield { type: 'text', text: event.delta }
        else if (event.type === 'response.refusal.delta') {
          if (request.schema) throw new ProviderError('refused')
          yield { type: 'text', text: event.delta }
        } else if (event.type === 'response.failed' || event.type === 'error') {
          throw new ProviderError('provider_failed')
        } else if (event.type === 'response.completed' || event.type === 'response.incomplete') {
          const usage = event.response?.usage ?? {}
          yield {
            type: 'end',
            incomplete: event.type === 'response.incomplete',
            usage: {
              input: usage.input_tokens ?? 0,
              cached: usage.input_tokens_details?.cached_tokens ?? 0,
              output: usage.output_tokens ?? 0,
            },
          }
          return
        }
      }
      throw new ProviderError('stream_ended')
    },
  }
}

/** Tells Groq's models to think only as much as needed and to keep their thoughts to themselves. */
function groqThinking(model: string, effort: GenerateRequest['effort']) {
  if (model.startsWith('openai/')) return { reasoning_effort: effort, include_reasoning: false }
  if (!model.startsWith('qwen/')) return {}
  return effort === 'low'
    ? { reasoning_effort: 'none' }
    : { reasoning_effort: 'default', reasoning_format: 'hidden' }
}

/** Any provider that offers the widely copied "chat completions" format, such as Groq. */
export function compatible(settings: Settings): Provider {
  const groq = /^https:\/\/api\.groq\.com(\/|$)/.test(settings.baseUrl)
  return {
    embed: (model, texts, signal) => embed(settings, model, texts, signal),
    // The long answer also tells how long the recording was and which parts were silent.
    transcribe: (model, recording, signal) =>
      transcribe(settings, model, recording, { response_format: 'verbose_json' }, signal),
    async *generate(request) {
      // Groq cannot stream an answer that has to follow a schema.
      const stream = !request.schema
      const response = await call(
        settings,
        '/chat/completions',
        {
          model: request.model,
          messages: [
            { role: 'system', content: request.system },
            ...request.turns.map((turn) => ({
              role: turn.role,
              content:
                typeof turn.content === 'string'
                  ? turn.content
                  : turn.content.map((part) =>
                      part.type === 'text'
                        ? { type: 'text', text: part.text }
                        : { type: 'image_url', image_url: { url: part.dataUrl } },
                    ),
            })),
          ],
          max_completion_tokens: request.maxOutputTokens,
          // Other services may refuse fields that they do not know.
          ...(groq && groqThinking(request.model, request.effort)),
          ...(request.schema && {
            response_format: {
              type: 'json_schema',
              json_schema: { strict: true, ...request.schema },
            },
          }),
          stream,
          ...(stream && { stream_options: { include_usage: true } }),
        },
        request.signal,
      )
      let finish: string | null = null
      let usage: Usage = { input: 0, cached: 0, output: 0 }
      for await (const event of stream ? readEvents(response.body!) : [await response.json()]) {
        const choice = event.choices?.[0]
        const text = (choice?.delta ?? choice?.message)?.content
        if (text) yield { type: 'text', text }
        finish = choice?.finish_reason ?? finish
        if (event.usage) {
          usage = {
            input: event.usage.prompt_tokens ?? 0,
            cached: event.usage.prompt_tokens_details?.cached_tokens ?? 0,
            output: event.usage.completion_tokens ?? 0,
          }
        }
      }
      if (!finish) throw new ProviderError('stream_ended')
      yield { type: 'end', usage, incomplete: finish !== 'stop' }
    },
  }
}

/** The small search model inside Supabase's own servers. It is free and cannot write answers. */
export function builtin(run: (text: string) => Promise<number[]>): Provider {
  return {
    async embed(_model, texts) {
      const vectors: number[][] = []
      // One after the other, because the server has little memory.
      for (const text of texts) {
        const short = await run(text)
        if (!short.length || short.length > EMBEDDING_SIZE) throw new ProviderError('bad_embedding')
        // Zeros at the end do not change how similar two vectors are.
        vectors.push([...short, ...new Array<number>(EMBEDDING_SIZE - short.length).fill(0)])
      }
      return { vectors, tokens: 0 }
    },
    generate() {
      throw new ProviderError('not_supported')
    },
    transcribe() {
      throw new ProviderError('not_supported')
    },
  }
}
