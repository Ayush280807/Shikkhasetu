// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

/** Each test here repeats an attack that worked before version 0.11. */
let d: Database
let asha: string, bimal: string, teacher: string, admin: string
let subject: string

beforeAll(async () => {
  d = await createDatabase()
  asha = await d.createUser('Asha')
  bimal = await d.createUser('Bimal')
  teacher = await d.createUser('Teacher', ['teacher'])
  admin = await d.createUser('Admin', ['admin'])
  subject = (await d.onboard(asha))['PCC-CS301']!
  await d.onboard(bimal)
}, 60_000)
afterAll(() => d.close())

const tooMany = /many times/

describe('a class test', () => {
  let quiz: string, task: string, question: string
  type Attempt = { now: string; questions: { hint: string; correct_option?: number }[] }
  const read = async (id: string) =>
    (await d.as<{ r: Attempt }>(asha, 'select get_attempt($1) as r', [id]))[0]!.r

  beforeAll(async () => {
    question = (
      await d.as<{ id: string }>(teacher, 'select save_question($1) as id', [
        {
          subject_id: subject,
          kind: 'mcq',
          difficulty: 1,
          prompt: 'Which structure is last in, first out?',
          options: ['Queue', 'Stack'],
          hint: 'Think of plates.',
          points: 1,
          correct_option: 1,
        },
      ])
    )[0]!.id
    quiz = (
      await d.as<{ id: string }>(
        teacher,
        `select save_quiz(null, $1, 'Stacks', 'test', 10, $2) as id`,
        [subject, [question]],
      )
    )[0]!.id
    const [group] = await d.as<{ id: string; join_code: string }>(
      teacher,
      `insert into classes (name) values ('CSE A') returning id, join_code`,
    )
    await d.as(asha, 'select join_class($1)', [group!.join_code])
    task = (
      await d.as<{ id: string }>(
        teacher,
        `insert into assignments (class_id, title, quiz_id, is_published) values ($1, 'Test', $2, true) returning id`,
        [group!.id, quiz],
      )
    )[0]!.id
  })

  it('does not show its questions before the clock starts', async () => {
    expect(await d.as(asha, 'select title from quizzes')).toEqual([{ title: 'Stacks' }])
    expect(await d.as(asha, 'select * from questions')).toEqual([])
    expect(await d.as(asha, 'select * from quiz_questions')).toEqual([])
    // The teacher who wrote them still can.
    expect(await d.as(teacher, 'select 1 from questions')).toHaveLength(1)
    expect(await d.as(teacher, 'select 1 from quiz_questions')).toHaveLength(1)
  })

  it('cannot be tried out first to see the answers', async () => {
    await expect(d.as(asha, 'select start_attempt($1)', [quiz])).rejects.toThrow(/assignment/)
    // Its owner may look at it.
    expect(await d.as(teacher, 'select start_attempt($1)', [quiz])).toHaveLength(1)
  })

  it('shows hints and answers only after it was handed in, and tells the right time', async () => {
    const [started] = await d.as<{ id: string }>(asha, 'select start_attempt($1, $2) as id', [
      quiz,
      task,
    ])
    const before = await read(started!.id)
    expect(before.questions[0]!.hint).toBe('')
    expect(before.questions[0]).not.toHaveProperty('correct_option')
    expect(Math.abs(Date.parse(before.now) - Date.now())).toBeLessThan(60_000)
    await d.as(asha, 'select submit_attempt($1, $2)', [
      started!.id,
      JSON.stringify([{ question_id: question, option: 1 }]),
    ])
    expect((await read(started!.id)).questions[0]).toMatchObject({
      hint: 'Think of plates.',
      correct_option: 1,
    })
  })
})

describe('limits on ordinary actions', () => {
  it('stop someone from guessing class codes', async () => {
    const guess = () => d.as<{ id: string | null }>(bimal, `select join_class('WRONG') as id`)
    // The answer must not be an error, because an error would undo the count.
    for (let i = 0; i < 20; i++) expect(await guess()).toEqual([{ id: null }])
    await expect(guess()).rejects.toThrow(tooMany)
    await expect(guess()).rejects.toMatchObject({ code: 'PT429' })
    // Other people are not affected, and an hour later it works again.
    expect(await d.as(asha, `select join_class('WRONG') as id`)).toEqual([{ id: null }])
    await d.setup(
      `update private.action_counts set window_start = window_start - interval '1 hour'`,
    )
    expect(await guess()).toEqual([{ id: null }])
  })

  it('stop a program from filling the database', async () => {
    const add = () => d.as(bimal, `insert into learning_sessions (title) values ('x')`)
    for (let i = 0; i < 100; i++) await add()
    await expect(add()).rejects.toThrow(tooMany)
    const report = () =>
      d.as(
        bimal,
        `select report_content('Spam', null, null, (select id from important_questions limit 1))`,
      )
    for (let i = 0; i < 20; i++) await report()
    await expect(report()).rejects.toThrow(tooMany)
  })

  it('cannot be reached or reset from the browser', async () => {
    for (const sql of [
      'select * from private.action_counts',
      'delete from private.action_counts',
      `select private.within_limit('${bimal}', 'join_class', 1000, '1 hour')`,
      `select allow_action('${bimal}', 'x', 1, 1)`,
    ])
      await expect(d.as(bimal, sql), sql).rejects.toThrow(/permission denied/)
  })
})

