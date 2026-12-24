// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let student: string, admin: string
let makaut: string
/** Courses whose newest known syllabus is only for the batches up to this year. */
const endedCourses: Record<string, number> = { 'cu-physiology': 2024 }

beforeAll(async () => {
  d = await createDatabase()
  student = await d.createUser('Student')
  admin = await d.createUser('Admin', ['admin'])
  await d.onboard(student)
  const [row] = await d.setup<{ id: string }>(
    `select id from universities where short_name = 'MAKAUT'`,
  )
  makaut = row!.id
}, 60_000)
afterAll(() => d.close())

type Paper = {
  id: string
  home: string
  name: string
  stream: string
  sets: { id: string; title: string; checked: boolean }[]
  questions: { id: string; marks: number; prompt: string; answer: string }[]
}
const paper = async (user: string | null, stream: string, year: number, code: string) =>
  (
    await d.as<{ p: Paper | null }>(user, 'select exam_paper($1, $2, $3) as p', [
      stream,
      year,
      code,
    ])
  )[0]!.p
const denied = /permission|not allowed|row-level security|cannot|do not|only/i

describe('the search behind the tutor', () => {
  type Hit = { topic: string; prompt: string; title: string; checked: boolean }
  const search = async (query: string, mixed = false, subject: string | null = null) =>
    (
      await d.asService<{ r: Hit[] }>('select library_search($1, $2, $3) as r', [
        subject,
        query,
        mixed,
      ])
    )[0]!.r

  it('finds what fits and nothing else', async () => {
    const topics = async (query: string, mixed?: boolean) =>
      (await search(query, mixed)).map((hit) => `${hit.title}: ${hit.topic}`)
    expect(await topics('Explain deadlock conditions')).toContain('Operating systems: Deadlock')
    expect(await topics('what is photosynthesis?')).toContain(
      'Plant Physiology and Metabolism: Photosynthesis',
    )
    expect(await topics('Who is the prime minister?')).toContain(
      'Indian Constitution and Politics: Parliament and executive',
    )
    // Words of another script or language must not hide the term that matters.
    expect((await topics('ডেডলক deadlock কী?', true))[0]).toBe('Operating systems: Deadlock')
    expect((await topics('বাংলা ছন্দ ব্যাখ্যা করো', true))[0]).toBe('বাংলা সাহিত্য ও ভাষা: ছন্দ')
    expect(await topics('এটা কী? বুঝিয়ে বলো', true)).toEqual([])
    expect(await topics('Recursion ko simple bhasha mein samjhao', true)).toContain(
      'Programming in C: Recursion',
    )
    for (const other of ['What is the capital of France?', 'Who won the match?', '???', ''])
      expect(await search(other), other).toEqual([])
  })

  it('puts the student’s own paper first', async () => {
    const [paper] = await d.setup<{ id: string }>(
      `select s.id from subjects s join subject_question_sets l on l.subject_id = s.id
       join question_sets q on q.id = l.set_id where q.title = 'Operations research' limit 1`,
    )
    expect((await search('explain queues', false, paper!.id))[0]!.title).toBe('Operations research')
  })

  it('is only for the backend', async () => {
    for (const user of [null, student])
      await expect(d.as(user, "select library_search(null, 'stack')")).rejects.toThrow(denied)
  })
})

