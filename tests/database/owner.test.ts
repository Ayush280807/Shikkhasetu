// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let student: string, teacher: string, reviewer: string, admin: string, second: string, owner: string

beforeAll(async () => {
  d = await createDatabase()
  // The owner registers last. Being first must never matter.
  student = await d.createUser('Student')
  teacher = await d.createUser('Teacher', ['teacher'])
  reviewer = await d.createUser('Reviewer', ['reviewer'])
  admin = await d.createUser('Admin', ['admin'])
  second = await d.createUser('Second', ['admin'])
  owner = await d.createUser('Owner')
  await d.onboard(student)
}, 60_000)
beforeEach(() => sync('owner@example.test'))
afterAll(() => d.close())

const denied = /permission|only the owner|not on the website|row-level security/i
const sync = async (email: string) =>
  (await d.asService<{ id: string | null }>('select sync_owner($1) as id', [email]))[0]!.id
const owners = async () =>
  (await d.setup<{ user_id: string }>(`select user_id from user_roles where role = 'owner'`)).map(
    (row) => row.user_id,
  )
const setRole = (who: string, target: string, role: string, grant = true) =>
  d.as(who, `select admin_set_role($1, $2::public.app_role, $3)`, [target, role, grant])

describe('the owner', () => {
  it('is the account with the confirmed address from the settings of the server', async () => {
    expect(await owners()).toEqual([owner])
    expect(
      await d.as(owner, 'select role from user_roles where user_id = $1 order by role', [owner]),
    ).toEqual([{ role: 'student' }, { role: 'admin' }, { role: 'owner' }])
    // Capital letters and spaces make no difference.
    expect(await sync('  Owner@Example.TEST ')).toBe(owner)
  })

  it('changes when the settings change, and the former one loses the role', async () => {
    expect(await sync('second@example.test')).toBe(second)
    expect(await owners()).toEqual([second])
    await expect(setRole(owner, student, 'admin')).rejects.toThrow(denied)
    expect(await sync('')).toBeNull()
    expect(await owners()).toEqual([])
    expect(await sync('nobody@example.test')).toBeNull()
    expect(await owners()).toEqual([])
    expect(await sync('owner@example.test')).toBe(owner)
    expect(
      await d.as(
        owner,
        `select action, entity_id, details->>'by' as by from activity_logs
           where details->>'role' = 'owner' order by id desc limit 2`,
      ),
    ).toEqual([
      { action: 'role.grant', entity_id: owner, by: 'server settings' },
      { action: 'role.revoke', entity_id: second, by: 'server settings' },
    ])
  })

  it('needs a confirmed address, an active account and the second step', async () => {
    const late = await d.createUser('Late')
    await d.setup('update auth.users set email_confirmed_at = null where id = $1', [late])
    expect(await sync('late@example.test')).toBeNull()
    await d.setup(`update auth.users set email_confirmed_at = now() where id = $1`, [late])
    await d.setup(`update profiles set status = 'suspended' where id = $1`, [late])
    expect(await sync('late@example.test')).toBeNull()

    await sync('owner@example.test')
    const save = 'update platform_settings set signups_open = signups_open returning 1'
    expect(await d.as(owner, save, [], 'aal1')).toEqual([])
    expect(await d.as(owner, save)).toHaveLength(1)
    await expect(
      d.as(owner, `select admin_set_role($1, 'admin', true)`, [student], 'aal1'),
    ).rejects.toThrow(denied)
  })

  it('has no power after the address of the account changed', async () => {
    await d.setup(`update auth.users set email = 'moved@example.test' where id = $1`, [owner])
    await expect(setRole(owner, student, 'admin')).rejects.toThrow(denied)
    expect(await d.as(owner, 'update ai_limits set per_day = 1 returning 1')).toEqual([])
    // Someone who takes the old address has to confirm it, and the server has to be asked again.
    await d.setup(`update auth.users set email = 'owner@example.test' where id = $1`, [owner])
  })

  it('cannot be made on the website, by nobody', async () => {
    for (const who of [student, teacher, reviewer, admin, owner]) {
      await expect(setRole(who, who, 'owner')).rejects.toThrow(denied)
      await expect(setRole(who, student, 'owner')).rejects.toThrow(denied)
      await expect(d.as(who, `select sync_owner('student@example.test')`)).rejects.toThrow(denied)
      await expect(
        d.as(who, `insert into user_roles (user_id, role) values ($1, 'owner')`, [who]),
      ).rejects.toThrow(denied)
      await expect(
        d.as(who, `update user_roles set role = 'owner' where user_id = $1`, [who]),
      ).rejects.toThrow(denied)
      await expect(d.as(who, 'select * from private.owner_config')).rejects.toThrow(denied)
    }
    await expect(d.as(null, `select sync_owner('student@example.test')`)).rejects.toThrow(denied)
    await expect(setRole(admin, owner, 'owner', false)).rejects.toThrow(denied)
    expect(await owners()).toEqual([owner])
  })

  it('is not given by registering with a wish for it', async () => {
    const [made] = await d.setup<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data)
         values ('wish@example.test', '{"role": "owner", "roles": ["admin", "owner"], "full_name": "Wish"}') returning id`,
    )
    expect(await d.setup('select role from user_roles where user_id = $1', [made!.id])).toEqual([
      { role: 'student' },
    ])
  })
})

describe('an ordinary administrator', () => {
  it('cannot make, remove, suspend or log out administrators', async () => {
    await expect(setRole(admin, student, 'admin')).rejects.toThrow(denied)
    await expect(setRole(admin, admin, 'admin')).rejects.toThrow(denied)
    for (const target of [second, owner]) {
      await expect(setRole(admin, target, 'admin', false)).rejects.toThrow(denied)
      await expect(
        d.as(admin, `select admin_set_status($1, 'suspended')`, [target]),
      ).rejects.toThrow(denied)
      await expect(d.as(admin, 'select admin_end_sessions($1)', [target])).rejects.toThrow(denied)
    }
    // Teachers and reviewers are their job.
    await setRole(admin, student, 'reviewer')
    await setRole(admin, student, 'reviewer', false)
    await setRole(owner, student, 'admin')
    await setRole(owner, student, 'admin', false)
  })

  it('cannot change the AI settings, the budget or the platform settings', async () => {
    for (const change of [
      'update ai_limits set monthly_budget_usd = 999 returning 1',
      'update ai_models set is_enabled = false returning 1',
      `update platform_settings set notice = 'Hello' returning 1`,
    ])
      expect(await d.as(admin, change), change).toEqual([])
    await expect(d.as(admin, `select use_ai_preset('openai')`)).rejects.toThrow(denied)
    // Reading helps them to answer questions.
    expect(await d.as(admin, 'select per_day from ai_limits')).toHaveLength(1)
  })

  it('has to have a confirmed address', async () => {
    const half = await d.createUser('Half')
    await d.setup('update auth.users set email_confirmed_at = null where id = $1', [half])
    await expect(setRole(owner, half, 'admin')).rejects.toThrow(/not confirmed/)
    await expect(setRole(owner, half, 'reviewer')).rejects.toThrow(/not confirmed/)
  })
})

describe('a reviewer', () => {
  it('checks and corrects questions and answers reports', async () => {
    const [question] = await d.as<{ id: string; set_id: string }>(
      reviewer,
      'select id, set_id from important_questions limit 1',
    )
    await d.as(reviewer, 'select review_question_set($1, true)', [question!.set_id])
    const correct = `update important_questions set topic = 'Corrected' where id = $1 returning 1`
    expect(await d.as(reviewer, correct, [question!.id])).toHaveLength(1)
    // A correction takes the mark away again, as it does for administrators.
    expect(
      await d.as(reviewer, 'select verification from question_sets where id = $1', [
        question!.set_id,
      ]),
    ).toEqual([{ verification: 'unverified' }])
    await d.as(student, `select report_content('This answer is wrong', null, null, $1)`, [
      question!.id,
    ])
    const [report] = await d.as<{ id: string }>(reviewer, 'select id from content_reports')
    await d.as(reviewer, `select resolve_report($1, 'Corrected')`, [report!.id])
    // Without the second step the role gives nothing.
    expect(await d.as(reviewer, 'select id from content_reports', [], 'aal1')).toEqual([])
    expect(await d.as(reviewer, correct, [question!.id], 'aal1')).toEqual([])
  })

  it('cannot do the work of an administrator', async () => {
    for (const change of [
      `delete from important_questions returning 1`,
      `update question_sets set title = 'Mine' returning 1`,
      `update universities set name = 'Mine' returning 1`,
      `update platform_settings set signups_open = false returning 1`,
    ])
      expect(await d.as(reviewer, change), change).toEqual([])
    for (const call of [
      `admin_set_role('${reviewer}', 'admin', true)`,
      `admin_set_role('${student}', 'teacher', true)`,
      `admin_set_status('${student}', 'suspended')`,
      `admin_list_users('')`,
      `admin_overview()`,
      `review_teacher('${student}', true)`,
      `use_ai_preset('openai')`,
    ])
      await expect(d.as(reviewer, `select ${call}`), call).rejects.toThrow(denied)
    for (const table of ['messages', 'uploads', 'ai_requests', 'ai_allowances'])
      expect(await d.as(reviewer, `select * from ${table}`), table).toEqual([])
    expect(await d.as(reviewer, 'select id from profiles')).toEqual([{ id: reviewer }])
  })
})

describe('the activity log', () => {
  const entries = (who: string, level?: 'aal1') =>
    d.as<{ actor_id: string | null }>(who, 'select actor_id from activity_logs', [], level)

  it('shows everything to the owner and to the others only their own work', async () => {
    await setRole(admin, student, 'reviewer')
    await setRole(admin, student, 'reviewer', false)
    expect(new Set((await entries(owner)).map((row) => row.actor_id)).size).toBeGreaterThan(2)
    for (const who of [admin, reviewer]) {
      const seen = await entries(who)
      expect(seen.length).toBeGreaterThan(0)
      expect(seen.every((row) => row.actor_id === who)).toBe(true)
      expect(await entries(who, 'aal1')).toEqual([])
    }
    expect(await entries(student)).toEqual([])
    expect(await entries(teacher)).toEqual([])
    expect(await entries(owner, 'aal1')).toEqual([])
  })

  it('cannot be changed by anyone, not even by the server', async () => {
    const changes = [
      `update activity_logs set action = 'nothing'`,
      `update activity_logs set actor_id = null, action = 'nothing'`,
      `update activity_logs set created_at = now()`,
      'delete from activity_logs',
      'truncate activity_logs',
    ]
    const add = `insert into activity_logs (action, entity) values ('fake', 'user')`
    for (const change of changes) {
      for (const who of [student, admin, owner])
        await expect(d.as(who, change), change).rejects.toThrow(denied)
      await expect(d.asService(change), change).rejects.toThrow(denied)
      // The database's own administrator runs into the trigger.
      await expect(d.setup(change), change).rejects.toThrow(/cannot be changed or deleted/)
    }
    for (const who of [student, admin, owner]) await expect(d.as(who, add)).rejects.toThrow(denied)
  })

  it('keeps the entries of someone whose account is deleted', async () => {
    const gone = await d.createUser('Gone', ['admin'])
    await setRole(gone, student, 'teacher')
    await setRole(gone, student, 'teacher', false)
    const count = async () =>
      (await d.setup<{ n: number }>('select count(*)::int as n from activity_logs'))[0]!.n
    const before = await count()
    await d.setup('delete from auth.users where id = $1', [gone])
    expect(await count()).toBeGreaterThanOrEqual(before)
    expect(await d.setup('select 1 from activity_logs where actor_id = $1', [gone])).toEqual([])
  })

  it('notes refused attempts, but only so many that nobody can flood it', async () => {
    for (let i = 0; i < 30; i++)
      await d.asService(`select log_refused($1, 'needs.admin')`, [student])
    expect(
      await d.as(
        owner,
        `select count(*)::int as n, min(outcome) as outcome from activity_logs
           where actor_id = $1 and action = 'needs.admin'`,
        [student],
      ),
    ).toEqual([{ n: 20, outcome: 'refused' }])
    await expect(d.as(student, `select log_refused($1, 'x')`, [teacher])).rejects.toThrow(denied)
  })
})
