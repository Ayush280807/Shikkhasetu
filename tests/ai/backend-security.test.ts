// @vitest-environment node
import { randomUUID } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createApi } from '../support/api'
import { createDatabase, type Database } from '../support/database'
import { fakeProvider } from '../support/fakeProvider'

let d: Database
let api: ReturnType<typeof createApi>
let student: string, admin: string
let asStudent: SupabaseClient, asAdmin: SupabaseClient
let subject: string
const ai = fakeProvider()

beforeAll(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  d = await createDatabase()
  api = createApi(d, ai.provider)
  student = await d.createUser('Student')
  admin = await d.createUser('Admin', ['admin'])
  subject = (await d.onboard(student))['PCC-CS301']!
  await d.onboard(admin)
  asStudent = await api.signIn(student)
  asAdmin = await api.signIn(admin)
  await d.setup('update ai_limits set per_minute = 100, per_day = 1000, per_month = 9000')
}, 60_000)
afterAll(() => d.close())

const site = 'https://ours.test'
async function send(
  name: string,
  body: string | ReadableStream,
  client = asStudent,
  headers: Record<string, string> = {},
) {
  const { access_token } = (await client.auth.getSession()).data.session!
  const request = new Request(`http://test.local/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${access_token}`,
      // A browser always sends this. The request object made here does not.
      ...(typeof body === 'string' && { 'Content-Length': String(Buffer.byteLength(body)) }),
      ...headers,
    },
    body,
    ...(typeof body !== 'string' && { duplex: 'half' }),
  } as RequestInit)
  const response = await api.fetch(request)
  return { status: response.status, headers: response.headers, body: await response.json() }
}
const call = (name: string, body: object, client = asStudent) =>
  send(name, JSON.stringify(body), client)

describe('websites', () => {
  const preflight = (origin: string) =>
    api.fetch('http://test.local/functions/v1/tutor', {
      method: 'OPTIONS',
      headers: { Origin: origin },
    })

  it('are refused unless they are on the list, also when the list is empty', async () => {
    for (const list of [[], [site]]) {
      api.context.allowedOrigins = list
      for (const origin of ['https://evil.test', 'null', `${site}.evil.test`, 'http://ours.test']) {
        const answer = await send('assist', '{}', asStudent, { Origin: origin })
        expect(answer.status, origin).toBe(403)
        expect(answer.headers.get('access-control-allow-origin'), origin).toBeNull()
        expect((await preflight(origin)).status, origin).toBe(403)
      }
    }
    const allowed = await preflight(site)
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get('access-control-allow-origin')).toBe(site)
    expect((await send('assist', '{}', asStudent, { Origin: site })).status).toBe(400)
  })
})

describe('large requests', () => {
  const big = JSON.stringify({ action: 'read_image', image: 'x'.repeat(200_000) })

  it('are stopped, also when they do not say how long they are', async () => {
    expect((await send('tutor', big)).status).toBe(413)
    expect((await send('assist', big, asAdmin, { 'Content-Length': '5000000' })).status).toBe(413)
    let sent = 0
    const endless = new ReadableStream({
      pull(controller) {
        sent += 10_000
        controller.enqueue(new Uint8Array(10_000).fill(32))
      },
    })
    expect((await send('assist', endless)).status).toBe(413)
    expect(sent).toBeLessThan(200_000)
  })

  it('are for administrators who import scanned pages', async () => {
    expect((await send('assist', big)).status).toBe(403)
    const image = `data:image/jpeg;base64,${'A'.repeat(200_000)}`
    const page = { action: 'read_image', request_id: randomUUID(), image }
    expect((await call('assist', page, asAdmin)).status).toBe(200)
  })
})

it('does not follow a path out of the person’s own folder', async () => {
  const victim = await d.createUser('Victim')
  const name = `${randomUUID()}.png`
  const picture = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])
  const asVictim = await api.signIn(victim)
  const stored = await asVictim.storage
    .from('uploads')
    .upload(`${victim}/${name}`, new Blob([picture], { type: 'image/png' }))
  expect(stored.error).toBeNull()
  // The database refuses such a row. This is what happens if it ever did not.
  await d.setup('alter table uploads drop constraint uploads_path_shape')
  const [row] = await d.setup<{ id: string }>(
    `insert into uploads (user_id, storage_path, mime_type, byte_size) values ($1, $2, 'image/png', 7) returning id`,
    [student, `${student}/../${victim}/${name}`],
  )
  const before = ai.requests.length
  const answer = await call('assist', {
    action: 'read_image',
    request_id: randomUUID(),
    upload_id: row!.id,
  })
  expect(answer.status).toBe(404)
  expect(ai.requests).toHaveLength(before)
})

it('limits greetings, which use no AI request', async () => {
  const { data } = await asStudent
    .from('learning_sessions')
    .insert({ title: 'Greetings' })
    .select('id')
    .single()
  const greet = () =>
    call('tutor', { session_id: data!.id, message: 'hello', request_id: randomUUID() })
  for (let i = 0; i < 30; i++) expect((await greet()).status).toBe(200)
  expect((await greet()).status).toBe(429)
})

