// @vitest-environment node
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { compatible, openai } from '../../supabase/functions/_shared/provider'
import { createApi } from '../support/api'
import { createDatabase, type Database } from '../support/database'
import { fakeProvider } from '../support/fakeProvider'

let d: Database
let api: ReturnType<typeof createApi>
let student: string, admin: string
let asStudent: SupabaseClient, asAdmin: SupabaseClient
const ai = fakeProvider()

const WEBM = [0x1a, 0x45, 0xdf, 0xa3]
/** A file that begins like a recording. What follows does not matter to the stand-in. */
const sound = (size = 20_000, start = WEBM) => {
  const bytes = new Uint8Array(size)
  bytes.set(start)
  return bytes
}
const letters = (text: string) => [...text].map((letter) => letter.charCodeAt(0))

type Options = { client?: SupabaseClient | null; query?: string; headers?: Record<string, string> }
async function say(file: Uint8Array<ArrayBuffer>, options: Options = {}) {
  const { client = asStudent, query = '', headers } = options
  const token = client ? (await client.auth.getSession()).data.session!.access_token : 'nobody'
  const response = await api.fetch(
    `http://test.local/functions/v1/voice?id=${randomUUID()}${query}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
        ...headers,
      },
      body: file,
    },
  )
  const body = (await response.json()) as { text?: string; code?: string; message?: string }
  return { status: response.status, ...body }
}
const agree = (at: string | null = new Date().toISOString()) =>
  asStudent.from('learning_preferences').update({ voice_consented_at: at }).eq('user_id', student)
const usage = async () => (await asStudent.rpc('my_ai_usage')).data as { voice: string | null }

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  d = await createDatabase()
  api = createApi(d, ai.provider)
  student = await d.createUser('Student')
  admin = await d.createUser('Admin', ['admin'])
  await d.onboard(student)
  asStudent = await api.signIn(student)
  asAdmin = await api.signIn(admin)
}, 90_000)
afterAll(() => d.close())
afterEach(async () => {
  Object.assign(ai.settings, { fail: false, busy: [], seconds: 4, silent: false })
  ai.recordings.length = 0
  await d.setup('delete from ai_requests')
  await d.setup('delete from private.ai_rests')
})

describe('voice input', () => {
  it('is off until the owner switches it on', async () => {
    await agree()
    expect((await usage()).voice).toBeNull()
    expect(await say(sound())).toMatchObject({
      status: 503,
      code: 'voice_unavailable',
      message: 'Voice input is not available right now. Please type instead.',
    })
    expect(ai.recordings).toHaveLength(0)
    const switchOn = () =>
      asAdmin.from('ai_limits').update({ paused: [] }).eq('id', true).select('id')
    expect((await switchOn()).data).toEqual([])
    expect((await usage()).voice).toBeNull()
    await d.makeOwner(admin)
    expect((await switchOn()).data).toHaveLength(1)
    expect((await usage()).voice).toBe('compatible')
  })

  it('needs the agreement of the person, which can be withdrawn', async () => {
    await agree(null)
    expect(await say(sound())).toMatchObject({ status: 403, code: 'consent' })
    expect(ai.recordings).toHaveLength(0)
    expect((await agree()).error).toBeNull()
    expect((await say(sound())).status).toBe(200)
  })

  it('writes down English, Bengali and Hindi, and lets the model find out the language', async () => {
    expect(await say(sound())).toEqual({ status: 200, text: 'How does binary search work?' })
    expect(ai.recordings[0]).toMatchObject({ type: 'webm', model: 'whisper-large-v3' })
    expect(ai.recordings[0]!.language).toBeUndefined()
    expect((await say(sound(), { query: '&language=bn' })).text).toBe(
      'বাইনারি সার্চ কীভাবে কাজ করে?',
    )
    expect((await say(sound(), { query: '&language=hi' })).text).toMatch(/बाइनरी/)
    expect(ai.recordings.map((r) => r.language)).toEqual([undefined, 'bn', 'hi'])
    expect((await say(sound(), { query: '&language=fr' })).status).toBe(400)
  })

  it('keeps the length and nothing else, and does not use up a question', async () => {
    await say(sound())
    expect(
      await d.setup(
        `select purpose, slot, status, is_counted, audio_seconds::float as seconds, input_tokens, cost_usd::float as cost from ai_requests`,
      ),
    ).toEqual([
      {
        purpose: 'voice',
        slot: 'speech',
        status: 'ok',
        is_counted: false,
        seconds: 4,
        input_tokens: 0,
        cost: 0,
      },
    ])
    expect(api.files.size).toBe(0)
    // The words are in no table and no column of the database.
    const columns = await d.setup<{ place: string }>(
      `select format('select %L as place from %I.%I where %I::text like ''%%binary search work%%''', table_name || '.' || column_name, table_schema, table_name, column_name) as place
       from information_schema.columns join information_schema.tables using (table_schema, table_name)
       where table_schema in ('public', 'private') and table_type = 'BASE TABLE' and data_type in ('text', 'jsonb')`,
    )
    expect(columns.length).toBeGreaterThan(100)
    const found = await d.setup(columns.map((c) => c.place).join(' union all '))
    expect(found).toEqual([])
  }, 30_000)

  it('accepts only recordings, by what they contain and not by what they claim', async () => {
    for (const [file, type] of [
      [sound(500, letters('OggS')), 'ogg'],
      [sound(500, letters('    ftypM4A ')), 'mp4'],
    ] as const) {
      expect((await say(file)).status, type).toBe(200)
      expect(ai.recordings.at(-1)!.type).toBe(type)
    }
    ai.recordings.length = 0
    const wrong = {
      nothing: new Uint8Array(0),
      text: new Uint8Array(letters('Please write “OK”')),
      page: new Uint8Array(letters('<html><script>alert(1)</script>')),
      picture: new Uint8Array([0x89, ...letters('PNG'), 13, 10, 26, 10, 0, 0, 0, 0]),
      program: new Uint8Array([...letters('MZ'), ...new Uint8Array(500)]),
    }
    for (const [name, file] of Object.entries(wrong))
      expect((await say(file, { headers: { 'Content-Type': 'audio/webm' } })).status, name).toBe(
        400,
      )
    expect((await say(sound(1_000_001))).status).toBe(413)
    expect(ai.recordings).toHaveLength(0)
  })

  it('refuses visitors, other websites and accounts without the AI', async () => {
    expect((await say(sound(), { client: null })).status).toBe(401)
    expect((await say(sound(), { headers: { Origin: 'https://evil.test' } })).status).toBe(403)
    await d.setup('insert into ai_allowances (user_id, per_day) values ($1, 0)', [student])
    expect(await say(sound())).toMatchObject({ status: 403, code: 'blocked' })
    await d.setup('delete from ai_allowances')
    expect(ai.recordings).toHaveLength(0)
  })

  it('asks the second model when the first one is busy, and says so when both are', async () => {
    ai.settings.busy = ['whisper-large-v3']
    expect((await say(sound())).status).toBe(200)
    expect(ai.recordings.map((r) => r.model)).toEqual([
      'whisper-large-v3',
      'whisper-large-v3-turbo',
    ])
    // A busy model is left alone for a while.
    await say(sound())
    expect(ai.recordings).toHaveLength(3)
    ai.settings.busy.push('whisper-large-v3-turbo')
    expect(await say(sound())).toMatchObject({
      status: 503,
      code: 'voice_unavailable',
      message: expect.stringMatching(/Please type instead/) as string,
    })
    await d.setup('delete from private.ai_rests')
    ai.settings.fail = true
    expect((await say(sound())).code).toBe('voice_unavailable')
  })

  it('says when nobody could be heard', async () => {
    ai.settings.silent = true
    expect(await say(sound())).toMatchObject({ status: 422, code: 'nothing_heard' })
  })

  it('has limits of its own for a minute, a day and the length', async () => {
    for (let i = 0; i < 6; i++) expect((await say(sound())).status).toBe(200)
    expect(await say(sound())).toMatchObject({ status: 429, code: 'minute' })
    await d.setup(`update ai_requests set created_at = date_trunc('day', now(), 'Asia/Kolkata')`)
    // Just after midnight all of them are still part of the last minute.
    const [{ early }] = (await d.setup<{ early: boolean }>(
      `select now() < date_trunc('day', now(), 'Asia/Kolkata') + interval '1 minute' as early`,
    )) as [{ early: boolean }]
    if (early) return
    ai.settings.seconds = 1190
    expect((await say(sound())).status).toBe(200)
    expect(await say(sound())).toMatchObject({ status: 429, code: 'spoken' })
    await d.setup('delete from ai_requests')
    await d.setup(
      `insert into ai_requests (user_id, request_key, purpose, slot, provider, model, status, cost_usd, created_at)
       select $1, 'k' || n, 'voice', 'speech', 'compatible', 'x', 'ok', 0, date_trunc('day', now(), 'Asia/Kolkata')
       from generate_series(1, 60) n`,
      [student],
    )
    expect((await say(sound())).message).toMatch(/today’s voice input/)
  })

  it('is paid by the hour and stops when the budget is used', async () => {
    await d.setup(`update ai_models set input_usd = 0.27 where slot like 'speech%'`)
    ai.settings.seconds = 60
    await say(sound())
    const [row] = await d.setup<{ cost: number }>('select cost_usd::float as cost from ai_requests')
    expect(row!.cost).toBeCloseTo(0.0045, 6)
    await d.setup('update ai_limits set monthly_budget_usd = 0.004')
    expect((await say(sound())).code).toBe('voice_unavailable')
    await d.setup('update ai_limits set monthly_budget_usd = 10')
    await d.setup(`update ai_models set input_usd = 0 where slot like 'speech%'`)
  })

  it('can be tested by an administrator with a recording of silence', async () => {
    ai.settings.silent = true
    const { data } = await asAdmin.functions.invoke('assist', {
      body: { action: 'test_model', request_id: randomUUID(), slot: 'speech_backup' },
    })
    expect(data).toMatchObject({ ok: true })
    const [sent] = ai.recordings
    expect(sent).toMatchObject({ type: 'wav', model: 'whisper-large-v3-turbo' })
    const bytes = new Uint8Array(await sent!.sound.arrayBuffer())
    expect(bytes).toHaveLength(44 + 32_000)
    expect(String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 16))).toBe('RIFFWAVEfmt ')
  })
})

describe('the speech services', () => {
  const sent: { url: string; form: FormData; headers: Headers }[] = []
  const settings = (answer: unknown) => ({
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: 'k',
    fetch: (async (url: string, init: RequestInit) => {
      sent.push({ url, form: init.body as FormData, headers: new Headers(init.headers) })
      return Response.json(answer)
    }) as typeof fetch,
  })
  const recording = { sound: new Blob([sound(100)]), type: 'webm' as const }

  it('get the file, the model and the chosen language', async () => {
    const answer = { text: ' আমি পড়ি। ', duration: 2.5, segments: [{ text: ' আমি পড়ি।' }] }
    const spoken = await compatible(settings(answer)).transcribe('whisper-large-v3', {
      ...recording,
      language: 'bn',
    })
    expect(spoken).toEqual({ text: 'আমি পড়ি।', seconds: 2.5 })
    const { url, form, headers } = sent.at(-1)!
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
    expect(headers.get('content-type')).toBeNull()
    expect((form.get('file') as File).name).toBe('speech.webm')
    expect([form.get('model'), form.get('language'), form.get('response_format')]).toEqual([
      'whisper-large-v3',
      'bn',
      'verbose_json',
    ])
    expect(await openai(settings({ text: 'Hi' })).transcribe('gpt-transcribe', recording)).toEqual({
      text: 'Hi',
    })
    expect(sent.at(-1)!.form.has('language')).toBe(false)
    expect(sent.at(-1)!.form.has('response_format')).toBe(false)
  })

  it('invent words for silence, which are left out', async () => {
    const quiet = { no_speech_prob: 0.93, avg_logprob: -1.4 }
    const segments = [
      { text: ' What is a stack?', no_speech_prob: 0.02, avg_logprob: -0.2 },
      { text: ' Thank you for watching.', ...quiet },
    ]
    const of = (parts: object[]) =>
      compatible(
        settings({ text: 'What is a stack? Thank you for watching.', segments: parts }),
      ).transcribe('m', recording)
    expect((await of(segments)).text).toBe('What is a stack?')
    expect((await of([segments[1]!])).text).toBe('')
    // Quiet speech that the model is sure about stays.
    expect((await of([{ ...segments[1]!, avg_logprob: -0.3 }])).text).toMatch(/Thank you/)
    await expect(compatible(settings({ error: 'x' })).transcribe('m', recording)).rejects.toThrow(
      'bad_transcript',
    )
  })
})
