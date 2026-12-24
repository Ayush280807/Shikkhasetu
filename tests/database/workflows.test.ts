// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let student: string, teacher: string, admin: string
let subjects: Record<string, string>

beforeAll(async () => {
  d = await createDatabase()
  student = await d.createUser('Student')
  teacher = await d.createUser('Teacher', ['teacher'])
  admin = await d.createUser('Admin', ['admin'])
  await d.makeOwner(admin)
  subjects = await d.onboard(student)
}, 60_000)
afterAll(() => d.close())

const one = async <T>(rows: Promise<T[]>) => (await rows)[0]!
type Attempt = {
  status: string
  score: number
  max_score: number
  questions: Record<string, unknown>[]
}
const attempt = (user: string, id: string) =>
  one(d.as<{ a: Attempt }>(user, 'select get_attempt($1) as a', [id])).then((r) => r.a)

describe('onboarding', () => {
  const save = (user: string, year: number, adult: boolean, semester = 3) =>
    d.as(
      user,
      `select save_academic_profile('New Person', (select id from programmes where slug = 'cse-aiml'), 'College', $1, $2, '{}', 'bn', 'simple', $3, true)`,
      [year, semester, adult],
    )

  it('gives teachers a short setup that needs consent and grants no access by itself', async () => {
    const user = await d.createUser('Newteacher')
    const start = (adult: boolean) =>
      d.as(user, `select start_as_teacher('New Teacher', $1, 'College', 'Algorithms', '')`, [adult])
    await expect(start(false)).rejects.toThrow(/18 or over/)
    await start(true)
    expect(await d.as(user, 'select status from teacher_profiles')).toEqual([{ status: 'pending' }])
    expect(await d.as(user, 'select role from user_roles')).toEqual([{ role: 'student' }])
    expect(await d.as(user, 'select onboarded_at is not null as ready from profiles')).toEqual([
      { ready: true },
    ])
  })
  it('requires students to be 18 or over', async () => {
    const user = await d.createUser('Young')
    await expect(save(user, 2025, false)).rejects.toThrow(/18 or over/)
  })
  it('finds the syllabus of each admission year, and refuses a year without one', async () => {
    const user = await d.createUser('Newer')
    const syllabus = () =>
      d.as(
        user,
        `select v.label from student_enrolments e join syllabus_versions v on v.id = e.syllabus_version_id`,
      )
    await save(user, 2026, true, 1)
    expect(await syllabus()).toEqual([{ label: 'NEP 2020 curriculum, 2026-27' }])
    await save(user, 2023, true)
    expect(await syllabus()).toEqual([{ label: 'AICTE model curriculum, 2020-21' }])
    await expect(save(user, 2019, true)).rejects.toThrow(/do not have a syllabus/)
  })
  it('refuses a semester that does not exist', async () => {
    const user = await d.createUser('Ninth')
    await expect(save(user, 2025, true, 9)).rejects.toThrow(/semester/)
  })
  it('stores preferences and memory consent, and allows consent to be withdrawn', async () => {
    const user = await d.createUser('Consent')
    await save(user, 2025, true)
    const saved = await one(
      d.as<{ language: string; memory_consented_at: Date | null }>(
        user,
        'select * from learning_preferences',
      ),
    )
    expect(saved.language).toBe('bn')
    expect(saved.memory_consented_at).not.toBeNull()
    await d.as(user, 'update learning_preferences set memory_consented_at = null')
    expect(await d.as(user, 'select memory_consented_at from learning_preferences')).toEqual([
      { memory_consented_at: null },
    ])
  })
})

