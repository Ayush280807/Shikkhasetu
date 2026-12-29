// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { looksLikeImage } from '../../supabase/functions/_shared/picture'
import { parseGrades, parseQuestions } from '../../supabase/functions/assist/schemas'
import { chunkPages, cleanText } from '../../supabase/functions/_shared/chunk'
import { clip, estimateTokens } from '../../supabase/functions/_shared/control'
import {
  chooseLanguage,
  detectLanguage,
  greetingReply,
  requestedLanguage,
} from '../../supabase/functions/_shared/language'
import {
  builtin,
  compatible,
  EMBEDDING_SIZE,
  type GenerateEvent,
  type GenerateRequest,
  openai,
} from '../../supabase/functions/_shared/provider'
import { needsAdvancedModel, removeInvalidCitations } from '../../supabase/functions/tutor/prompt'

describe('language', () => {
  it.each([
    ['Explain binary search in Bengali.', 'bn'],
    ['Explain this algorithm সহজ ভাষায়।', 'bn'],
    ['recursion ko hindi mein samjhao', 'hi'],
    ['বাইনারি সার্চ in English please', 'en'],
    ['বাংলায় বোঝাও', 'bn'],
    ['Translate this from Hindi in Bengali', 'bn'],
  ])('finds the language asked for in "%s"', (text, expected) => {
    expect(requestedLanguage(text)).toBe(expected)
  })
  it.each([
    'Explain binary search',
    'What is a Bengali alphabet?',
    'ভারতের সংবিধানের মৌলিক অধিকারগুলো বোঝাও।',
  ])('does not invent a request in "%s"', (text) => expect(requestedLanguage(text)).toBeNull())
  it.each([
    ['ভারতের সংবিধানের মৌলিক অধিকারগুলো বোঝাও।', 'bn'],
    ['Matrix multiplication kaise karte hain?', 'hi'],
    ['stack er kaj kivabe hoy ektu bujhiye dao', 'bn'],
    ['द्विआधारी खोज क्या है?', 'hi'],
    ['What is the time complexity of merge sort?', 'en'],
    ['Binary search এর complexity কত?', 'bn'],
  ])('detects "%s"', (text, expected) => expect(detectLanguage(text)).toBe(expected))

  it('follows the order: request, preference, detection', () => {
    expect(chooseLanguage('Explain stacks in Bengali', 'hi')).toBe('bn')
    expect(chooseLanguage('Explain stacks', 'hi')).toBe('hi')
    expect(chooseLanguage('স্ট্যাক কী?', null)).toBe('bn')
    // The owner has switched Bengali off.
    expect(chooseLanguage('স্ট্যাক কী?', null, ['en', 'hi'])).toBe('en')
    expect(chooseLanguage('Explain stacks in Bengali', 'hi', ['en', 'hi'])).toBe('hi')
  })
  it('answers plain greetings, but not greetings that contain a question', () => {
    for (const text of ['Hi', 'hello!', 'Good morning', 'নমস্কার', 'नमस्ते'])
      expect(greetingReply(text, 'en'), text).toBeTruthy()
    for (const text of ['Hi, what is a stack?', 'history', 'high'])
      expect(greetingReply(text, 'en'), text).toBeNull()
  })
})

describe('document chunks', () => {
  it('cleans broken words but keeps Bengali text and code layout', () => {
    expect(cleanText('algo-\nrithm\u0000  works')).toBe('algorithm works')
    expect(cleanText('বাংলা   লেখা')).toBe('বাংলা লেখা')
  })
  it('loses no words, stays within size and keeps the page number', () => {
    const words = Array.from({ length: 900 }, (_, i) => `word${i}`)
    const chunks = chunkPages([
      { page: 1, content: words.slice(0, 500).join(' ') },
      { page: 7, content: words.slice(500).join(' ') },
    ])
    const joined = new Set(chunks.flatMap((c) => c.content.split(' ')))
    expect(words.filter((w) => !joined.has(w))).toEqual([])
    expect(Math.max(...chunks.map((c) => c.content.length))).toBeLessThanOrEqual(1200)
    expect(new Set(chunks.map((c) => c.page))).toEqual(new Set([1, 7]))
    expect(chunks.map((c) => c.position)).toEqual(chunks.map((_, i) => i))
  })
  it('removes headers that repeat on every page', () => {
    const pages = Array.from({ length: 6 }, (_, i) => ({
      page: i + 1,
      content: `MAKAUT Syllabus\nUnique content number ${i} for this page`,
    }))
    expect(chunkPages(pages).some((c) => c.content.includes('MAKAUT'))).toBe(false)
  })
  it('finishes on text without any spaces', () => {
    expect(chunkPages([{ page: 1, content: 'x'.repeat(5000) }]).length).toBeLessThan(10)
  })
})

