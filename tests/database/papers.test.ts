// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let admin: string, reviewer: string, other: string
let asha: string
let subjects: Record<string, string>
let study: { university_id: string; programme_id: string }
let count = 0

const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await d.setup<T>(sql, params))[0]!
const fail = (work: Promise<unknown>) =>
  work.then(
    () => 'no error',
    (error: Error) => error.message,
  )

beforeAll(async () => {
  d = await createDatabase()
  admin = await d.createUser('Admin', ['admin'])
  reviewer = await d.createUser('Reviewer', ['reviewer'])
  other = await d.createUser('Other')
  subjects = await d.onboard(other)
  study = await one(
    'select university_id, programme_id from student_enrolments where user_id = $1',
    [other],
  )
}, 60_000)
beforeEach(async () => {
  asha = await d.createUser(`Asha${++count}`)
  await d.onboard(asha)
})
afterAll(() => d.close())

type Details = Record<string, unknown>
const create = async (
  user: string,
  more: Details = {},
  pages: object[] = [{ content: '1. Define a stack.' }],
) =>
  (
    await d.as<{ id: string }>(user, 'select create_paper($1, $2) as id', [
      JSON.stringify({
        ...study,
        subject_id: subjects['PCC-CS301'],
        term: 3,
        exam_year: 2025,
        exam_session: 'Winter',
        ...more,
      }),
      JSON.stringify(pages),
    ])
  )[0]!.id

type Question = { number?: string; prompt?: string; marks?: number; topic?: string; kind?: string }
/** A finished paper with questions, as the server saves it. */
async function paper(user: string, more: Details = {}, questions: Question[] = [{}]) {
  const id = await create(user, more)
  await d.as(user, 'select start_paper($1)', [id])
  await d.setup('select save_paper_questions($1, $2, $3, 70, 180, true)', [
    id,
    JSON.stringify(
      questions.map((q, i) => ({
        page: 1,
        section: 'Group B',
        number: `${i + 1}`,
        choice: '',
        context: '',
        prompt: `Explain example ${i + 1}.`,
        marks: 5,
        kind: 'theory',
        topic: 'Stacks',
        topic_id: null,
        unit_id: null,
        difficulty: 2,
        is_unsure: false,
        ...q,
      })),
    ),
    '',
  ])
  await d.setup(`update background_jobs set status = 'done' where key = $1`, [id])
  return id
}
const questionsOf = (id: string) =>
  d.setup<{ id: string; number: string; prompt: string; topic: string; topic_id: string | null }>(
    'select * from past_questions where paper_id = $1 order by position',
    [id],
  )
const approve = (id: string, official = false) =>
  d.as(reviewer, 'select review_paper($1, true, $2)', [id, official])
const share = (user: string, id: string, wish = true) =>
  d.as(user, 'select share_paper($1, $2)', [id, wish])