describe('practice and quizzes', () => {
  it('says so when the question bank is empty', async () => {
    await expect(
      d.as(student, 'select create_practice($1, null, null, 5)', [subjects['PCC-CS301']]),
    ).rejects.toThrow(/nothing for this choice/)
  })

  it('hides answers until submission, then marks, explains and records progress', async () => {
    await d.setup(`update questions set in_bank = true where origin = 'ai'`)
    const { id: quiz } = await one(
      d.as<{ id: string }>(student, 'select create_practice($1, null, null, 10) as id', [
        subjects['PCC-CS301'],
      ]),
    )
    const { id } = await one(
      d.as<{ id: string }>(student, 'select start_attempt($1) as id', [quiz]),
    )
    const before = await attempt(student, id)
    expect(before.questions).toHaveLength(6)
    for (const question of before.questions) {
      expect(question).not.toHaveProperty('correct_option')
      expect(question).not.toHaveProperty('explanation')
    }
    expect(await d.as(student, 'select * from question_answers')).toEqual([])

    const key = await d.setup<{ question_id: string; correct_option: number }>(
      'select question_id, correct_option from question_answers',
    )
    const answers = before.questions.map((q, i) => {
      const right = key.find((k) => k.question_id === q.id)!.correct_option
      return { question_id: q.id, option: i < 4 ? right : (right + 1) % 4 }
    })
    const { status } = await one(
      d.as<{ status: string }>(student, 'select submit_attempt($1, $2) as status', [
        id,
        JSON.stringify(answers),
      ]),
    )
    expect(status).toBe('graded')
    const after = await attempt(student, id)
    expect([after.score, after.max_score]).toEqual([4, 6])
    expect(after.questions[0]).toHaveProperty('explanation')
    const { answered } = await one(
      d.as<{ answered: number }>(
        student,
        'select sum(answered)::int as answered from topic_progress',
      ),
    )
    expect(answered).toBe(6)

    // Submitting again must not change the score or count progress twice.
    await d.as(student, `select submit_attempt($1, '[]')`, [id])
    expect((await attempt(student, id)).score).toBe(4)
    expect(
      await d.as(student, 'select sum(answered)::int as answered from topic_progress'),
    ).toEqual([{ answered: 6 }])
    const { r } = await one(
      d.as<{ r: { subjects: { quizzes: number }[]; totals: object } }>(
        student,
        'select student_dashboard() as r',
      ),
    )
    expect(r.subjects.map((s) => s.quizzes).sort()).toEqual([0, 0, 1])
    expect(r.totals).toMatchObject({ quizzes: 1 })
  })

  it('finds weak topics only from real, repeated results', async () => {
    const dashboard = () =>
      one(
        d.as<{ d: { weak_topics: { name: string; percent: number }[] } }>(
          student,
          'select student_dashboard() as d',
        ),
      ).then((r) => r.d.weak_topics)
    await d.setup(`delete from topic_progress`)
    expect(await dashboard()).toEqual([])
    await d.setup(
      `insert into topic_progress (user_id, topic_id, answered, points, max_points)
      select $1, id, 4, 1, 4 from topics where name = 'Binary search'`,
      [student],
    )
    expect(await dashboard()).toMatchObject([{ name: 'Binary search', percent: 25 }])
  })
})