describe('checks on AI output', () => {
  const question = {
    kind: 'mcq' as const,
    prompt: 'What is a stack?',
    options: ['a', 'b', 'c', 'd'],
    correct_option: 1,
    hint: '',
    model_answer: '',
    explanation: '',
    topic_number: 1,
  }
  it('rejects unusable questions', () => {
    const bad = [
      { ...question, options: ['a', 'a', 'b', 'c'] },
      { ...question, correct_option: 7 },
      { ...question, correct_option: null },
    ]
    expect(parseQuestions({ questions: bad }, ['mcq'], 3)).toBeNull()
    expect(parseQuestions({ questions: [question, question] }, ['mcq'], 2)).toHaveLength(1)
    expect(parseQuestions({ questions: [question] }, ['long'], 1)).toBeNull()
  })
  it('keeps marks within range and requires a mark for every answer', () => {
    expect(
      parseGrades(
        {
          grades: [
            { number: 1, score: 99, feedback: '' },
            { number: 2, score: -4, feedback: '' },
          ],
        },
        [5, 5],
      ),
    ).toMatchObject([{ score: 5 }, { score: 0 }])
    expect(parseGrades({ grades: [{ number: 1, score: 1, feedback: '' }] }, [5, 5])).toBeNull()
  })
  it('removes references that do not exist, but leaves code and maths alone', () => {
    expect(removeInvalidCitations('True [1]. False [4]. `a[4]` and $x[3]$ stay.', 1)).toBe(
      'True [1]. False. `a[4]` and $x[3]$ stay.',
    )
  })
  it('checks what a picture file really contains', () => {
    expect(looksLikeImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), 'image/png')).toBe(true)
    expect(looksLikeImage(new TextEncoder().encode('<script>'), 'image/png')).toBe(false)
  })
  it('estimates Bengali as costing more tokens than English', () => {
    expect(estimateTokens('বাংলা লেখা')).toBeGreaterThan(estimateTokens('aaaaa aaaa'))
  })
  it('shortens a text without breaking a letter', () => {
    expect(clip('short', 10)).toBe('short')
    expect(clip('a'.repeat(90), 10)).toBe(`${'a'.repeat(30)}…`)
    expect(clip('বাংলা লেখা', 3)).toBe('বাং…')
    expect(clip('😀😀', 3)).toBe('😀…')
    expect(clip('any text', Infinity)).toBe('any text')
  })
  it('sends only demanding questions to the stronger model', () => {
    expect(needsAdvancedModel('What is a queue?')).toBe(false)
    expect(needsAdvancedModel('Prove that vertex cover is NP-complete')).toBe(true)
  })
})