it('asks for each kind of question once, however often it is named', async () => {
  const answer = await call('assist', {
    action: 'generate_questions',
    request_id: randomUUID(),
    subject_id: subject,
    count: 1,
    difficulty: 1,
    language: 'en',
    make_quiz: true,
    kinds: [...Array<string>(5000).fill('mcq'), 'nonsense'],
  })
  expect(answer.status).toBe(200)
  expect(ai.requests.at(-1)!.turns[0]!.content).toContain('Kinds to use: mcq\n')
})

it('tells administrators which AI services have a key, and never the key', async () => {
  expect((await call('assist', { action: 'status' })).status).toBe(403)
  expect((await call('assist', { action: 'status' }, asAdmin)).body).toEqual({
    openai: true,
    compatible: true,
  })
})

describe('deleting an account', () => {
  it('finds every file, also in folders and when there are many', async () => {
    const user = await d.createUser('Collector')
    const client = await api.signIn(user)
    // Folders could be made before version 0.11, and the old loop never ended because of them.
    for (let i = 0; i < 230; i++)
      await d.setup(`insert into storage.objects (bucket_id, name) values ('uploads', $1)`, [
        i < 3 ? `${user}/folder/deeper/${i}.png` : `${user}/${i}.png`,
      ])
    expect((await call('account', { confirm: 'DELETE' }, client)).body).toEqual({ deleted: true })
    expect(
      await d.setup('select 1 from storage.objects where name like $1', [`${user}/%`]),
    ).toEqual([])
  })

  it('needs a recent sign-in', async () => {
    const user = await d.createUser('Away')
    const old = await api.signIn(user, 'aal1', 31)
    // Logging in on another device a moment ago does not make this session a recent one.
    const recent = await api.signIn(user, 'aal1', 5)
    const refused = await call('account', { confirm: 'DELETE' }, old)
    expect(refused).toMatchObject({ status: 403, body: { code: 'sign_in_again' } })
    expect((await call('account', { confirm: 'DELETE' }, recent)).status).toBe(200)
  })
})

describe('an administrator', () => {
  const act = (action: string, user_id: string, confirm?: string, client = asAdmin) =>
    call('account', { action, user_id, confirm }, client)
  const log = async () =>
    (
      await d.setup<{ action: string; actor_id: string; entity_id: string }>(
        'select action, actor_id, entity_id from activity_logs order by id desc limit 1',
      )
    )[0]

  it('is the only one who can change another account', async () => {
    const target = await d.createUser('Target')
    for (const action of ['delete_user', 'confirm_email', 'remove_two_step', 'other']) {
      const confirm = 'target@example.test'
      expect((await act(action, target, confirm, asStudent)).status, action).toBe(403)
      // The role gives nothing without the code from the authenticator app.
      const half = await api.signIn(admin, 'aal1')
      expect((await act(action, target, confirm, half)).status, action).toBe(403)
      expect((await act(action, admin, 'admin@example.test')).status, action).toBe(400)
      expect((await act(action, randomUUID(), confirm)).status, action).toBe(404)
    }
    expect((await act('other', target)).status).toBe(400)
  })

  it('deletes an account only after typing its address, and never an administrator', async () => {
    const target = await d.createUser('Leaver')
    expect((await act('delete_user', target)).status).toBe(400)
    expect((await act('delete_user', target, 'student@example.test')).status).toBe(400)
    expect((await act('delete_user', target, ' Leaver@Example.test ')).body).toEqual({ done: true })
    expect(await d.setup('select 1 from profiles where id = $1', [target])).toEqual([])
    expect(await log()).toEqual({ action: 'user.delete', actor_id: admin, entity_id: target })
  })

  it('cannot act on another administrator. Only the owner can', async () => {
    const colleague = await d.createUser('Colleague', ['admin'])
    const confirm = 'colleague@example.test'
    for (const action of ['delete_user', 'confirm_email', 'remove_two_step'])
      expect((await act(action, colleague, confirm)).status, action).toBe(403)
    const refused = await d.setup<{ action: string; actor_id: string }>(
      `select action, actor_id from activity_logs where outcome = 'refused' order by id desc limit 1`,
    )
    expect(refused).toEqual([{ action: 'remove_two_step.administrator', actor_id: admin }])
    const owner = await d.createUser('Owner')
    await d.makeOwner(owner)
    const asOwner = await api.signIn(owner)
    expect((await act('confirm_email', colleague, undefined, asOwner)).status).toBe(200)
    // The role has to be removed first, so nobody deletes an administrator by accident.
    expect((await act('delete_user', colleague, confirm, asOwner)).status).toBe(409)
    // Nobody can remove the owner's account, not even the owner.
    expect((await act('delete_user', owner, 'owner@example.test')).status).toBe(403)
    expect((await call('account', { confirm: 'DELETE' }, asOwner)).status).toBe(409)
  })

  it('confirms an address, and helps someone who lost their phone', async () => {
    const target = await d.createUser('Helped')
    await d.setup('update auth.users set email_confirmed_at = null where id = $1', [target])
    expect((await act('confirm_email', target)).status).toBe(200)
    expect(
      await d.setup('select email_confirmed_at is not null as ok from auth.users where id = $1', [
        target,
      ]),
    ).toEqual([{ ok: true }])
    await d.setup(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [
      target,
    ])
    expect((await act('remove_two_step', target)).status).toBe(200)
    expect(await d.setup('select 1 from auth.mfa_factors where user_id = $1', [target])).toEqual([])
    expect((await log())!.action).toBe('user.remove_two_step')
  })

  it('has to log in again after half a day', async () => {
    const target = await d.createUser('Later')
    const old = await api.signIn(admin, 'aal2', 13 * 60)
    expect((await act('confirm_email', target, undefined, old)).status).toBe(403)
  })
})

