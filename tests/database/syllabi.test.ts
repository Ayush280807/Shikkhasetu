// @vitest-environment node
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

type Pattern = { marks: number; groups: { marks: number; answer: number }[] }
type Paper = {
  code: string
  home: string
  programme: string
  units: { title: string; topics: string[] }[]
  questions: unknown[]
}

let d: Database
let student: string
beforeAll(async () => {
  d = await createDatabase()
  student = await d.createUser('Student')
}, 60_000)
afterAll(() => d.close())

const denied = /permission|not allowed|row-level security|cannot|do not|only/i
const paper = async (stream: string, year: number, code: string) =>
  (
    await d.as<{ p: Paper | null }>(null, 'select exam_paper($1, $2, $3) as p', [
      stream,
      year,
      code,
    ])
  )[0]!.p
/** Every paper of the courses that content/syllabi describes. */
const papers = `subjects s join syllabus_versions v on v.id = s.syllabus_version_id
  join programmes p on p.id = v.programme_id join universities u on u.id = p.university_id and u.short_name <> 'MAKAUT'`

describe('the syllabi of other universities', () => {
  it('are there for every university of the list, each course with its own address', async () => {
    const rows = await d.setup(`
      select u.short_name as university, count(distinct p.id)::int as courses, count(distinct p.slug)::int as addresses,
        count(distinct v.id)::int as versions, bool_and(p.semesters >= s.semester and p.short_name <> '' and p.area <> '') as complete
      from ${papers} group by 1 order by 1`)
    expect(rows).toEqual([
      {
        university: 'Bankura University',
        courses: 32,
        addresses: 32,
        versions: 32,
        complete: true,
      },
      { university: 'CU', courses: 29, addresses: 29, versions: 30, complete: true },
      {
        university: 'Kalyani University',
        courses: 17,
        addresses: 17,
        versions: 17,
        complete: true,
      },
      { university: 'WBSU', courses: 27, addresses: 27, versions: 29, complete: true },
      { university: 'WBUHS', courses: 7, addresses: 7, versions: 7, complete: true },
    ])
  })

  it('say how long a course is that does not have eight semesters', async () => {
    const rows = await d.setup<{ slug: string }>(`
      select distinct p.slug, p.semesters, p.term_kind from ${papers} where p.semesters <> 8 or p.term_kind = 'year' order by 1`)
    expect(rows).toContainEqual({ slug: 'hs-physiotherapy', semesters: 4, term_kind: 'year' })
    expect(rows).toContainEqual({
      slug: 'hs-medical-microbiology',
      semesters: 6,
      term_kind: 'semester',
    })
    expect(rows.every(({ slug }) => slug.startsWith('hs-'))).toBe(true)
  })

  it('name the official document and the day it was read, and are not marked as checked', async () => {
    const listed = readFileSync('content/syllabi/sources.txt', 'utf8')
    const versions = await d.setup<{ source_url: string; ok: boolean }>(`
      select distinct v.source_url, v.verification = 'unverified' and v.source_checked_on is not null
        and v.source_name <> '' and v.regulation <> '' and v.notes ~ '^(Only the major papers|All papers of the course)' and v.from_year >= 2021 as ok
      from ${papers}`)
    for (const { source_url, ok } of versions) {
      expect(ok, source_url).toBe(true)
      expect(listed).toContain(` ${source_url} |`)
      expect(new URL(source_url).hostname).toMatch(
        /(caluniv|klyuniv|wbsu|bankurauniv|wbuhs)\.ac\.in$/,
      )
    }
  })

  it('number the units of a paper from the first one, and give most papers topics and questions', async () => {
    const [counts] = await d.setup<{ all: number; topics: number; questions: number }>(`
      select count(*)::int as all,
        count(*) filter (where s.id in (select n.subject_id from units n join topics t on t.unit_id = n.id))::int as topics,
        count(*) filter (where s.id in (select l.subject_id from subject_question_sets l))::int as questions
      from ${papers}`)
    expect(counts!.all).toBeGreaterThan(2300)
    expect(counts!.topics / counts!.all).toBeGreaterThan(0.85)
    expect(counts!.questions / counts!.all).toBeGreaterThan(0.96)
    expect(
      await d.setup(
        `select 1 from units group by subject_id having min(number) <> 1 or max(number) <> count(*)`,
      ),
    ).toEqual([])
  })

  it('describe an examination only with numbers that add up', async () => {
    const patterns = await d.setup<{ exam_pattern: Pattern }>(
      `select exam_pattern from syllabus_versions where exam_pattern is not null`,
    )
    expect(patterns.length).toBeGreaterThan(5)
    for (const { exam_pattern: pattern } of patterns)
      expect(pattern.groups.reduce((sum, g) => sum + g.marks * g.answer, 0)).toBe(pattern.marks)
  })
})