describe('the curriculum', () => {
  it('has all 36 streams, and every paper has 1-mark, 5-mark and 15-mark questions', async () => {
    const [streams] = await d.setup(
      `select count(*)::int as n from programmes where university_id = $1
         and slug is not null and short_name <> '' and area <> ''`,
      [makaut],
    )
    expect(streams).toEqual({ n: 36 })
    const [papers] = await d.setup<{ all: number; complete: number }>(
      `
      with groups as (
        select l.subject_id, count(distinct q.marks) as n from subject_question_sets l
        join (select distinct set_id, marks from important_questions) q on q.set_id = l.set_id group by 1),
      own as (select s.id from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
        join programmes p on p.id = v.programme_id where p.university_id = $1)
      select (select count(*)::int from own) as all,
        (select count(*)::int from groups where n = 3 and subject_id in (select id from own)) as complete`,
      [makaut],
    )
    expect(papers!.all).toBe(2490)
    expect(papers!.complete).toBe(papers!.all)
  })

  it('gives every paper one home address, even when several streams share it', async () => {
    const [shared] = await d.setup<{ code: string; places: { slug: string; year: number }[] }>(`
      select s.code, jsonb_agg(jsonb_build_object('slug', p.slug, 'year', v.from_year)) as places
      from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
      join programmes p on p.id = v.programme_id
      group by p.university_id, s.code, s.name, array(select set_id from subject_question_sets where subject_id = s.id order by 1)
      order by count(*) desc limit 1`)
    expect(shared!.places.length).toBeGreaterThan(5)
    const all = await Promise.all(
      shared!.places.map(({ slug, year }) => paper(null, slug, year, shared!.code)),
    )
    const homes = new Set(all.map((one) => one!.home))
    expect(homes.size).toBe(1)
    const [stream, year] = [...homes][0]!.split('/')
    expect(shared!.places).toContainEqual({ slug: stream, year: Number(year) })
    expect((await paper(null, stream!, Number(year), shared!.code))!.home).toBe([...homes][0])
  })

  it('covers every admission year of a stream with exactly one syllabus', async () => {
    const versions = await d.setup<{ slug: string; from_year: number; to_year: number | null }>(
      'select p.slug, v.from_year, v.to_year from syllabus_versions v join programmes p on p.id = v.programme_id order by 1, 2',
    )
    for (const slug of new Set(versions.map((v) => v.slug))) {
      const own = versions.filter((v) => v.slug === slug)
      own.forEach((v, i) => {
        const next = own[i + 1]
        const end = next ? next.from_year - 1 : (endedCourses[slug] ?? null)
        expect(v.to_year, `${slug} ${v.from_year}`).toBe(end)
      })
    }
  })

  it('keeps the three subjects that were already there, with their units and new questions', async () => {
    const rows = await d.setup(
      `
      select s.code, count(distinct u.id)::int as units, count(distinct l.set_id) > 0 as questions
      from subjects s join units u on u.subject_id = s.id left join subject_question_sets l on l.subject_id = s.id
      join syllabus_versions v on v.id = s.syllabus_version_id join programmes p on p.id = v.programme_id
      where p.university_id = $1 group by s.id order by s.code`,
      [makaut],
    )
    expect(rows).toEqual([
      { code: 'PCC-CS301', units: 4, questions: true },
      { code: 'PCC-CS401', units: 5, questions: true },
      { code: 'PCC-CS404', units: 5, questions: true },
    ])
    expect(
      await d.setup(
        `select 1 from programmes where code <> '' group by university_id, code having count(*) > 1`,
      ),
    ).toEqual([])
  })

  it('says that nothing has been checked until someone checks it', async () => {
    for (const table of ['question_sets', 'syllabus_versions'])
      expect(await d.setup(`select 1 from ${table} where verification = 'verified'`)).toEqual([])
  })
})

describe('reading', () => {
  it('works without an account, and gives nothing for an address that does not exist', async () => {
    const found = await paper(null, 'ee', 2018, 'PC-EE503')
    expect(found).toMatchObject({ name: 'Control System', stream: 'EE' })
    expect(found!.sets.every((set) => !set.checked)).toBe(true)
    const marks = found!.questions.map((q) => q.marks)
    expect(marks).toEqual([...marks].sort((a, b) => a - b))
    expect(new Set(marks)).toEqual(new Set([1, 5, 15]))
    for (const [stream, year, code] of [
      ['ee', 2018, 'NONE'],
      ['ee', 1999, 'PC-EE503'],
      ['none', 2018, 'PC-EE503'],
    ] as const)
      expect(await paper(null, stream, year, code)).toBeNull()
  })

  it('still works for someone whose account is paused, but they cannot get saved answers', async () => {
    const paused = await d.createUser('Paused')
    await d.setup(`update profiles set status = 'suspended' where id = $1`, [paused])
    expect(await paper(paused, 'ee', 2018, 'PC-EE503')).not.toBeNull()
    await d.asService(
      `insert into exam_answers (question_id, language, answer, model) select id, 'en', 'Saved', 'test' from important_questions limit 1`,
    )
    expect(await d.as(paused, 'select answer from exam_answers')).toEqual([])
    expect(await d.as(student, 'select answer from exam_answers')).toEqual([{ answer: 'Saved' }])
  })

  it('searches by name or code and treats % and _ as ordinary characters', async () => {
    const search = (text: string) =>
      d.as<{ name: string; code: string }>(null, 'select * from search_papers($1)', [text])
    const found = await search('control sys')
    expect(found.length).toBeGreaterThan(5)
    expect(found.every((row) => /control sys/i.test(row.name))).toBe(true)
    expect((await search('PC-EE503')).map((row) => row.name)).toContain('Control System')
    for (const text of ['%%', '__', '\\\\', 'x', '']) expect(await search(text), text).toEqual([])
    expect((await search('e-')).length).toBeLessThanOrEqual(60)
  })
})

