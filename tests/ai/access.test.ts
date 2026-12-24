// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { readdirSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApi, PUBLIC } from '../support/api'
import { createDatabase, type Database } from '../support/database'
import { fakeProvider } from '../support/fakeProvider'
import { populate } from '../support/population'

/** Every action of every backend service, tried by people who must not reach it. */
let d: Database
let api: ReturnType<typeof createApi>
let person: (name: string) => string
const clients: Record<string, SupabaseClient> = {}
const ai = fakeProvider()

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  d = await createDatabase()
  person = await populate(d)
  api = createApi(d, ai.provider)
  for (const name of ['student-1', 'student-4', 'teacher-1', 'reviewer-1'])
    clients[name] = await api.signIn(person(name))
  // The password of an administrator without the code from the phone.
  clients['admin-1'] = await api.signIn(person('admin-1'), 'aal1')
}, 120_000)
afterAll(() => d.close())

/** The services that run on the server, as they lie in the project. */
const services = readdirSync('supabase/functions', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name !== '_shared')
  .map((entry) => entry.name)

async function send(service: string, body: object, token?: string) {
  const answer = await api.fetch(`http://test.local/functions/v1/${service}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  })
  return { status: answer.status, text: await answer.text() }
}
const tokenOf = async (name: string) =>
  (await clients[name]!.auth.getSession()).data.session!.access_token
const some = async (sql: string, ...params: unknown[]) =>
  (await d.setup<{ id: string }>(sql, params))[0]!.id

it('there are the seven services that these tests know', () => {
  expect(services).toEqual(['account', 'assist', 'ingest', 'jobs', 'news', 'tutor', 'voice'])
})

it('every service refuses people who are not signed in', async () => {
  const leaving = await api.signIn(person('student-3'))
  const old = (await leaving.auth.getSession()).data.session!.access_token
  await leaving.auth.signOut()
  const [head, , end] = old.split('.')
  const claims = Buffer.from(
    JSON.stringify({ sub: person('admin-1'), aal: 'aal2', role: 'service_role', exp: 9999999999 }),
  ).toString('base64url')
  for (const service of services)
    for (const token of [undefined, 'x', PUBLIC, old, `${head}.${claims}.${end}`])
      expect((await send(service, { action: 'enter' }, token)).status, `${service} ${token}`).toBe(
        401,
      )
})

it('every service refuses a suspended account', async () => {
  const token = await tokenOf('student-4')
  await d.setup(`update profiles set status = 'suspended' where id = $1`, [person('student-4')])
  for (const service of services)
    expect(await send(service, {}, token), service).toMatchObject({ status: 403 })
  await d.setup(`update profiles set status = 'active' where id = $1`, [person('student-4')])
})

it('nobody can send requests without end', async () => {
  const token = await tokenOf('student-1')
  const setUsed = (used: number) =>
    d.setup(
      `insert into private.action_counts (user_id, action, window_start, used)
       values ($1, 'backend', date_trunc('minute', now()), $2)
       on conflict (user_id, action) do update set used = $2, window_start = excluded.window_start`,
      [person('student-1'), used],
    )
  await setUsed(118)
  expect((await send('tutor', {}, token)).status).toBe(400)
  await setUsed(120)
  for (const service of services) {
    const { status, text } = await send(service, {}, token)
    expect(status, service).toBe(429)
    expect(JSON.parse(text)).toMatchObject({ code: 'minute', wait: 60 })
  }
  // Others are not affected.
  expect((await send('tutor', {}, await tokenOf('student-4'))).status).toBe(400)
  await d.setup('delete from private.action_counts')
})

it('nobody can change records without end, but reading goes on', async () => {
  const change = (name: string) =>
    clients[name]!.from('notifications').update({ is_read: true }).eq('user_id', person(name))
  expect((await change('student-1')).error).toBeNull()
  await d.setup(
    `update private.action_counts set used = 300, window_start = date_trunc('minute', now())`,
  )
  const refused = await change('student-1')
  expect(refused).toMatchObject({ status: 429, error: { code: 'PT429' } })
  expect((await clients['student-1']!.rpc('log_staff_visit')).status).toBe(429)
  expect((await clients['student-1']!.rpc('student_dashboard')).error).toBeNull()
  expect((await clients['student-1']!.from('notifications').select('id')).error).toBeNull()
  expect((await change('student-4')).error).toBeNull()
  await d.setup('delete from private.action_counts')
})

describe('actions of the team', () => {
  const target = { user_id: '', confirm: 'student-2@example.test' }
  const actions: [string, object, string[]][] = [
    // Who may not use it: a student, a teacher, a reviewer, and an administrator without the code,
    // who learns with "enter" only whether the owner has to be named.
    ['account', { action: 'enter' }, ['student-1', 'teacher-1']],
    ...['delete_user', 'confirm_email', 'remove_two_step', 'anything'].map(
      (action): [string, object, string[]] => [
        'account',
        { ...target, action },
        ['student-1', 'teacher-1', 'reviewer-1', 'admin-1'],
      ],
    ),
    ['assist', { action: 'status' }, ['student-1', 'teacher-1', 'reviewer-1', 'admin-1']],
    [
      'assist',
      { action: 'test_model', slot: 'default', request_id: randomUUID() },
      ['student-1', 'teacher-1', 'reviewer-1', 'admin-1'],
    ],
    ['ingest', {}, ['student-1', 'teacher-1', 'reviewer-1', 'admin-1']],
    [
      'news',
      { action: 'try', url: 'https://www.example.ac.in/' },
      ['student-1', 'teacher-1', 'reviewer-1', 'admin-1'],
    ],
    [
      'news',
      { action: 'check', id: randomUUID() },
      ['student-1', 'teacher-1', 'reviewer-1', 'admin-1'],
    ],
    [
      'news',
      { action: 'summary', id: randomUUID(), request_id: randomUUID() },
      ['student-1', 'teacher-1', 'admin-1'],
    ],
  ]
  it.each(actions)('%s %o', async (service, body, refused) => {
    const before = ai.requests.length
    for (const name of refused) {
      const wanted = 'user_id' in body ? { ...body, user_id: person('student-2') } : body
      const answer = await send(service, wanted, await tokenOf(name))
      expect(answer.status, `${name}: ${answer.text}`).toBe(403)
    }
    expect(ai.requests).toHaveLength(before)
    expect(
      await d.setup('select 1 from auth.users where id = $1', [person('student-2')]),
    ).toHaveLength(1)
  })
})

it('the records of others cannot be used by naming them', async () => {
  const two = person('student-2')
  const three = person('student-3')
  const token = await tokenOf('student-1')
  const request_id = randomUUID()
  const attempts: [string, object][] = [
    [
      'tutor',
      {
        request_id,
        session_id: await some('select id from learning_sessions where user_id = $1', two),
        message: 'What did I ask before?',
      },
    ],
    [
      'assist',
      {
        action: 'grade_attempt',
        attempt_id: await some('select id from quiz_attempts where user_id = $1', two),
      },
    ],
    [
      'assist',
      {
        action: 'read_image',
        request_id,
        upload_id: await some('select id from uploads where user_id = $1', two),
      },
    ],
    [
      'assist',
      {
        action: 'generate_questions',
        request_id,
        subject_id: await some('select id from subjects where owner_id = $1', three),
        kinds: ['mcq'],
        count: 3,
        difficulty: 1,
        make_quiz: true,
      },
    ],
  ]
  for (const [service, body] of attempts) {
    const { status, text } = await send(service, body, token)
    expect([400, 403, 404], `${service} ${JSON.stringify(body)} ${text}`).toContain(status)
    expect(text).not.toMatch(/student[ -][23]/i)
  }
  expect(ai.requests).toHaveLength(0)
  // Reading papers works only on the papers of the person who asks.
  expect((await send('jobs', {}, token)).status).toBe(200)
  await api.settle()
  const read = JSON.stringify(ai.requests)
  expect(read).not.toMatch(new RegExp(`${two}|${three}`))
})