describe('adding a paper', () => {
  it('takes official names and refuses what does not belong together', async () => {
    const id = await create(asha, { course: 'Something else', subject_name: 'Wrong name' })
    expect(await one('select * from past_papers where id = $1', [id])).toMatchObject({
      course: expect.stringContaining('Computer Science'),
      subject_name: expect.stringContaining('Data Structure'),
      subject_code: 'PCC-CS301',
      subject_key: 'PCCCS301',
      sharing: 'private',
      verification: 'unverified',
    })
    const burdwan = (
      await one<{ id: string }>(`select id from universities where name like '%Burdwan%' limit 1`)
    ).id
    const theirs = await d.setup<{ college: string; course: string }>(
      `select (select id from institutions where university_id = $1 limit 1) as college,
        (select id from programmes where university_id = $1 limit 1) as course`,
      [burdwan],
    )
    for (const [more, message] of [
      [{ university_id: null }, 'Choose the university.'],
      [{ institution_id: theirs[0]!.college }, 'That college does not belong to this university.'],
      [{ programme_id: theirs[0]!.course }, 'That course does not belong to this university.'],
      [{ university_id: burdwan, programme_id: null }, 'Choose a subject of this course.'],
      [{ exam_year: 2031 }, 'Write the year of the examination.'],
      [{ exam_year: null }, 'Write the year of the examination.'],
      [
        { programme_id: null, subject_id: null, course: 'B.Sc.', subject_name: ' ' },
        'Write the names of the course and the subject.',
      ],
    ] as const)
      expect(await fail(create(asha, more)), JSON.stringify(more)).toBe(message)
    expect(await fail(create(asha, { source_url: 'javascript:alert(1)' }))).toContain('source_url')
    expect(await fail(create(asha, {}, []))).toBe('A paper can have 1 to 16 pages.')
    expect(await fail(create(asha, {}, [{ content: ' ' }]))).toBe(
      'A page has neither a picture nor text.',
    )
    const stranger = await d.createUser('New')
    expect(await fail(create(stranger))).toBe('Set up your profile first.')
    // The own subject of someone else stays out of reach.
    const [own] = await d.as<{ id: string }>(other, `select add_own_subject('Astronomy') as id`)
    expect(await fail(create(asha, { subject_id: own!.id }))).toBe(
      'Choose a subject of this course.',
    )
  })

  it('has a daily limit for papers, and for pages that the AI has to read', async () => {
    const scan = (n: number) => Array.from({ length: n }, () => ({ has_picture: true }))
    for (let i = 0; i < 3; i++) await create(asha, {}, scan(16))
    expect(await fail(create(asha, {}, scan(1)))).not.toBe('no error')
    for (let i = 0; i < 9; i++) await create(asha)
    expect(await fail(create(asha))).not.toBe('no error')
  })

  it('changes nothing except through its functions', async () => {
    const id = await paper(asha)
    for (const sql of [
      `update past_papers set sharing = 'approved' where id = '${id}'`,
      `update past_papers set verification = 'verified' where id = '${id}'`,
      `update past_paper_pages set content = 'x' where paper_id = '${id}'`,
      `insert into past_papers (user_id, university_id, course, term, subject_name, exam_year)
         values ('${asha}', '${study.university_id}', 'B.Tech', 3, 'Maths', 2024)`,
      `insert into past_questions (paper_id, position, prompt, topic_id) values ('${id}', 9, 'What?', null)`,
      `update past_questions set paper_id = paper_id where paper_id = '${id}'`,
      `insert into question_marks (user_id, question_id) select '${other}', id from past_questions limit 1`,
      `select * from private.backend`,
      `select claim_job()`,
      `select save_paper_questions('${id}', '[]', '', 1, 1, true)`,
      `select paper_to_sort('${id}')`,
      `select past_papers_for('${asha}', '${subjects['PCC-CS301']}', 'stack')`,
      `select register_backend('https://aaaaaaaaaaaaaaaaaaaa.supabase.co')`,
      `select check_job_secret('x')`,
    ])
      expect(await fail(d.as(asha, sql)), sql).toMatch(/permission denied/)
    for (const [table, user] of [
      ['background_jobs', asha],
      ['job_runs', asha],
      ['background_jobs', reviewer],
    ] as const)
      expect(await d.as(user, `select * from ${table}`)).toEqual([])
    expect((await d.as(admin, 'select * from background_jobs')).length).toBeGreaterThan(0)
  })
})

