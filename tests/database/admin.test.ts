// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let asha: string, bimal: string, teacher: string, admin: string, owner: string

beforeAll(async () => {
  d = await createDatabase()
  asha = await d.createUser('Asha')
  bimal = await d.createUser('Bimal')
  teacher = await d.createUser('Teacher', ['teacher'])
  admin = await d.createUser('Admin', ['admin'])
  owner = await d.createUser('Owner')
  await d.makeOwner(owner)
  await d.onboard(asha)
  await d.onboard(bimal)
}, 60_000)
afterAll(() => d.close())

const denied = /permission|only/i
const lastLog = async () =>
  (
    await d.as<{ action: string; details: Record<string, unknown> }>(
      owner,
      'select action, details from activity_logs order by id desc limit 1',
    )
  )[0]!
const begin = async (user: string, purpose = 'tutor') =>
  (
    await d.asService<{ r: { id?: number; error?: string } }>(
      `select begin_ai_request($1, $2, $3, 'default', 100) as r`,
      [user, randomUUID(), purpose],
    )
  )[0]!.r

it('refuses every administrator function to everyone else', async () => {
  const functions = await d.setup<{ call: string }>(
    `select format('%I(%s)', proname, (select string_agg(case format_type(t, null)
         when 'uuid' then quote_literal('${asha}') || '::uuid' when 'boolean' then 'true' when 'integer' then '10'
         when 'app_role' then '''admin''::public.app_role' when 'account_status' then '''suspended''::public.account_status'
         else '''''' end, ', ' order by n) from unnest(proargtypes::oid[]) with ordinality as a(t, n))) as call
     from pg_proc where pronamespace = 'public'::regnamespace and proname like 'admin\\_%'
       and has_function_privilege('authenticated', oid, 'execute')`,
  )
  expect(functions.length).toBeGreaterThan(9)
  for (const { call } of functions) {
    for (const [who, level] of [
      [asha, 'aal2'],
      [teacher, 'aal2'],
      // An administrator who has not entered the code from the authenticator app.
      [admin, 'aal1'],
    ] as const)
      await expect(d.as(who, `select * from ${call}`, [], level), call).rejects.toThrow(denied)
    await expect(d.as(null, `select * from ${call}`), call).rejects.toThrow(denied)
  }
  for (const table of ['platform_settings', 'ai_limits']) {
    const column = table === 'ai_limits' ? 'is_enabled' : 'signups_open'
    for (const who of [teacher, admin])
      expect(await d.as(who, `update ${table} set ${column} = false returning 1`)).toEqual([])
  }
  expect(await d.as(teacher, 'select * from ai_allowances')).toEqual([])
  await expect(
    d.as(asha, `insert into ai_allowances (user_id, per_day) values ($1, 1000)`, [asha]),
  ).rejects.toThrow(denied)
})