describe('provider protocols', () => {
  const sse = (events: object[]) => async () => {
    const text = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('')
    // Cut into odd pieces, because real network data does not arrive in whole lines.
    const pieces = text.match(/[\s\S]{1,37}/g)!
    return new Response(
      new ReadableStream({
        start(c) {
          pieces.forEach((p) => c.enqueue(new TextEncoder().encode(p)))
          c.close()
        },
      }),
    )
  }
  const request: GenerateRequest = {
    model: 'm',
    system: 's',
    turns: [{ role: 'user', content: 'q' }],
    maxOutputTokens: 100,
    effort: 'low',
  }
  const collect = async (stream: AsyncGenerator<GenerateEvent>) => {
    const events: GenerateEvent[] = []
    for await (const event of stream) events.push(event)
    return events
  }
  const settings = (events: object[]) => ({
    baseUrl: 'http://ai',
    apiKey: 'k',
    fetch: sse(events) as typeof fetch,
  })

  it('reads an OpenAI stream, including one that was cut off', async () => {
    const usage = { input_tokens: 10, input_tokens_details: { cached_tokens: 4 }, output_tokens: 5 }
    const events = await collect(
      openai(
        settings([
          { type: 'response.created' },
          { type: 'response.output_text.delta', delta: 'আমি ' },
          { type: 'response.output_text.delta', delta: 'answer' },
          { type: 'response.incomplete', response: { usage } },
        ]),
      ).generate(request),
    )
    expect(events).toEqual([
      { type: 'text', text: 'আমি ' },
      { type: 'text', text: 'answer' },
      { type: 'end', incomplete: true, usage: { input: 10, cached: 4, output: 5 } },
    ])
  })
  it('treats a failed or broken stream as an error', async () => {
    await expect(
      collect(openai(settings([{ type: 'response.failed' }])).generate(request)),
    ).rejects.toThrow('provider_failed')
    await expect(
      collect(
        openai(settings([{ type: 'response.output_text.delta', delta: 'x' }])).generate(request),
      ),
    ).rejects.toThrow('stream_ended')
  })
  it('reads a chat-completions stream', async () => {
    const events = await collect(
      compatible(
        settings([
          { choices: [{ delta: { content: 'Hi' } }] },
          { choices: [{ delta: {}, finish_reason: 'length' }] },
          { choices: [], usage: { prompt_tokens: 3, completion_tokens: 2 } },
        ]),
      ).generate(request),
    )
    expect(events.at(-1)).toEqual({
      type: 'end',
      incomplete: true,
      usage: { input: 3, cached: 0, output: 2 },
    })
  })
  it('knows Groq only by its real address', async () => {
    const sent: string[] = []
    for (const baseUrl of ['https://api.groq.com/openai/v1', 'https://api.groq.com.test/v1'])
      await collect(
        compatible({
          baseUrl,
          apiKey: 'k',
          fetch: (async (_url: string, init: RequestInit) => {
            sent.push(init.body as string)
            return Response.json({
              choices: [{ message: { content: '{}' }, finish_reason: 'stop' }],
            })
          }) as typeof fetch,
        }).generate({
          ...request,
          schema: { name: 'x', schema: {} },
          model: 'openai/gpt-oss-120b',
        }),
      )
    expect(sent.map((body) => body.includes('include_reasoning'))).toEqual([true, false])
  })
  it('gives Groq what it needs, and other services nothing they do not know', async () => {
    const sent: Record<string, unknown>[] = []
    const answer = {
      choices: [{ message: { content: '{"a":1}' }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 7, completion_tokens: 3 },
    }
    const at = (baseUrl: string) =>
      compatible({
        baseUrl,
        apiKey: 'k',
        fetch: (async (_url: string, init: RequestInit) => {
          sent.push(JSON.parse(init.body as string))
          return Response.json(answer)
        }) as typeof fetch,
      })
    const schema = { name: 'x', schema: {} }
    const events = await collect(
      at('https://api.groq.com/openai/v1').generate({
        ...request,
        schema,
        model: 'openai/gpt-oss-120b',
      }),
    )
    // An answer with a schema comes in one piece.
    expect(events).toEqual([
      { type: 'text', text: '{"a":1}' },
      { type: 'end', incomplete: false, usage: { input: 7, cached: 0, output: 3 } },
    ])
    expect(sent[0]).toMatchObject({
      stream: false,
      reasoning_effort: 'low',
      include_reasoning: false,
      max_completion_tokens: 100,
      response_format: { json_schema: { strict: true } },
    })
    await collect(at('https://other.test/v1').generate({ ...request, schema }))
    expect(sent[1]).not.toHaveProperty('include_reasoning')
    // Another family of models has other names for the same thing.
    for (const effort of ['low', 'medium'] as const)
      await collect(
        at('https://api.groq.com/openai/v1').generate({
          ...request,
          schema,
          effort,
          model: 'qwen/qwen3.8-27b',
        }),
      )
    expect(sent[2]).toMatchObject({ reasoning_effort: 'none' })
    expect(sent[3]).toMatchObject({ reasoning_effort: 'default', reasoning_format: 'hidden' })
    expect(sent[2]).not.toHaveProperty('include_reasoning')
  })
  it('waits only briefly for a busy provider, and passes on how long it asked for', async () => {
    let calls = 0
    const busy = (seconds: string) =>
      compatible({
        baseUrl: 'http://ai',
        apiKey: 'k',
        fetch: (async () => {
          calls++
          return new Response('{}', { status: 429, headers: { 'retry-after': seconds } })
        }) as unknown as typeof fetch,
      }).generate(request)
    await expect(collect(busy('0'))).rejects.toMatchObject({ code: 'http_429' })
    expect(calls).toBe(2)
    await expect(collect(busy('900'))).rejects.toMatchObject({ code: 'http_429', wait: 900 })
    expect(calls).toBe(3)
  })
  it('makes the free search vectors as long as the paid ones', async () => {
    const provider = builtin(async (text) => [text.length, 0.5])
    const { vectors } = await provider.embed('gte-small', ['ab', 'abc'])
    expect(vectors.map((v) => v.length)).toEqual([EMBEDDING_SIZE, EMBEDDING_SIZE])
    expect(vectors[1]!.slice(0, 4)).toEqual([3, 0.5, 0, 0])
    await expect(builtin(async () => []).embed('gte-small', ['x'])).rejects.toThrow('bad_embedding')
  })
  it('never includes the provider’s own error text', async () => {
    const provider = openai({
      baseUrl: 'http://ai',
      apiKey: 'k',
      fetch: (async () => new Response('key sk-secret is wrong', { status: 401 })) as typeof fetch,
    })
    await expect(collect(provider.generate(request))).rejects.toThrow(/^http_401$/)
  })
})