describe('pictures', () => {
  const row = (user: string, path: string) =>
    d.as(
      user,
      `insert into uploads (storage_path, mime_type, byte_size) values ($1, 'image/png', 9)`,
      [path],
    )
  const file = (user: string, path: string) =>
    d.as(user, `insert into storage.objects (bucket_id, name) values ('uploads', $1)`, [path])

  it('cannot point into the folder of someone else', async () => {
    const name = `${randomUUID()}.png`
    for (const path of [
      `${asha}/../${bimal}/${name}`,
      `${asha}/./${name}`,
      `${asha}/folder/${name}`,
      `${asha}/%2e%2e/${bimal}/${name}`,
      `${asha}/${name}\n`,
      `${asha}/photo.svg`,
    ]) {
      await expect(row(asha, path), path).rejects.toThrow()
      await expect(file(asha, path), path).rejects.toThrow()
    }
    await row(asha, `${asha}/${name}`)
    await file(asha, `${asha}/${name}`)
    await expect(file(bimal, `${asha}/${randomUUID()}.png`)).rejects.toThrow()
  })

  it('have a limit for each person', async () => {
    for (let i = 0; i < 60; i++) await file(bimal, `${bimal}/${randomUUID()}.jpg`)
    await expect(file(bimal, `${bimal}/${randomUUID()}.jpg`)).rejects.toThrow(/row-level security/)
    // Deleting one makes room again.
    await d.as(
      bimal,
      `delete from storage.objects where name = (select min(name) from storage.objects)`,
    )
    await file(bimal, `${bimal}/${randomUUID()}.jpg`)
  })
})

describe('failed AI requests', () => {
  const begin = async () =>
    (
      await d.asService<{ r: { id?: number; error?: string } }>(
        `select begin_ai_request($1, $2, 'tutor', 'default', 100) as r`,
        [asha, randomUUID()],
      )
    )[0]!.r
  const fail = async (reason = 'cut_off') => {
    const { id, error } = await begin()
    if (id)
      await d.asService(`select finish_ai_request($1, 'failed', $2, 9, 0, 9, 0, 9)`, [id, reason])
    return error
  }
  const later = () =>
    d.setup(`update ai_requests set created_at = created_at - interval '2 minutes'`)

  it('count in the limit per minute, but not when the AI service was the reason', async () => {
    for (let i = 0; i < 6; i++) expect(await fail('http_500')).toBeUndefined()
    for (let i = 0; i < 4; i++) expect(await fail()).toBeUndefined()
    expect(await fail()).toBe('minute')
    await later()
    expect(await fail()).toBeUndefined()
  })

  it('cannot go on for the whole day', async () => {
    await d.setup('update ai_limits set per_minute = 100')
    let made = 0
    for (; made < 60; made++) if ((await fail()) !== undefined) break
    expect(made).toBeLessThan(21)
    expect(await fail()).toBe('failures')
    await d.setup('update ai_limits set per_minute = 4')
  })
})

it('keeps one administrator who can act', async () => {
  const may = async () =>
    (await d.asService<{ ok: boolean }>('select can_delete_account($1) as ok', [admin]))[0]!.ok
  expect(await may()).toBe(false)
  const second = await d.createUser('Second', ['admin'])
  expect(await may()).toBe(true)
  await d.makeOwner(admin)
  // The owner stays, even when there are other administrators.
  expect(await may()).toBe(false)
  await d.as(admin, `select admin_set_status($1, 'suspended')`, [second])
  await d.asService(`select sync_owner('')`)
  expect(await may()).toBe(false)
})

it('shortens very long search texts', async () => {
  expect(await d.as(null, 'select * from search_papers($1)', ['x'.repeat(100_000)])).toEqual([])
  expect((await d.as(null, `select * from search_papers('data struc')`)).length).toBeGreaterThan(0)
})