describe('switches', () => {
  const set = (values: string) => d.as(owner, `update platform_settings set ${values}`)

  it('close registration where accounts are made', async () => {
    await set('signups_open = false')
    await expect(d.createUser('Late')).rejects.toThrow(/cannot be created right now/)
    // Visitors can see it, so the page can explain it.
    expect(await d.as(null, 'select signups_open from platform_settings')).toEqual([
      { signups_open: false },
    ])
    await set('signups_open = true')
    expect(await d.createUser('Later')).toBeTruthy()
  })

  it('close teacher applications, but not for approved teachers', async () => {
    await set('teacher_applications_open = false')
    const apply = (user: string) =>
      d.as(user, `select apply_as_teacher('Test College', 'Algorithms')`)
    await expect(apply(asha)).rejects.toThrow(/closed right now/)
    await set('teacher_applications_open = true')
    await apply(asha)
    await d.as(admin, 'select review_teacher($1, true)', [asha])
    await set('teacher_applications_open = false')
    await apply(asha)
    await d.as(admin, 'select review_teacher($1, false)', [asha])
    await expect(apply(asha)).rejects.toThrow(/closed right now/)
    await set('teacher_applications_open = true')
  })

  it('pause one AI feature and leave the others on', async () => {
    await d.as(owner, `update ai_limits set paused = '{tutor}'`)
    expect((await begin(asha)).error).toBe('paused')
    expect((await begin(asha, 'grading')).id).toBeTruthy()
    expect(
      (await d.as<{ r: { paused: string[] } }>(asha, 'select my_ai_usage() as r'))[0]!.r.paused,
    ).toEqual(['tutor'])
    await expect(d.as(owner, `update ai_limits set paused = '{everything}'`)).rejects.toThrow()
    await d.as(owner, `update ai_limits set paused = '{}'`)
  })

  it('are written to the log with the old and the new value', async () => {
    await d.as(owner, 'update ai_limits set per_day = 33')
    expect(await lastLog()).toEqual({
      action: 'ai_limits.update',
      details: { per_day: '20 → 33' },
    })
    await d.as(owner, `update ai_models set is_enabled = false where slot = 'backup'`)
    expect((await lastLog()).details).toEqual({ slot: 'backup', is_enabled: 'true → false' })
    const [{ n: before }] = (await d.setup<{ n: number }>(
      'select count(*)::int as n from activity_logs',
    )) as [{ n: number }]
    // Saving without a change is not worth an entry.
    await d.as(owner, 'update ai_limits set per_day = 33')
    expect(await d.setup('select count(*)::int as n from activity_logs')).toEqual([{ n: before }])
    await d.as(owner, 'update ai_limits set per_day = 20')
  })
})

describe('one account', () => {
  const allow = (user: string, number: number | null) =>
    d.as(admin, 'select admin_set_ai_allowance($1, $2)', [user, number])

  it('can get more or fewer AI requests, or none', async () => {
    await allow(bimal, 0)
    expect((await begin(bimal)).error).toBe('blocked')
    expect((await begin(asha)).error).toBeUndefined()
    await allow(bimal, 1)
    expect((await begin(bimal)).id).toBeTruthy()
    expect((await begin(bimal)).error).toBe('day')
    expect((await d.as<{ r: object }>(bimal, 'select my_ai_usage() as r'))[0]!.r).toMatchObject({
      per_day: 1,
      used_today: 1,
    })
    await allow(bimal, null)
    expect((await begin(bimal)).id).toBeTruthy()
    await expect(allow(bimal, 5000)).rejects.toThrow()
  })

  it('is signed out everywhere when it is suspended or an administrator asks for it', async () => {
    const open = async () =>
      (await d.setup('select 1 from auth.sessions where user_id = $1', [bimal])).length
    const signIn = () => d.setup('insert into auth.sessions (user_id) values ($1), ($1)', [bimal])
    await signIn()
    expect(await d.as(admin, 'select admin_end_sessions($1) as n', [bimal])).toEqual([{ n: 2 }])
    expect(await open()).toBe(0)
    await signIn()
    await d.as(admin, `select admin_set_status($1, 'suspended')`, [bimal])
    expect(await open()).toBe(0)
    await d.as(admin, `select admin_set_status($1, 'active')`, [bimal])
    await expect(d.as(admin, 'select admin_end_sessions($1)', [admin])).rejects.toThrow(/Settings/)
  })

  it('shows numbers and never private text', async () => {
    const [session] = await d.as<{ id: string }>(
      bimal,
      `insert into learning_sessions (title) values ('My secret title') returning id`,
    )
    await d.asService(
      `select save_exchange($1, $2, 'My secret question', 'A secret answer', 'en', '[]', false)`,
      [bimal, session!.id],
    )
    const [row] = await d.as<{ r: Record<string, unknown> }>(admin, 'select admin_user($1) as r', [
      bimal,
    ])
    expect(row!.r).toMatchObject({
      email: 'bimal@example.test',
      conversations: 1,
      roles: ['student'],
      has_two_step: false,
      ai_allowance: null,
      study: { admission_year: 2025, semester: 3 },
    })
    expect(JSON.stringify(row!.r)).not.toMatch(/secret/i)
    expect((row!.r.log as { action: string }[]).map((entry) => entry.action)).toContain(
      'user.suspended',
    )
    expect(await d.as(admin, 'select admin_user($1) as r', [randomUUID()])).toEqual([{ r: null }])
    for (const table of ['messages', 'learning_sessions', 'learning_summaries', 'uploads'])
      expect(await d.as(admin, `select * from ${table}`), table).toEqual([])
  })
})