describe('a class assignment from start to finish', () => {
  it('runs through marking by the AI service and correction by the teacher', async () => {
    const question = (extra: object) =>
      JSON.stringify({ subject_id: subjects['PCC-CS301'], difficulty: 2, points: 5, ...extra })
    const { id: mcq } = await one(
      d.as<{ id: string }>(teacher, 'select save_question($1) as id', [
        question({
          kind: 'mcq',
          prompt: 'Pick the second',
          options: ['a', 'b'],
          correct_option: 1,
        }),
      ]),
    )
    const { id: long } = await one(
      d.as<{ id: string }>(teacher, 'select save_question($1) as id', [
        question({ kind: 'long', prompt: 'Explain stacks', model_answer: 'LIFO' }),
      ]),
    )
    await expect(
      d.as(teacher, 'select save_question($1)', [
        question({ kind: 'mcq', prompt: 'No answer', options: ['a', 'b'] }),
      ]),
    ).rejects.toThrow(/which option/)
    const { id: quiz } = await one(
      d.as<{ id: string }>(
        teacher,
        `select save_quiz(null, $1, 'Stacks test', 'test', 30, $2) as id`,
        [subjects['PCC-CS301'], [mcq, long]],
      ),
    )
    const group = await one(
      d.as<{ id: string; join_code: string }>(
        teacher,
        `insert into classes (name) values ('CSE A') returning id, join_code`,
      ),
    )
    const { id: task } = await one(
      d.as<{ id: string }>(
        teacher,
        `insert into assignments (class_id, quiz_id, title) values ($1, $2, 'Test 1') returning id`,
        [group.id, quiz],
      ),
    )

    await d.as(student, 'select join_class($1)', [group.join_code.toLowerCase()])
    expect(await d.as(student, 'select * from assignments')).toEqual([])
    await expect(d.as(student, 'select start_attempt($1, $2)', [quiz, task])).rejects.toThrow(
      /cannot open/,
    )
    await d.as(teacher, 'update assignments set is_published = true')

    const { id } = await one(
      d.as<{ id: string }>(student, 'select start_attempt($1, $2) as id', [quiz, task]),
    )
    const again = await one(
      d.as<{ id: string }>(student, 'select start_attempt($1, $2) as id', [quiz, task]),
    )
    expect(again.id).toBe(id)
    const { status } = await one(
      d.as<{ status: string }>(student, 'select submit_attempt($1, $2) as status', [
        id,
        JSON.stringify([
          { question_id: mcq, option: 1 },
          { question_id: long, response: 'Last in, first out' },
        ]),
      ]),
    )
    expect(status).toBe('grading')

    // A score above the maximum is capped.
    await d.asService('select record_ai_grades($1, $2)', [
      id,
      JSON.stringify([{ question_id: long, score: 99, feedback: 'Good' }]),
    ])
    expect(await attempt(student, id)).toMatchObject({ status: 'graded', score: 10, max_score: 10 })
    await d.as(teacher, `select grade_answer($1, $2, 3, 'Mention push and pop')`, [id, long])
    expect(await attempt(teacher, id)).toMatchObject({ score: 8 })
    await expect(d.as(student, `select grade_answer($1, $2, 5, '')`, [id, long])).rejects.toThrow(
      /cannot mark/,
    )

    const { r } = await one(
      d.as<{ r: { students: object[] } }>(teacher, 'select class_report($1) as r', [group.id]),
    )
    expect(r.students).toMatchObject([
      { full_name: 'Test Student', submitted: 1, quiz_percent: 80 },
    ])
    await expect(
      d.as(teacher, 'select save_question($1)', [
        question({ id: long, kind: 'long', prompt: 'Changed later' }),
      ]),
    ).rejects.toThrow(/already answered/)
  })

  it('accepts written work until the teacher has reviewed it', async () => {
    const { id: group } = await one(d.as<{ id: string }>(teacher, 'select id from classes'))
    const { id: task } = await one(
      d.as<{ id: string }>(
        teacher,
        `insert into assignments (class_id, title, is_published) values ($1, 'Essay', true) returning id`,
        [group],
      ),
    )
    await d.as(student, `select submit_assignment($1, 'Draft')`, [task])
    await d.as(student, `select submit_assignment($1, 'Final')`, [task])
    const list = await d.as<{ id: string; content: string }>(
      teacher,
      'select * from assignment_submissions_list($1)',
      [task],
    )
    expect(list).toMatchObject([{ content: 'Final', full_name: 'Test Student' }])
    await d.as(teacher, `select review_submission($1, 85, 'Clear')`, [list[0]!.id])
    await expect(d.as(student, `select submit_assignment($1, 'Too late')`, [task])).rejects.toThrow(
      /already reviewed/,
    )
  })
})

