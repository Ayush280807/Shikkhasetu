// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let admin: string, student: string

beforeAll(async () => {
  d = await createDatabase()
  admin = await d.createUser('Admin', ['admin'])
  student = await d.createUser('Student')
}, 60_000)
afterAll(() => d.close())

const source = ['records.csv', 'Example register', 'https://register.example/list']
const start = async (kind: string, rows: object[], who = admin) =>
  (
    await d.as<{ id: string }>(who, 'select start_import($1, $2, $3, $4, $5) as id', [
      kind,
      JSON.stringify(rows),
      ...source,
    ])
  )[0]!.id
const apply = async (id: string, changeChecked = false) =>
  (
    await d.as<{ counts: Record<string, number> }>(admin, 'select apply_import($1, $2) as counts', [
      id,
      changeChecked,
    ])
  )[0]!.counts
const undo = (id: string) => d.as(admin, 'select undo_import($1)', [id])
const lines = (id: string) =>
  d.as<{ line: number; action: string; problem: string }>(
    admin,
    'select line, action, problem from import_rows where import_id = $1 order by line',
    [id],
  )
const size = async (table: string) =>
  Number((await d.setup<{ n: number }>(`select count(*) as n from ${table}`))[0]!.n)

describe('an import', () => {
  it('shows what would happen and changes nothing before it is applied', async () => {
    const before = await size('universities')
    const id = await start('universities', [
      {
        name: 'North River University',
        short_name: 'NRU',
        founded: '1998',
        website: 'https://nru.example',
      },
      { name: 'Broken University', short_name: 'BRK', website: 'not an address' },
      { short_name: 'NONAME' },
      { name: 'North River University', short_name: 'NRU2' },
    ])
    expect(await lines(id)).toEqual([
      { line: 1, action: 'add', problem: '' },
      { line: 2, action: 'problem', problem: expect.stringMatching(/not allowed/) },
      { line: 3, action: 'problem', problem: 'A required value is missing.' },
      { line: 4, action: 'problem', problem: 'An earlier line is about the same record.' },
    ])
    expect(await size('universities')).toBe(before)
    expect(await d.as(admin, 'select status, counts from imports where id = $1', [id])).toEqual([
      { status: 'preview', counts: { add: 1, problem: 3 } },
    ])

    expect(await apply(id)).toEqual({ add: 1, problem: 3, kind: 'universities' })
    expect(await size('universities')).toBe(before + 1)
    // It waits for a review and says where it comes from.
    expect(
      await d.as(
        null,
        `select founded, verification, source_name, source_url from universities where short_name = 'NRU'`,
      ),
    ).toEqual([
      { founded: 1998, verification: 'imported', source_name: source[1], source_url: source[2] },
    ])
    await expect(apply(id)).rejects.toThrow(/already been applied/)
  })

  it('brings in a complete course with colleges, papers, units, topics and rules', async () => {
    const course = { university: 'NRU', degree: 'B.Sc.', branch: 'Botany' }
    const paper = { ...course, syllabus: 'Regulation 2024', paper: 'BOT-101' }
    const files: [string, object[]][] = [
      [
        'colleges',
        [
          {
            university: 'nru',
            name: 'River College',
            district: 'Nadia',
            kind: 'affiliated',
            directory_code: 'C-1',
          },
        ],
      ],
      ['courses', [{ ...course, semesters: '8', level: 'undergraduate', term_kind: 'semester' }]],
      ['college_courses', [{ ...course, college: 'C-1' }]],
      [
        'syllabi',
        [
          { ...course, label: 'Regulation 2024', from_year: '2024', to_year: '2025' },
          { ...course, label: 'Regulation 2026', from_year: '2026' },
        ],
      ],
      [
        'papers',
        [
          {
            ...course,
            syllabus: 'Regulation 2024',
            semester: '1',
            code: 'BOT-101',
            name: 'Plant diversity',
            credits: '4',
          },
        ],
      ],
      ['units', [{ ...paper, number: '1', title: 'Algae', content: 'Range of thallus' }]],
      ['topics', [{ ...paper, unit: '1', name: 'Volvox', position: '1' }]],
      [
        'rules',
        [
          {
            ...course,
            from_syllabus: 'Regulation 2024',
            to_syllabus: 'Regulation 2026',
            kind: 'backlog',
            from_year: '2024',
            to_year: '2025',
            rule: 'Old papers can be passed until 2030.',
          },
        ],
      ],
    ]
    for (const [kind, rows] of files) {
      const id = await start(kind, rows)
      expect(await lines(id), kind).toEqual(
        rows.map((_, i) => ({ line: i + 1, action: 'add', problem: '' })),
      )
      await apply(id)
    }
    expect(
      await d.as(
        null,
        `select stage, colleges, courses, papers from academic_coverage() c join universities u on u.id = c.university_id
         where u.short_name = 'NRU'`,
      ),
    ).toEqual([{ stage: 5, colleges: 1, courses: 1, papers: 1 }])
    // An imported rule stays hidden from students until somebody approves it.
    expect(await d.as(student, 'select id from curriculum_transitions')).toEqual([])
    // The same file again finds everything in place.
    for (const [kind, rows] of files) {
      expect(
        (await lines(await start(kind, rows))).map((l) => l.action),
        kind,
      ).toEqual(rows.map(() => 'same'))
    }
  })

  it('names the record that is missing', async () => {
    const id = await start('courses', [{ university: 'Unknown', degree: 'B.A.' }])
    expect((await lines(id))[0]!.problem).toMatch(/^The university was not found/)
  })

  it('changes a checked record only when the administrator says so, and can be undone', async () => {
    const read = () =>
      d.setup(
        `select district, founded, verification, source_name, verified_by from universities where short_name = 'NRU'`,
      )
    await d.as(
      admin,
      `select review_record('universities', id, 'verified') from universities where short_name = 'NRU'`,
    )
    const checked = await read()
    expect(checked).toMatchObject([{ verification: 'verified', verified_by: admin }])
    const change = [{ name: 'North River University', district: 'Nadia', founded: '1999' }]
    const first = await start('universities', change)
    expect(await apply(first)).toEqual({ protected: 1, kind: 'universities' })
    expect(await read()).toEqual(checked)

    const second = await start('universities', change)
    expect(await apply(second, true)).toEqual({ update: 1, kind: 'universities' })
    expect(await read()).toMatchObject([
      { district: 'Nadia', founded: 1999, verification: 'imported', verified_by: null },
    ])
    await undo(second)
    expect(await read()).toEqual(checked)
    await expect(undo(second)).rejects.toThrow(/not active/)
  })

  it('cannot be undone while something else depends on it', async () => {
    const [university] = await d.as<{ id: string }>(
      admin,
      `select id from imports where kind = 'universities' and status = 'applied' order by created_at limit 1`,
    )
    await expect(undo(university!.id)).rejects.toThrow(/already belong to this import/)
    const course = await start('courses', [{ university: 'NRU', degree: 'B.A.', branch: 'Music' }])
    await apply(course)
    const [programme] = await d.setup<{ id: string; university_id: string }>(
      `select id, university_id from programmes where branch = 'Music' and degree = 'B.A.'
         and university_id = (select id from universities where short_name = 'NRU')`,
    )
    await d.as(
      student,
      `select save_study_profile('Asha Sen', $1, $2, '', null, 'River College', 2025, false, 1, '{}', 'en', 'standard', true, false)`,
      [programme!.university_id, programme!.id],
    )
    await expect(undo(course)).rejects.toThrow(/already use something/)
    await d.setup('delete from student_enrolments where user_id = $1', [student])
    await undo(course)
    expect(await d.setup('select id from programmes where id = $1', [programme!.id])).toEqual([])
  })

  it('is one entry in the activity log, with every line kept in the import', async () => {
    expect(
      await d.setup(`select distinct action from activity_logs where actor_id = $1 order by 1`, [
        admin,
      ]),
    ).toEqual([
      { action: 'import.apply' },
      { action: 'import.undo' },
      { action: 'record.verified' },
      { action: 'universities.update' }, // The review, not the import.
    ])
  })

  it('belongs to administrators', async () => {
    await expect(start('universities', [{ name: 'X' }], student)).rejects.toThrow(/permission/i)
    expect(await d.as(student, 'select id from imports')).toEqual([])
    expect(await d.as(student, 'select import_id from import_rows')).toEqual([])
    await expect(d.as(admin, `update imports set status = 'applied'`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(d.as(admin, `delete from import_rows`)).rejects.toThrow(/permission denied/)
    await expect(start('universities', [])).rejects.toThrow(/between 1 and 2000/)
    await expect(start('profiles', [{ name: 'X' }])).rejects.toThrow(/check constraint/)
  })

  it('handles 2,000 lines within the time limit of a request', async () => {
    const rows = Array.from({ length: 2000 }, (_, i) => ({
      university: 'NRU',
      name: `College number ${i}`,
      district: 'Nadia',
    }))
    const started = performance.now()
    const id = await start('colleges', rows)
    const seconds = (performance.now() - started) / 1000
    expect((await d.as(admin, 'select counts from imports where id = $1', [id]))[0]).toEqual({
      counts: { add: 2000 },
    })
    expect(seconds).toBeLessThan(40)
  }, 60_000)
})