describe('correcting a paper', () => {
  it('links a topic to the syllabus by its name', async () => {
    const id = await paper(asha)
    const topic = await one<{ id: string; name: string; unit_id: string }>(
      `select t.id, t.name, t.unit_id from topics t join units u on u.id = t.unit_id where u.subject_id = $1 limit 1`,
      [subjects['PCC-CS301']],
    )
    const [q] = await questionsOf(id)
    const change = (text: string) =>
      d.as(asha, 'update past_questions set topic = $2 where id = $1', [q!.id, text])
    await change(`  ${topic.name.toUpperCase()} `)
    expect((await questionsOf(id))[0]).toMatchObject({
      topic: topic.name,
      topic_id: topic.id,
      unit_id: topic.unit_id,
    })
    await change('My own  topic')
    expect((await questionsOf(id))[0]).toMatchObject({
      topic: 'My own topic',
      topic_id: null,
      unit_id: null,
    })
    await d.as(
      asha,
      `insert into past_questions (paper_id, position, prompt, marks) values ($1, 2, 'Define a queue.', 2.5)`,
      [id],
    )
    // The AI leaves the paper alone from now on.
    await d.setup(`select save_paper_questions($1, '[]', '', 70, 180, true)`, [id])
    expect((await questionsOf(id)).map((x) => x.prompt)).toEqual([
      'Explain example 1.',
      'Define a queue.',
    ])
    expect(
      (await d.as(asha, 'delete from past_papers where id = $1 returning id', [id])).length,
    ).toBe(1)
    expect(await questionsOf(id)).toEqual([])
  })

  it('keeps what a student saved when the questions are found again', async () => {
    const id = await paper(asha, {}, [{ number: '1' }, { number: '2' }])
    const before = await questionsOf(id)
    await d.as(asha, 'insert into question_marks (question_id, is_saved) values ($1, true)', [
      before[1]!.id,
    ])
    await d.as(asha, 'select read_paper_again($1)', [id])
    const again = (prompt: string, number: string) => ({
      page: 1,
      section: 'Group B',
      number,
      choice: '',
      context: '',
      prompt,
      marks: 5,
      kind: 'theory',
      topic: 'Queues',
      difficulty: 2,
      is_unsure: false,
    })
    await d.setup('select save_paper_questions($1, $2, $3, 80, 120, true)', [
      id,
      JSON.stringify([again('A new one.', '0'), again('Explain example 2 fully.', '2')]),
      'A line that is left',
    ])
    expect(await questionsOf(id)).toMatchObject([
      { prompt: 'A new one.' },
      { id: before[1]!.id, prompt: 'Explain example 2 fully.', topic: 'Queues' },
    ])
    // The marks and time that were known already are not replaced by a guess.
    expect(await one('select * from past_papers where id = $1', [id])).toMatchObject({
      full_marks: 70,
      minutes: 180,
      unused: 'A line that is left',
    })
  })
})