describe('AI limits', () => {
  beforeAll(() => d.as(admin, `select use_ai_preset('openai')`))
  const begin = (key: string, slot = 'default', input = 1000) =>
    one(
      d.asService<{ r: { error?: string; id?: number; model?: { slot: string } } }>(
        'select begin_ai_request($1, $2, $3, $4, $5) as r',
        [student, key, 'tutor', slot, input],
      ),
    ).then((x) => x.r)
  const limits = (sql: string) => d.setup(`update ai_limits set ${sql}`)

  it('blocks duplicates, rate abuse, daily overuse and overspending', async () => {
    expect((await begin('a')).id).toBeGreaterThan(0)
    expect(await begin('a')).toEqual({ error: 'duplicate' })
    await limits('per_minute = 2')
    await begin('b')
    expect(await begin('c')).toEqual({ error: 'minute', wait: expect.any(Number) as number })
    await limits('per_minute = 100, per_day = 2')
    expect(await begin('d')).toEqual({ error: 'day' })
    await limits('per_day = 100, monthly_budget_usd = 0.01')
    expect(await begin('e', 'default', 1_000_000)).toEqual({ error: 'budget' })
    await limits('is_enabled = false')
    expect(await begin('f')).toEqual({ error: 'disabled' })
    await limits('is_enabled = true, monthly_budget_usd = 10')
  })

  it('falls back to the default model when the advanced allowance is used', async () => {
    await limits('advanced_per_day = 1')
    expect((await begin('g', 'advanced')).model?.slot).toBe('advanced')
    expect((await begin('h', 'advanced')).model?.slot).toBe('default')
  })

  it('changes the whole service in one step, for administrators only', async () => {
    const models = () =>
      d.setup<{ slot: string; provider: string }>(
        'select slot, provider from ai_models order by slot',
      )
    await expect(d.as(student, `select use_ai_preset('groq')`)).rejects.toThrow(/owner/)
    await expect(d.as(admin, `select use_ai_preset('other')`)).rejects.toThrow(/listed/)
    expect((await models()).every((m) => m.provider === 'openai')).toBe(true)
    await d.as(admin, `select use_ai_preset('groq')`)
    expect(await models()).toEqual([
      { slot: 'advanced', provider: 'compatible' },
      { slot: 'backup', provider: 'compatible' },
      { slot: 'default', provider: 'compatible' },
      { slot: 'embedding', provider: 'builtin' },
      { slot: 'spare', provider: 'compatible' },
      { slot: 'speech', provider: 'compatible' },
      { slot: 'speech_backup', provider: 'compatible' },
      { slot: 'vision', provider: 'compatible' },
    ])
    // The search model cannot write answers.
    await expect(
      d.as(admin, `update ai_models set provider = 'builtin' where slot = 'default'`),
    ).rejects.toThrow(/check constraint/)
    // A free model may be used even when the budget is empty.
    await limits('monthly_budget_usd = 0')
    expect((await begin('free')).id).toBeGreaterThan(0)
    await limits('monthly_budget_usd = 10')
    await d.as(admin, `select use_ai_preset('openai')`)
    expect(await begin('no-backup', 'backup')).toEqual({ error: 'disabled' })
    expect((await begin('picture', 'vision')).model?.slot).toBe('vision')
  })

  it('counts days in Indian time', async () => {
    const { r } = await one(
      d.as<{ r: { by_day: { day: string }[] } }>(admin, 'select admin_ai_report(7) as r'),
    )
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    expect(r.by_day).toHaveLength(7)
    expect(r.by_day.at(-1)!.day).toBe(today)
  })
  it('records the real cost once', async () => {
    const { id } = await begin('i', 'default', 1)
    await d.asService(`select finish_ai_request($1, 'ok', null, 100, 0, 50, 0.002, 900)`, [id])
    await d.asService(`select finish_ai_request($1, 'ok', null, 9999, 0, 9999, 9, 1)`, [id])
    expect(
      await d.setup('select cost_usd::float as cost, input_tokens from ai_requests where id = $1', [
        id,
      ]),
    ).toEqual([{ cost: 0.002, input_tokens: 100 }])
  })
})