describe('a paper of another university', () => {
  it('comes with its university, units and topics, also for visitors', async () => {
    const found = await paper('cu-philosophy', 2023, 'PHIM-DSCC-1')
    expect(found).toMatchObject({
      name: 'Fundamentals of Philosophy',
      programme: 'B.A. (Honours), Philosophy',
      university: { name: 'University of Calcutta', slug: 'university-of-calcutta' },
      home: 'cu-philosophy/2023',
      version: { from_year: 2023, to_year: null, checked: false, pattern: { marks: 75 } },
    })
    expect(found!.units.map((unit) => unit.title)).toContain('Epistemology')
    expect(found!.units.every((unit) => unit.topics.length > 0)).toBe(true)
    expect(found!.questions.length).toBeGreaterThan(8)
    // A degree without a branch, and a paper of MAKAUT, which has no units.
    const [bba] = await d.setup<{ code: string }>(
      `select s.code from ${papers} where p.slug = 'cu-bba' and v.from_year = 2026 limit 1`,
    )
    expect((await paper('cu-bba', 2026, bba!.code))!.programme).toBe('B.B.A. (Honours)')
    expect(await paper('ee', 2018, 'PC-EE503')).toMatchObject({
      units: [],
      university: { short_name: 'MAKAUT' },
      version: { pattern: null },
    })
  })

  it('opens with a hyphen in the address where its code has a slash or a dot', async () => {
    for (const sign of ['/', '.']) {
      const [row] = await d.setup<{ slug: string; code: string }>(
        `select p.slug, s.code from ${papers} where strpos(s.code, $1) > 0 and v.from_year = 2023 limit 1`,
        [sign],
      )
      for (const code of [row!.code, row!.code.replaceAll(sign, '-')])
        expect((await paper(row!.slug, 2023, code))!.code).toBe(row!.code)
    }
    // Two papers of one syllabus must never lead to the same address.
    expect(
      await d.setup(
        `select 1 from subjects where syllabus_version_id is not null
         group by syllabus_version_id, translate(code, '/.', '--') having count(*) > 1`,
      ),
    ).toEqual([])
  })

  it('has one home for the B.A. and the B.Sc., but never shares one with another university', async () => {
    const [{ code }] = (await d.setup<{ code: string }>(
      `select s.code from ${papers} where p.slug = 'cu-geography' order by s.semester limit 1`,
    )) as [{ code: string }]
    expect((await paper('cu-geography', 2023, code))!.home).toBe('cu-geography/2023')
    expect((await paper('cu-geography-ba', 2023, code))!.home).toBe('cu-geography/2023')
    const homes = await d.setup<{ slug: string; home: string }>(
      `select p.slug, exam_paper(p.slug, v.from_year, s.code) ->> 'home' as home from ${papers} where s.semester <= 2`,
    )
    expect(homes.length).toBeGreaterThan(100)
    for (const { slug, home } of homes) expect(home.split('-')[0]).toBe(slug.split('-')[0])
  })

  it('can be found, and the list says which university it belongs to', async () => {
    const found = await d.as<{ university: string }>(
      null,
      `select * from search_papers('microbiology')`,
    )
    expect(new Set(found.map((row) => row.university)).size).toBeGreaterThan(1)
  })

  it('says whether its course counts in semesters or in years', async () => {
    expect(await paper('hs-physiotherapy', 2023, 'Y2-1')).toMatchObject({
      name: 'Exercise Therapy-II',
      semester: 2,
      term_kind: 'year',
    })
    expect(await paper('cu-philosophy', 2023, 'PHIM-DSCC-1')).toMatchObject({
      term_kind: 'semester',
    })
    const [found] = await d.as(null, `select * from search_papers('Exercise Therapy-II')`)
    expect(found).toMatchObject({ university: 'WBUHS', semester: 2, term_kind: 'year' })
  })
})

describe('students of another university', () => {
  const join = (year: number) =>
    d.as(
      student,
      `select save_study_profile('Asha Sen', p.university_id, p.id, '', null, 'My College', $1, false, 1, '{}', 'en', 'standard', true, false)
       from programmes p where p.slug = 'wbsu-botany'`,
      [year],
    )
  const label = async () =>
    (
      await d.as<{ c: { version: { label: string } | null } }>(
        student,
        'select my_curriculum() as c',
      )
    )[0]!.c.version?.label

  it('get the syllabus of their own batch, and none when it is for later batches only', async () => {
    await join(2024)
    expect(await label()).toBe('NEP 2020 curriculum, 2023-24')
    await join(2025)
    expect(await label()).toBe('NEP 2020 curriculum, 2025-26')
    await join(2022)
    expect(await label()).toBeUndefined()
  })

  it('have a tutor who knows the topics of a paper and links to its page', async () => {
    const [subject] = await d.setup<{ id: string; slug: string }>(
      `select s.id, p.slug from ${papers} where s.code like '%T/P' and exists (select 1 from units where subject_id = s.id)
         and exists (select 1 from subject_question_sets where subject_id = s.id) limit 1`,
    )
    const [session] = await d.setup<{ id: string }>(
      'insert into learning_sessions (user_id, subject_id) values ($1, $2) returning id',
      [student, subject!.id],
    )
    const [row] = await d.asService<{
      c: { subject: { page: string; units: { content: string }[] } }
    }>('select tutor_context($1, $2) as c', [student, session!.id])
    const { page, units } = row!.c.subject
    expect(page).toMatch(new RegExp(`^${subject!.slug}/\\d{4}/[^/.]+T-P$`))
    expect(units.some((unit) => unit.content.includes('; '))).toBe(true)
  })

  it('cannot add official records themselves, and nor can the backend', async () => {
    for (const name of ['load_syllabi', 'load_question_sets']) {
      await expect(d.as(student, `select private.${name}('{}')`), name).rejects.toThrow(denied)
      await expect(d.asService(`select private.${name}('{}')`), name).rejects.toThrow(denied)
    }
  })
})