describe('papers of one subject', () => {
  type Group = {
    key: string
    university: string
    subject_id: string | null
    name: string
    ready: number
    own: number
    years: number[]
  }
  const groups = async (user: string) =>
    (await d.as<{ g: Group[] }>(user, 'select paper_groups() as g'))[0]!.g
  type Details = {
    papers: {
      exam_year: number
      same_syllabus: boolean | null
      is_own: boolean
      syllabus: string
    }[]
    syllabus: { label: string; pattern: { marks: number } | null; checked: boolean }
    units: { title: string; topics: string[] }[]
    subject: { id: string | null; name: string }
  }
  const group = async (user: string, key: string, university = study.university_id) =>
    (
      await d.as<{ g: Details | null }>(user, 'select paper_group($1, $2) as g', [university, key])
    )[0]!.g

  it('are grouped by university and code, and show which batch wrote them', async () => {
    const burdwan = (
      await one<{ id: string }>(`select id from universities where name like '%Burdwan%' limit 1`)
    ).id
    await paper(asha, { exam_year: 2026 })
    await paper(asha, { exam_year: 2024 })
    // The students of the third semester of 2027 will follow the syllabus of 2026.
    const late = await paper(asha, { exam_year: 2025 })
    await d.setup('update past_papers set exam_year = 2027 where id = $1', [late])
    // The same code at another university, and a paper of someone else, are separate.
    const same = { subject_name: 'Data structures', subject_code: 'pcc cs 301', course: 'B.Sc.' }
    await paper(asha, { ...same, university_id: burdwan, programme_id: null, subject_id: null })
    await paper(other, { exam_year: 2020 })

    const mine = await groups(asha)
    expect(mine.filter((g) => g.key === 'PCCCS301')).toMatchObject([
      { subject_id: subjects['PCC-CS301'], ready: 3, own: 3, years: [2024, 2026, 2027] },
      { subject_id: null, name: 'Data structures', ready: 1, own: 1, years: [2025] },
    ])
    // Subjects without papers are there as well, so that a student can start with them.
    expect(mine.length).toBeGreaterThan(3)
    expect(mine.at(-1)!.subject_id).toBeNull()

    const found = (await group(asha, 'PCCCS301'))!
    expect(found.papers.map((p) => [p.exam_year, p.same_syllabus, p.is_own])).toEqual([
      [2027, false, true],
      [2026, true, true],
      [2024, true, true],
    ])
    // No pattern is claimed until an administrator has entered it from an official document.
    expect(found.syllabus).toMatchObject({ pattern: null, checked: false })
    const pattern = {
      marks: 70,
      minutes: 180,
      groups: [{ name: 'A', marks: 1, ask: 10, answer: 10 }],
      source_url: 'https://example.org/regulation.pdf',
    }
    await d.setup(
      'update syllabus_versions set exam_pattern = $2 where id = (select syllabus_version_id from subjects where id = $1)',
      [subjects['PCC-CS301'], JSON.stringify(pattern)],
    )
    expect((await group(asha, 'PCCCS301'))!.syllabus.pattern).toEqual(pattern)
    expect(found.units.some((unit) => unit.topics.length)).toBe(true)
    // The course is not known there, so nothing is claimed about its syllabus.
    expect((await group(asha, 'PCCCS301', burdwan))!.papers).toMatchObject([
      { same_syllabus: null },
    ])
    expect(await group(asha, 'UNKNOWN')).toBeNull()
  })

  it('include shared ones, and nothing of a suspended account', async () => {
    const id = await paper(other, { exam_year: 2019 })
    await share(other, id)
    expect((await group(asha, 'PCCCS301'))!.papers.some((p) => p.exam_year === 2019)).toBe(false)
    await approve(id)
    expect((await group(asha, 'PCCCS301'))!.papers.find((p) => p.exam_year === 2019)).toMatchObject(
      {
        is_own: false,
      },
    )
    await d.setup(`update profiles set status = 'suspended' where id = $1`, [asha])
    expect(await groups(asha)).toEqual([])
    expect(await group(asha, 'PCCCS301')).toBeNull()
    expect(await d.as(asha, 'select * from past_papers')).toEqual([])
    expect(await fail(create(asha))).toBe('Set up your profile first.')
    await d.setup('delete from past_papers where id = $1', [id])
  })

  it('are shared only by their owner, and stay when that account is deleted', async () => {
    const giver = await d.createUser('Giver')
    await d.onboard(giver)
    const id = await paper(giver, { exam_year: 2018, source_url: 'https://makautwb.ac.in/p.pdf' })
    expect(await fail(share(asha, id))).toBe('This paper was not found.')
    await share(giver, id)
    await share(giver, id, false)
    expect(await fail(approve(id))).toBe('This paper was not found.')
    await share(giver, id)
    await approve(id, true)
    await d.setup('delete from auth.users where id = $1', [giver])
    expect(await one('select * from past_papers where id = $1', [id])).toMatchObject({
      sharing: 'approved',
      verification: 'verified',
      reviewed_by: reviewer,
    })
    expect(await d.as(asha, 'delete from past_papers where id = $1 returning id', [id])).toEqual([])
    expect(
      await d.as(admin, 'delete from past_papers where id = $1 returning id', [id]),
    ).toHaveLength(1)
  })
})

