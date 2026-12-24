/**
 * Answers like an AI company, in the format that the backend expects from Groq, but with fixed
 * text. With it a load test costs nothing and disturbs nobody. scripts/fake-ai.mjs makes a
 * backend function of it, for a staging project only.
 */
import type { GenerateRequest, Part } from '../../supabase/functions/_shared/provider.ts'
import { fakeProvider } from '../support/fakeProvider.ts'

type Asked = {
  model: string
  stream?: boolean
  messages: {
    role: 'system' | 'user' | 'assistant'
    content: string | { type: string; text?: string; image_url?: { url: string } }[]
  }[]
  response_format?: { json_schema: NonNullable<GenerateRequest['schema']> }
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** `wait` is the time before the first word, `each` the time between two pieces of the text. */
export async function fakeAi(request: Request, { wait = 900, each = 25 } = {}): Promise<Response> {
  const { provider } = fakeProvider()
  const path = new URL(request.url).pathname
  if (path.endsWith('/embeddings')) {
    const { input } = (await request.json()) as { input: string[] }
    const { vectors, tokens } = await provider.embed('fake', input)
    const data = vectors.map((embedding, index) => ({ index, embedding }))
    return Response.json({ data, usage: { total_tokens: tokens } })
  }
  if (path.endsWith('/audio/transcriptions'))
    return Response.json({ text: 'How does binary search work?', duration: 4, segments: [] })
  if (!path.endsWith('/chat/completions')) return new Response(null, { status: 404 })

  const asked = (await request.json()) as Asked
  const [system, ...turns] = asked.messages
  const answers = provider.generate({
    model: asked.model,
    system: system!.content as string,
    turns: turns.map(({ role, content }) => ({
      role: role as 'user' | 'assistant',
      content:
        typeof content === 'string'
          ? content
          : content.map((part): Part =>
              part.image_url
                ? { type: 'image', dataUrl: part.image_url.url }
                : { type: 'text', text: part.text ?? '' },
            ),
    })),
    maxOutputTokens: 1000,
    effort: 'low',
    ...(asked.response_format && { schema: asked.response_format.json_schema }),
  })
  await pause(wait)
  const usage = { prompt_tokens: 1000, completion_tokens: 300 }
  if (!asked.stream) {
    let content = ''
    for await (const piece of answers) if (piece.type === 'text') content += piece.text
    return Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }], usage })
  }
  const text = new TextEncoder()
  const event = (value: object) => text.encode(`data: ${JSON.stringify(value)}\n\n`)
  const body = new ReadableStream<Uint8Array>({
    async start(stream) {
      for await (const piece of answers) {
        if (piece.type !== 'text') continue
        stream.enqueue(event({ choices: [{ delta: { content: piece.text } }] }))
        await pause(each)
      }
      stream.enqueue(event({ choices: [{ delta: {}, finish_reason: 'stop' }] }))
      stream.enqueue(event({ choices: [], usage }))
      stream.enqueue(text.encode('data: [DONE]\n\n'))
      stream.close()
    },
  })
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } })
}
