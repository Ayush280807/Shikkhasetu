// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database.ts'

let d: Database
let anita: string
let bimal: string
let boss: string

beforeAll(async () => {
  d = await createDatabase()
  anita = await d.createUser('Anita')
  bimal = await d.createUser('Bimal')
  boss = await d.createUser('Boss')
  await d.makeOwner(boss)
  await d.onboard(anita)
  await d.setup(`insert into learning_sessions (user_id, title) values ($1, 'Private')`, [anita])
  await d.setup(
    `insert into storage.objects (bucket_id, name) values ('uploads', $1 || '/11111111-1111-4111-8111-111111111111.png')`,
    [anita],
  )
})
afterAll(() => d.close())

/** What a pass still opens. The same pass is used every time, as a thief would. */
async function opens(login: string | undefined, user = anita) {
  const ask = (sql: string, params: unknown[] = []) =>
    d
      .as(user, sql, params, 'aal2', undefined, login ?? '00000000-0000-4000-8000-000000000000')
      .then((rows) => rows.length)
      .catch((error: { code?: string }) => error.code)
  return {
    profile: await ask('select 1 from profiles where id = $1', [user]),
    conversations: await ask('select 1 from learning_sessions'),
    files: await ask('select 1 from storage.objects'),
    action: await ask(`select join_class('NOTHING1')`),
  }
}
const nothing = { profile: 0, conversations: 0, files: 0, action: '42501' }

describe('a login that was ended', () => {
  it('stops working at once, although the pass of the browser is still valid', async () => {
    const login = await d.logIn(anita)
    expect(await opens(login)).toEqual({ profile: 1, conversations: 1, files: 1, action: 1 })
    await d.setup('delete from auth.sessions where id = $1', [login])
    expect(await opens(login)).toEqual(nothing)
  })

  it('is refused by the web API before anything else happens, also for reading', async () => {
    const login = await d.logIn(anita)
    const ask = (web: 'reads' | 'writes') =>
      d.as(anita, 'select 1 from universities limit 1', [], 'aal1', web, login)
    expect(await ask('reads')).toHaveLength(1)
    await d.setup('delete from auth.sessions where id = $1', [login])
    for (const web of ['reads', 'writes'] as const)
      await expect(ask(web)).rejects.toMatchObject({ code: 'PT401' })
    // Visitors have no login and need none.
    expect(
      await d.as(null, 'select 1 from universities limit 1', [], undefined, 'reads'),
    ).toHaveLength(1)
  })

  it('cannot be replaced by the login of somebody else', async () => {
    expect(await opens(await d.logIn(bimal))).toEqual(nothing)
  })

  it('needs a login at all, and one that has not run out', async () => {
    expect(await opens(undefined)).toEqual(nothing)
    const login = await d.logIn(anita)
    await d.setup(
      `update auth.sessions set not_after = now() - interval '1 second' where id = $1`,
      [login],
    )
    expect(await opens(login)).toEqual(nothing)
  })

  it('also ends for the team, which loses its rights with it', async () => {
    const login = await d.logIn(boss)
    const look = () => d.as(boss, 'select admin_security()', [], 'aal2', undefined, login)
    expect(await look()).toHaveLength(1)
    await d.setup('delete from auth.sessions where id = $1', [login])
    await expect(look()).rejects.toThrow('Only the owner')
  })
})

describe('a forgotten login', () => {
  /** Whether a login that began and was last used so long ago is ended by the timer. */
  async function survives(user: string, began: string, used: string) {
    const login = await d.logIn(user)
    await d.setup(
      `update auth.sessions set created_at = now() - $2::interval, updated_at = now() - $2::interval,
         refreshed_at = (now() - $3::interval) at time zone 'UTC' where id = $1`,
      [login, began, used],
    )
    await d.setup('select private.end_old_logins()')
    return (await d.setup('select 1 from auth.sessions where id = $1', [login])).length === 1
  }

  it('ends after 30 days without use, or after 180 days', async () => {
    expect(await survives(anita, '100 days', '29 days')).toBe(true)
    expect(await survives(anita, '100 days', '31 days')).toBe(false)
    expect(await survives(anita, '181 days', '1 minute')).toBe(false)
  })

  it('ends much earlier for the team', async () => {
    expect(await survives(boss, '6 days', '11 hours')).toBe(true)
    expect(await survives(boss, '6 days', '13 hours')).toBe(false)
    expect(await survives(boss, '8 days', '1 minute')).toBe(false)
  })
})

describe('the activity log', () => {
  const entries = (user: string) =>
    d.setup<{ action: string }>(
      `select action, details from activity_logs where entity_id = $1 and action like 'user.%' order by id`,
      [user],
    )

  it('notes changes that a thief would make, without any value', async () => {
    const user = await d.createUser('Chitra')
    await d.setup(`update auth.users set encrypted_password = 'one' where id = $1`, [user])
    await d.setup(`update auth.users set email = 'new@example.test' where id = $1`, [user])
    await d.setup('update auth.users set last_sign_in_at = now() where id = $1', [user])
    const add = 'insert into auth.mfa_factors (user_id, secret) values ($1, $2)'
    await d.setup(add, [user, 'hidden'])
    await d.setup(`update auth.mfa_factors set status = 'verified' where user_id = $1`, [user])
    await d.setup('delete from auth.mfa_factors where user_id = $1', [user])
    expect(await entries(user)).toEqual(
      ['password_changed', 'email_changed', 'two_step_on', 'two_step_off'].map((name) => ({
        action: `user.${name}`,
        details: {},
      })),
    )
  })

  it('does not get in the way when an account with a second step is deleted', async () => {
    const user = await d.createUser('Dipa')
    await d.setup(`insert into auth.mfa_factors (user_id, status) values ($1, 'verified')`, [user])
    await d.setup('delete from auth.users where id = $1', [user])
    expect(await entries(user)).toEqual([])
    expect(await d.setup('select 1 from auth.mfa_factors where user_id = $1', [user])).toEqual([])
  })

  it('notes that somebody reached a limit, but not each time', async () => {
    const reached = () =>
      d.setup(
        `select details->>'limit' as "limit", outcome from activity_logs where action = 'limit.reached' and actor_id = $1`,
        [bimal],
      )
    const guess = () => d.as(bimal, `select join_class('NOTHING2')`)
    for (let i = 0; i < 19; i++) await guess()
    expect(await reached()).toEqual([])
    await guess()
    await expect(guess()).rejects.toThrow('many times')
    expect(await reached()).toEqual([{ limit: 'join_class', outcome: 'refused' }])
    for (let i = 0; i < 30; i++)
      await d.setup(`select private.within_limit($1, 'try' || $2::int, 1, interval '1 hour')`, [
        bimal,
        i,
      ])
    expect(await reached()).toHaveLength(10)
  })
})

describe('the security page', () => {
  it('counts what happened in a week, only for the owner', async () => {
    await d.setup('update auth.users set recovery_sent_at = now() where id = $1', [anita])
    const [row] = await d.as<{ s: Record<string, unknown> }>(boss, 'select admin_security() as s')
    expect(row!.s).toMatchObject({ tables_without_rules: [], old_logins: 0 })
    expect(row!.s.week).toEqual({
      new_accounts: 4,
      password_resets: 1,
      password_changes: 1,
      two_step_off: 1,
      limits: 1,
      ai_used_up: 0,
    })
    const helper = await d.createUser('Helper', ['admin'])
    await expect(d.as(helper, 'select admin_security()')).rejects.toThrow('Only the owner')
    await expect(d.as(boss, 'select private.security_state()')).rejects.toThrow('permission denied')
  })
})