describe('practice from papers', () => {
  const practise = async (user: string, ids: string[], minutes: number | null = null) =>
    (
      await d.as<{ id: string }>(
        user,
        `select create_paper_practice($1, 'Old questions', $2) as id`,
        [ids, minutes],
      )
    )[0]!.id

  it('keeps the order, the marks and the source of every question', async () => {
    const id = await paper(asha, {}, [
      { number: '2', marks: 2.5, prompt: 'Define a stack.' },
      { number: '5(a)', marks: 15, prompt: 'Explain AVL trees.' },
      { number: '7', marks: 10, kind: 'program', prompt: 'Write a program.' },
      { number: '', prompt: 'Why?' },
    ])
    const ids = (await questionsOf(id)).map((q) => q.id)
    const quiz = await practise(asha, [...ids].reverse(), 45)
    expect(
      await d.setup(
        `select q.prompt, q.kind, q.points, q.origin, q.source, q.owner_id, z.kind as quiz, z.time_limit_minutes from quiz_questions x
          join questions q on q.id = x.question_id join quizzes z on z.id = x.quiz_id where z.id = $1 order by x.position`,
        [quiz],
      ),
    ).toMatchObject([
      { prompt: 'Why? ', source: 'Winter 2025', points: 5, quiz: 'test', time_limit_minutes: 45 },
      { kind: 'code', source: 'Winter 2025, question 7' },
      { kind: 'long', points: 15, source: 'Winter 2025, question 5(a)', origin: 'paper' },
      { kind: 'short', points: 3, owner_id: asha },
    ])
    // Nobody else can use this private practice.
    expect(await d.as(other, 'select id from quizzes where id = $1', [quiz])).toEqual([])
    expect(await fail(practise(other, ids))).toContain('from papers that you can see')
    expect(await fail(practise(asha, []))).toBe('Choose 1 to 60 questions.')
    expect(await fail(practise(asha, [ids[0]!, ids[0]!]))).toContain('Choose questions')
  })

  it('does not mix subjects, and works for a subject that the student does not have', async () => {
    const first = await paper(asha)
    const free = { subject_id: null, programme_id: null, course: 'B.Sc.', term: 1 }
    const second = await paper(asha, { ...free, subject_name: 'Botany' })
    const [a] = await questionsOf(first)
    const [b] = await questionsOf(second)
    expect(await fail(practise(asha, [a!.id, b!.id]))).toContain('one subject')
    const quiz = await practise(asha, [b!.id])
    expect(
      await one(
        `select s.name, s.owner_id from quizzes z join subjects s on s.id = z.subject_id where z.id = $1`,
        [quiz],
      ),
    ).toEqual({ name: 'Botany', owner_id: asha })
    // A second practice uses the same subject again.
    await practise(asha, [b!.id])
    expect(await d.setup('select 1 from subjects where owner_id = $1', [asha])).toHaveLength(1)
  })
})