describe('checking and correcting', () => {
  it('is only for administrators', async () => {
    const [set] = await d.setup<{ id: string }>('select id from question_sets limit 1')
    await expect(d.as(student, 'select review_question_set($1, true)', [set!.id])).rejects.toThrow(
      denied,
    )
    await expect(
      d.as(admin, 'select review_question_set($1, true)', [set!.id], 'aal1'),
    ).rejects.toThrow(denied)
    await expect(
      d.as(student, `update question_sets set verification = 'verified'`),
    ).rejects.toThrow(denied)
    // An administrator cannot skip the review step either.
    await expect(d.as(admin, `update question_sets set verification = 'verified'`)).rejects.toThrow(
      denied,
    )
    await d.as(student, `update important_questions set answer = 'Hacked'`)
    await d.as(student, 'delete from important_questions')
    await d.as(student, 'delete from exam_answers')
    expect(await d.setup(`select 1 from important_questions where answer = 'Hacked'`)).toEqual([])
    expect((await d.setup('select 1 from exam_answers')).length).toBeGreaterThan(0)
    await expect(
      d.as(
        student,
        `insert into important_questions (set_id, marks, topic, prompt, answer) values ($1, 1, 'Fake', 'Fake question?', 'x')`,
        [set!.id],
      ),
    ).rejects.toThrow(denied)
    await expect(
      d.as(
        student,
        `insert into exam_answers select id, 'bn', 'x', 'x' from important_questions limit 1`,
      ),
    ).rejects.toThrow(denied)
  })

  it('removes the mark and the saved answers when a question changes, and logs who did it', async () => {
    const before = await paper(null, 'cse', 2018, 'PC-CS402').then(
      (found) => found ?? paper(null, 'cse-aiml', 2020, 'PCC-CS404'),
    )
    const set = before!.sets[0]!
    const question = before!.questions[0]!
    await d.as(admin, 'select review_question_set($1, true)', [set.id])
    const checked = async () =>
      (
        await d.as<{ v: string }>(
          null,
          'select verification as v from question_sets where id = $1',
          [set.id],
        )
      )[0]!.v
    expect(await checked()).toBe('verified')
    await d.asService(
      `insert into exam_answers (question_id, language, answer, model) values ($1, 'en', 'Old', 'test')
       on conflict do nothing`,
      [question.id],
    )
    // The order and the star do not change what was saved.
    await d.as(admin, 'update important_questions set is_core = true where id = $1', [question.id])
    expect(await checked()).toBe('unverified')
    const saved = () => d.setup('select 1 from exam_answers where question_id = $1', [question.id])
    expect(await saved()).toHaveLength(1)
    await d.as(admin, `update important_questions set answer = 'Corrected' where id = $1`, [
      question.id,
    ])
    expect(await saved()).toEqual([])
    const log = await d.as<{ action: string }>(
      admin,
      `select action from activity_logs where action like '%question%' and actor_id = $1`,
      [admin],
    )
    expect(log.map((row) => row.action)).toEqual(
      expect.arrayContaining(['question_sets.check', 'important_questions.update']),
    )
  })

  it('lets a signed-in student report a question', async () => {
    const [question] = await d.setup<{ id: string; prompt: string }>(
      'select id, prompt from important_questions limit 1',
    )
    const report = (user: string | null) =>
      d.as(user, `select report_content('The answer is wrong', p_exam_question => $1)`, [
        question!.id,
      ])
    await report(student)
    expect(await d.as(admin, 'select excerpt, exam_question_id from content_reports')).toEqual([
      { excerpt: question!.prompt, exam_question_id: question!.id },
    ])
    await expect(report(null)).rejects.toThrow(denied)
  })
})

it('gives the tutor the topics of a paper that has no units', async () => {
  const [subject] = await d.setup<{ id: string }>(
    `select s.id from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
     join programmes p on p.id = v.programme_id where p.slug = 'ee' and s.code = 'PC-EE503'`,
  )
  const [session] = await d.as<{ id: string }>(
    student,
    `insert into learning_sessions (title, subject_id) values ('EE', $1) returning id`,
    [subject!.id],
  )
  const [row] = await d.asService<{ c: { subject: { topics: string[]; units: unknown[] } } }>(
    'select tutor_context($1, $2) as c',
    [student, session!.id],
  )
  expect(row!.c.subject.units).toEqual([])
  expect(row!.c.subject.topics.length).toBeGreaterThan(3)
  expect(row!.c.subject.topics[0]).toMatch(/^Control systems: /)
})