it('finds accounts by role and state', async () => {
  const list = async (role: string | null, state: string | null, search = '') =>
    (
      await d.as<{ full_name: string }>(
        admin,
        'select full_name from admin_list_users($1, 25, 0, $2, $3)',
        [search, role, state],
      )
    ).map((user) => user.full_name)
  // On a fast computer both accounts are made in the same millisecond, and the newest comes first.
  await d.setup(`update profiles set created_at = created_at - interval '1 minute' where id = $1`, [
    admin,
  ])
  // The owner is an administrator as well.
  expect(await list('admin', null)).toEqual(['Owner', 'Admin'])
  expect(await list('owner', null)).toEqual(['Owner'])
  expect(await list(null, 'suspended')).toEqual([])
  await d.setup(`update auth.users set email_confirmed_at = null where id = $1`, [bimal])
  expect(await list(null, 'unconfirmed')).toHaveLength(1)
  await d.setup(`update auth.users set email_confirmed_at = now() where id = $1`, [bimal])
  expect(await list('teacher', 'new', 'TEACH')).toEqual(['Teacher'])
  // The website that is live today calls it with three values.
  expect(await d.as(admin, `select * from admin_list_users('', 1, 0)`)).toHaveLength(1)
})

it('shows every class, and can close one', async () => {
  const [group] = await d.as<{ id: string; join_code: string }>(
    teacher,
    `insert into classes (name) values ('CSE A') returning id, join_code`,
  )
  await d.as(asha, 'select join_class($1)', [group!.join_code])
  expect(await d.as(admin, `select name, teacher, students from admin_classes('cse')`)).toEqual([
    { name: 'CSE A', teacher: 'Teacher', students: 1 },
  ])
  await d.as(admin, 'select admin_archive_class($1, true)', [group!.id])
  expect(await d.as(bimal, 'select join_class($1) as id', [group!.join_code])).toEqual([
    { id: null },
  ])
  expect(await lastLog()).toEqual({ action: 'class.archive', details: { name: 'CSE A' } })
})

it('counts real activity in the figures', async () => {
  const [row] = await d.as<{
    r: {
      active_people: number
      by_day: { day: string; joined: number; active: number; asked: number }[]
      streams: { name: string; students: number }[]
      features: { name: string; requests: number }[]
    }
  }>(admin, 'select admin_dashboard(7) as r')
  const { active_people, by_day, streams, features } = row!.r
  expect(by_day).toHaveLength(7)
  const today = by_day.at(-1)!
  const [people] = await d.setup<{ n: number }>('select count(*)::int as n from profiles')
  expect(today.joined).toBe(people!.n)
  expect(active_people).toBe(2)
  expect(today.active).toBe(2)
  expect(today.asked).toBe(features.reduce((sum, feature) => sum + feature.requests, 0))
  expect(streams).toEqual([{ name: expect.stringContaining('AI'), students: 2 }])

  const [system] = await d.as<{ r: Record<string, number> }>(admin, 'select admin_system() as r')
  expect(system!.r).toMatchObject({
    accounts: people!.n,
    administrators: 2,
    administrators_ready: 0,
    suspended: 0,
    failures_24h: 0,
  })
  expect(system!.r.database_bytes).toBeGreaterThan(1_000_000)
})