describe('knowledge base', () => {
  const vectorOf = (index: number) =>
    `[${Array.from({ length: 1536 }, (_, i) => (i === index ? 1 : 0)).join(',')}]`
  const create = (sha: string) =>
    one(
      d.as<{ id: string }>(admin, 'select create_resource($1, $2) as id', [
        JSON.stringify({
          subject_id: subjects['PCC-CS301'],
          title: 'DSA syllabus',
          trust: 'official',
          source_name: 'MAKAUT',
          licence: 'Published by the university',
          permission_confirmed: true,
          byte_size: 100,
          sha256: sha.repeat(64),
        }),
        JSON.stringify([{ page: 1, content: 'Binary search and stacks' }]),
      ]),
    )
  const search = () =>
    d.asService<{ content: string }>(`select * from search_knowledge($1, 'binary search', $2)`, [
      vectorOf(0),
      subjects['PCC-CS301'],
    ])

  it('returns a document only after processing and approval', async () => {
    const { id } = await create('a')
    await expect(create('a')).rejects.toThrow(/duplicate/)
    await d.asService(
      `insert into document_chunks (resource_id, position, page, content) values ($1, 0, 1, 'Binary search halves the range')`,
      [id],
    )
    await d.asService(`update academic_resources set status = 'review' where id = $1`, [id])
    await expect(d.as(admin, 'select review_resource($1, true)', [id])).rejects.toThrow(
      /still being processed/,
    )
    await d.asService('update document_chunks set embedding = $1', [vectorOf(0)])
    expect(await search()).toEqual([])
    await d.as(admin, 'select review_resource($1, true)', [id])
    expect(await search()).toMatchObject([
      { content: 'Binary search halves the range', page: 1, similarity: 1 },
    ])

    // Correcting the text removes it from search until it is processed and approved again.
    await d.as(
      admin,
      `update document_chunks set content = 'Corrected text' where resource_id = $1`,
      [id],
    )
    expect(await search()).toEqual([])
    expect(await d.as(admin, 'select step from ingestion_jobs')).toEqual([{ step: 'embed' }])
  })

  it('starts with an unverified syllabus that only an admin can verify', async () => {
    const states = () => d.as(student, 'select distinct verification from syllabus_versions')
    expect(await states()).toEqual([{ verification: 'unverified' }])
    await expect(
      d.as(student, 'select verify_syllabus(id, true) from syllabus_versions limit 1'),
    ).rejects.toThrow(/permission/)
    await d.as(admin, 'select verify_syllabus(id, true) from syllabus_versions')
    expect(await states()).toEqual([{ verification: 'verified' }])
  })

  it.each([
    `update topics set name = name || ' (edited)' where id = (select id from topics limit 1)`,
    `update units set content = 'New text' where id = (select id from units limit 1)`,
    `update subjects set code = 'NEW-1' where code = 'PCC-CS404' and exists (select 1 from units where subject_id = subjects.id)`,
    `insert into topics (unit_id, name) select id, 'Added topic' from units limit 1`,
    `update syllabus_versions set to_year = 2024 where to_year = 2025
       and programme_id = (select id from programmes where slug = 'cse-aiml')`,
  ])('removes the verified mark after a change: %s', async (change) => {
    await d.as(admin, 'select verify_syllabus(id, true) from syllabus_versions')
    await d.as(admin, change)
    // Only the version that was changed loses its mark.
    expect(
      await d.as(
        admin,
        `select verified_by from syllabus_versions where verification = 'unverified'`,
      ),
    ).toEqual([{ verified_by: null }])
  })
})