describe('work in the background', () => {
  type Job = { id: number; key: string; claim: string; kind: string }
  const claim = async (user: string | null = null) =>
    (await one<{ j: Job | null }>('select claim_job($1) as j', [user])).j
  const finish = (job: Job, rest = '') => d.setup(`select finish_job($1${rest})`, [job.claim])
  const state = (key: string) =>
    one('select status, attempts, error, claim from background_jobs where key = $1', [key])

  beforeEach(() => d.setup('delete from background_jobs'))

  it('is done once, and by someone else when a program stops in the middle', async () => {
    const id = await create(asha)
    await d.as(asha, 'select start_paper($1)', [id])
    // Asking twice does not double the work.
    await d.as(asha, 'select read_paper_again($1)', [id])
    expect(await claim(other)).toBeNull()
    const first = (await claim(asha))!
    expect(first).toMatchObject({ kind: 'sort_paper', key: id })
    expect(await claim()).toBeNull()

    await d.setup(`update background_jobs set started_at = now() - interval '5 minutes'`)
    const second = (await claim())!
    expect(second.claim).not.toBe(first.claim)
    await finish(first)
    expect(await state(id)).toMatchObject({ status: 'running', attempts: 2 })
    await finish(second, `, 'busy', 60, false`)
    expect(await state(id)).toMatchObject({ status: 'waiting', attempts: 1, error: 'busy' })
    expect(await claim()).toBeNull()
  })

  it('ends after five attempts, and tells the student', async () => {
    const id = await create(asha)
    await d.as(asha, 'select start_paper($1)', [id])
    for (let i = 0; i < 5; i++) await finish((await claim())!, `, 'ai_failed', 0`)
    expect(await claim()).toBeNull()
    expect(await state(id)).toMatchObject({ status: 'failed', error: 'ai_failed' })
    expect(await one('select status, problem from past_papers where id = $1', [id])).toMatchObject({
      status: 'failed',
      problem: expect.stringContaining('could not be sorted'),
    })
  })

  it('is started by a timer that knows only our own address and secret', async () => {
    expect(await one('select private.start_timer() as t')).toEqual({ t: false })
    // Stand-ins for the parts of the hosting service that the tests do not have.
    await d.setup('create schema cron')
    await d.setup('create schema net')
    await d.setup('create schema vault')
    await d.setup('create table cron.planned (name text primary key, plan text, command text)')
    await d.setup(`create function cron.schedule(text, text, text) returns bigint language sql as
      'insert into cron.planned values ($1, $2, $3) on conflict (name) do update set plan = $2 returning 1::bigint'`)
    await d.setup('create table vault.decrypted_secrets (name text, decrypted_secret text)')
    await d.setup(`create function vault.create_secret(text, text, text) returns uuid language sql as
      'insert into vault.decrypted_secrets values ($2, $1) returning gen_random_uuid()'`)
    await d.setup('create table net.calls (url text, headers jsonb)')
    await d.setup(`create function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint
      language sql as 'insert into net.calls values ($1, $3) returning 1::bigint'`)
    try {
      for (let i = 0; i < 2; i++)
        expect(await one('select private.start_timer() as t')).toEqual({ t: true })
      expect(await d.setup('select name, plan from cron.planned order by name')).toEqual([
        { name: 'shikkhasetu-clean-up', plan: '17 21 * * *' },
        { name: 'shikkhasetu-jobs', plan: '* * * * *' },
        { name: 'shikkhasetu-logins', plan: '13 * * * *' },
      ])
      const [secret, ...more] = await d.setup<{ decrypted_secret: string }>(
        'select * from vault.decrypted_secrets',
      )
      expect(more).toEqual([])
      expect(secret!.decrypted_secret).toMatch(/^[0-9a-f]{64}$/)
      const check = (value: string) => one('select check_job_secret($1) as ok', [value])
      expect(await check(secret!.decrypted_secret)).toEqual({ ok: true })
      expect(await check(secret!.decrypted_secret.replace(/^./, 'x'))).toEqual({ ok: false })

      const tick = async () => (await one<{ t: boolean }>('select private.call_jobs() as t')).t
      // First without the pages of the universities, which are due as well.
      await d.setup(`update news_sources set next_at = now() + interval '1 day'`)
      const id = await create(asha)
      await d.as(asha, 'select start_paper($1)', [id])
      expect(await tick()).toBe(false)
      for (const url of [
        'http://abcdefghijklmnopqrst.supabase.co',
        'https://evil.example/abcdefghijklmnopqrst.supabase.co',
        'https://abcdefghijklmnopqrst.supabase.co.evil.example',
        'http://169.254.169.254',
      ])
        await d.setup('select register_backend($1)', [url])
      expect(await one('select url from private.backend')).toEqual({ url: null })
      await d.setup(`select register_backend('https://abcdefghijklmnopqrst.supabase.co')`)
      expect(await tick()).toBe(true)
      expect(await d.setup('select * from net.calls')).toEqual([
        {
          url: 'https://abcdefghijklmnopqrst.supabase.co/functions/v1/jobs',
          headers: {
            'Content-Type': 'application/json',
            'x-job-secret': secret!.decrypted_secret,
          },
        },
      ])
      // Not again while a run is going on, and not when nothing is waiting.
      const { id: run } = await one<{ id: number }>('select start_job_run() as id')
      expect(await tick()).toBe(false)
      await d.setup('select finish_job_run($1, 1, 0)', [run])
      await finish((await claim())!)
      expect(await tick()).toBe(false)

      // An official page is read when its time has come, but only for universities with students.
      await d.setup(`update news_sources set next_at = now() - interval '1 minute'`)
      expect(await tick()).toBe(true)
      expect(
        await d.setup(
          `select distinct u.id from background_jobs j join news_sources s on s.id::text = j.key
             join universities u on u.id = s.university_id
             where j.kind = 'check_source' and j.status = 'waiting'`,
        ),
      ).toEqual([{ id: study.university_id }])
    } finally {
      await d.setup('drop schema cron cascade')
      await d.setup('drop schema net cascade')
      await d.setup('drop schema vault cascade')
      await d.setup('update private.backend set url = null')
    }
  })

  it('is tidied up once a day', async () => {
    const id = await create(asha)
    await d.as(asha, 'select start_paper($1)', [id])
    await d.setup(`update background_jobs set created_at = now() - interval '15 days'`)
    await d.setup(
      `insert into background_jobs (kind, key, status, finished_at) values ('clean_up', 'old', 'done', now() - interval '31 days')`,
    )
    await d.setup('select private.plan_clean_up()')
    expect(await d.setup('select kind, status, error from background_jobs order by id')).toEqual([
      { kind: 'sort_paper', status: 'failed', error: 'too_old' },
      { kind: 'clean_up', status: 'waiting', error: null },
    ])
  })
})
