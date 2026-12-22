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

export interface Provider {
  generate(request: GenerateRequest): AsyncGenerator<GenerateEvent>
  embed(
    model: string,
    texts: string[],
    signal?: AbortSignal,
  ): Promise<{ vectors: number[][]; tokens: number }>
}

/** A failure with a short code that is safe to log and show. Provider text is never exposed. */
export class ProviderError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export const EMBEDDING_SIZE = 1536

type Settings = { baseUrl: string; apiKey: string; fetch?: typeof fetch }

async function call(settings: Settings, path: string, body: unknown, signal?: AbortSignal) {
  const send = () =>
    (settings.fetch ?? fetch)(`${settings.baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.apiKey}` },
      body: JSON.stringify(body),
      signal,
    })
  let response: Response
  try {
    response = await send()
    // One retry, only for temporary problems and only before any output has been produced.
    if (response.status === 429 || response.status >= 500) {
      await response.body?.cancel()
      await new Promise((resolve) => setTimeout(resolve, 800))
      response = await send()
    }
  } catch (error) {
    throw new ProviderError((error as Error).name === 'TimeoutError' ? 'timeout' : 'network')
  }
  if (!response.ok) {
    await response.body?.cancel()
    throw new ProviderError(`http_${response.status}`)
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

/** OpenAI's Responses API. */
export function openai(settings: Settings): Provider {
  return {
    embed: (model, texts, signal) => embed(settings, model, texts, signal),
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

/** Any provider that offers the widely copied "chat completions" format. */
export function compatible(settings: Settings): Provider {
  return {
    embed: (model, texts, signal) => embed(settings, model, texts, signal),
    async *generate(request) {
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
          max_tokens: request.maxOutputTokens,
          ...(request.schema && {
            response_format: {
              type: 'json_schema',
              json_schema: { strict: true, ...request.schema },
            },
          }),
          stream: true,
          stream_options: { include_usage: true },
        },
        request.signal,
      )
      let finish: string | null = null
      let usage: Usage = { input: 0, cached: 0, output: 0 }
      for await (const event of readEvents(response.body!)) {
        const choice = event.choices?.[0]
        if (choice?.delta?.content) yield { type: 'text', text: choice.delta.content }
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