describe('the question bank', () => {
  const item = (prompt: string, extra = {}) => ({
    topic_id: null,
    kind: 'mcq',
    difficulty: 2,
    prompt,
    options: ['Yes', 'No'],
    correct_option: 0,
    hint: '',
    model_answer: '',
    explanation: 'Because',
    points: 1,
    ...extra,
  })
  const load = (user: string, items: object[], source = 'Open set, CC BY 4.0') =>
    d.as<{ added: number }>(user, 'select import_questions($1, $2, $3) as added', [
      subjects['PCC-CS401'],
      source,
      JSON.stringify(items),
    ])

  it('imports a dataset as drafts, without repeats, for admins only', async () => {
    const items = [item('Is a set unordered?'), item('Is a tree a graph?')]
    await expect(load(teacher, items)).rejects.toThrow(/permission/i)
    await expect(load(admin, items, '')).rejects.toThrow(/licence/)
    expect(await load(admin, items)).toEqual([{ added: 2 }])
    expect(await load(admin, [...items, item('is a tree a graph?')])).toEqual([{ added: 0 }])
    expect(
      await d.as(admin, `select in_bank, source from questions where origin = 'dataset' limit 1`),
    ).toEqual([{ in_bank: false, source: 'Open set, CC BY 4.0' }])
    expect(await d.as(student, `select id from questions where origin = 'dataset'`)).toEqual([])
  })

  it('refuses a whole import when a question is broken', async () => {
    await expect(
      load(admin, [item('A correct question?'), item('A broken one?', { correct_option: 7 })]),
    ).rejects.toThrow()
    expect(
      await d.as(admin, `select id from questions where prompt = 'A correct question?'`),
    ).toEqual([])
  })

  it('hides a student’s own AI questions from administrators and teachers', async () => {
    await d.setup(
      `insert into questions (owner_id, subject_id, kind, difficulty, prompt, points, origin)
       values ($1, $2, 'short', 1, 'A private question', 1, 'ai')`,
      [student, subjects['PCC-CS301']],
    )
    for (const person of [admin, teacher]) {
      expect(
        await d.as(person, `select id from questions where prompt = 'A private question'`),
      ).toEqual([])
    }
  })

  it('keeps questions that a quiz still uses', async () => {
    await expect(
      d.as(teacher, `delete from questions where prompt = 'Pick the second'`),
    ).rejects.toThrow(/foreign key/)
  })
})

describe('deleting', () => {
  it('removes a teacher with used quizzes, and leaves nothing behind', async () => {
    await d.setup('delete from auth.users where id = $1', [teacher])
    for (const table of ['classes', 'assignments', 'assignment_submissions', 'quizzes']) {
      expect(
        await d.setup(
          `select 1 from ${table} where to_jsonb(${table}) ->> 'owner_id' = $1 or to_jsonb(${table}) ->> 'teacher_id' = $1`,
          [teacher],
        ),
      ).toEqual([])
    }
    expect(await d.setup('select id from classes')).toEqual([])
  })

  it('removes a student and everything they made', async () => {
    await d.setup('delete from auth.users where id = $1', [student])
    for (const table of ['learning_sessions', 'quiz_attempts', 'topic_progress']) {
      expect(await d.setup(`select 1 from ${table} where user_id = $1`, [student])).toEqual([])
    }
  })

  it('lets an admin remove a programme only when nobody is enrolled in it', async () => {
    const remove = `delete from programmes where slug = 'cse-aiml'`
    await expect(d.as(admin, remove)).rejects.toThrow(/enrolments/)
    await d.setup('delete from student_enrolments')
    // The questions and documents of these tests all belong to this programme.
    const left = {
      syllabus_versions: `select 1 from syllabus_versions v join programmes p on p.id = v.programme_id where p.slug = 'cse-aiml'`,
      units: `select 1 from units where content like 'Stacks and Queues: ADT%'`,
      topics: `select 1 from topics t join units u on u.id = t.unit_id where u.content like 'Stacks and Queues: ADT%'`,
      questions: 'select 1 from questions',
      academic_resources: 'select 1 from academic_resources',
    }
    for (const [table, sql] of Object.entries(left))
      expect((await d.setup(sql)).length, table).toBeGreaterThan(0)
    await d.as(admin, remove)
    for (const [table, sql] of Object.entries(left)) expect(await d.setup(sql), table).toEqual([])
  })
})