describe('the settings of the owner', () => {
  it('during maintenance let in only the team, a new owner, and whoever leaves', async () => {
    const leaving = await api.signIn(await d.createUser('Leaving'))
    const boss = await api.signIn(await d.createUser('Newboss'))
    await d.setup('update platform_settings set maintenance = true')
    for (const name of ['tutor', 'assist', 'jobs', 'news', 'ingest', 'voice']) {
      const answer = await call(name, { action: 'status' })
      expect([answer.status, answer.body.code], name).toEqual([503, 'maintenance'])
    }
    expect((await call('assist', { action: 'status' }, asAdmin)).status).toBe(200)
    const halfway = await api.signIn(admin, 'aal1')
    expect((await call('assist', { action: 'status' }, halfway)).status).toBe(503)

    // What the account function does for the team is still only for the team.
    const target = await d.setup<{ id: string }>('select id from profiles where id = $1', [student])
    expect(
      (await call('account', { action: 'confirm_email', user_id: target[0]!.id })).status,
    ).toBe(403)
    api.nameOwner('newboss@example.test')
    expect((await call('account', { action: 'enter' }, boss)).body).toMatchObject({
      is_owner: true,
    })
    api.nameOwner('')
    expect((await call('account', { confirm: 'DELETE' }, leaving)).body).toEqual({ deleted: true })
    await d.setup('update platform_settings set maintenance = false')
  })

  it('decide in which languages the AI writes', async () => {
    const ask = (language: string) =>
      call('assist', {
        action: 'exam_answer',
        request_id: randomUUID(),
        question_id: randomUUID(),
        language,
      })
    await d.setup(`update platform_settings set languages = '{en,hi}'`)
    const refused = await ask('bn')
    expect([refused.status, refused.body.message]).toEqual([
      400,
      expect.stringMatching(/not offered/),
    ])
    // English and Hindi get as far as looking for the question, which does not exist.
    for (const language of ['en', 'hi']) expect((await ask(language)).status).toBe(404)
    await d.setup(`update platform_settings set languages = '{en,bn,hi}'`)
  })
})

describe('opening the administration', () => {
  const enter = (client: SupabaseClient) => call('account', { action: 'enter' }, client)

  it('makes the account with the address from the server settings the owner', async () => {
    const boss = await d.createUser('Boss')
    const asBoss = await api.signIn(boss)
    // Without the setting the account is an ordinary one, and the attempt is noted.
    api.nameOwner('')
    expect((await enter(asBoss)).status).toBe(403)
    expect((await enter(asAdmin)).body).toEqual({
      is_owner: false,
      has_owner: false,
      owner_is_named: false,
    })
    api.nameOwner(' Boss@Example.test')
    expect((await enter(asStudent)).status).toBe(403)
    // An ordinary administrator may be first. The role still goes to the right account.
    expect((await enter(asAdmin)).body).toMatchObject({ is_owner: false, has_owner: true })
    expect((await enter(asBoss)).body).toEqual({
      is_owner: true,
      has_owner: true,
      owner_is_named: true,
    })
    const log = `select actor_id from activity_logs where action = 'staff.enter' and actor_id = $1`
    await enter(asBoss)
    // One entry for each time someone logs in, and none without the second step.
    expect(await d.setup(log, [boss])).toHaveLength(1)
    await d.setup(`update activity_logs set actor_id = null where actor_id = $1`, [boss])
    expect((await enter(await api.signIn(boss, 'aal1'))).body).toMatchObject({ is_owner: true })
    expect(await d.setup(log, [boss])).toHaveLength(0)
    // The next setting takes the role away again.
    api.nameOwner('admin@example.test')
    expect((await enter(asBoss)).body).toMatchObject({ is_owner: false, has_owner: true })
    expect(await d.setup(`select user_id from user_roles where role = 'owner'`)).toEqual([
      { user_id: admin },
    ])
    api.nameOwner('')
  })

  it('does not trust an address that is not confirmed', async () => {
    const fake = await d.createUser('Fake')
    const asFake = await api.signIn(fake)
    await d.setup('update auth.users set email_confirmed_at = null where id = $1', [fake])
    api.nameOwner('fake@example.test')
    expect((await enter(asFake)).body).toMatchObject({ is_owner: false, has_owner: false })
    api.nameOwner('')
  })
})
