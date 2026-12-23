// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let admin: string, other: string
let makaut: string, cse: string
let asha: string
let count = 0

const one = async <T = Record<string, string>>(sql: string, params: unknown[] = []) =>
  (await d.setup<T>(sql, params))[0]!
const id = async (sql: string, params: unknown[] = []) =>
  (await one<{ id: string }>(sql, params)).id

beforeAll(async () => {
  d = await createDatabase()
  admin = await d.createUser('Admin', ['admin'])
  other = await d.createUser('Other')
  makaut = await id(`select id from universities where short_name = 'MAKAUT'`)
  cse = await id(`select id from programmes where slug = 'cse'`)
}, 60_000)
beforeEach(async () => {
  asha = await d.createUser(`Asha${++count}`)
})
afterAll(() => d.close())

type Profile = {
  university?: string
  programme?: string | null
  written?: string
  college?: string | null
  year?: number
  lateral?: boolean
  term?: number
  subjects?: string[]
}
const save = (user: string, p: Profile = {}) =>
  d.as(
    user,
    `select save_study_profile('Asha Sen', $1, $2, $3, $4, 'My College', $5, $6, $7, $8, 'en', 'standard', true, false)`,
    [
      p.university ?? makaut,
      p.programme === undefined ? cse : p.programme,
      p.written ?? '',
      p.college ?? null,
      p.year ?? 2025,
      p.lateral ?? false,
      p.term ?? 1,
      p.subjects ?? [],
    ],
  )
type Curriculum = {
  version: { label: string; from_year: number; to_year: number | null; verification: string } | null
  later: { label: string; from_year: number } | null
  rules: { id: string; kind: string; rule: string; applies_now: boolean }[]
  batch_year: number
  course: string
  own_college: boolean
  university: { short_name: string }
}
const curriculum = async (user: string) =>
  (await d.as<{ c: Curriculum }>(user, 'select my_curriculum() as c'))[0]!.c
const label = async (user: string) => (await curriculum(user)).version?.label

const addVersion = (programme: string, name: string, from: number, more = '') =>
  id(
    `insert into syllabus_versions (programme_id, label, from_year, source_url ${more ? ', ' + more.split('=')[0] : ''})
     values ($1, $2, $3, 'https://university.example/s.pdf' ${more ? ', ' + more.split('=')[1] : ''}) returning id`,
    [programme, name, from],
  )

describe('the syllabus of a batch', () => {
  it('differs between students admitted in 2025 and in 2026', async () => {
    await save(asha, { year: 2025 })
    await save(other, { year: 2026 })
    expect(await label(asha)).toBe('AICTE model curriculum, 2020-21')
    expect(await label(other)).toBe('NEP 2020 curriculum, 2026-27')
    // The student admitted in 2025 is told that later batches study something else.
    expect((await curriculum(asha)).later).toMatchObject({
      label: 'NEP 2020 curriculum, 2026-27',
      from_year: 2026,
    })
    expect((await curriculum(other)).later).toBeNull()
  })

  it('stays the same when newer versions appear, also after saving the profile again', async () => {
    await save(asha, { year: 2025 })
    const added = [
      await addVersion(cse, 'Revision for 2027', 2027),
      await addVersion(cse, 'Replacement from 2025', 2025),
    ]
    expect(await label(asha)).toBe('AICTE model curriculum, 2020-21')
    await save(asha, { year: 2025, term: 2 })
    expect(await label(asha)).toBe('AICTE model curriculum, 2020-21')
    // Someone who registers now starts with the version that applies from 2025.
    const late = await d.createUser('Late')
    await save(late, { year: 2025 })
    expect(await label(late)).toBe('Replacement from 2025')
    await d.setup('update student_enrolments set syllabus_version_id = null where user_id = $1', [
      late,
    ])
    await d.setup('delete from syllabus_versions where id = any($1)', [added])
  })

  it('is not taken from an import that nobody has reviewed, or from the archive', async () => {
    const added = await addVersion(cse, 'Imported for 2025', 2025, `verification='imported'`)
    await save(asha, { year: 2025 })
    expect(await label(asha)).toBe('AICTE model curriculum, 2020-21')
    await d.setup(`update syllabus_versions set verification = 'archived' where id = $1`, [added])
    const late = await d.createUser('Archive')
    await save(late, { year: 2025 })
    expect(await label(late)).toBe('AICTE model curriculum, 2020-21')
    await d.setup('delete from syllabus_versions where id = $1', [added])
  })

  it('follows the batch of a student who joined in the second year', async () => {
    await save(asha, { year: 2026, lateral: true, term: 3 })
    expect(await curriculum(asha)).toMatchObject({
      batch_year: 2025,
      version: { label: 'AICTE model curriculum, 2020-21' },
    })
    // Correcting this answer chooses again.
    await save(asha, { year: 2026, lateral: false })
    expect(await label(asha)).toBe('NEP 2020 curriculum, 2026-27')
  })

  it('can belong to one autonomous college', async () => {
    const [college, neighbour] = await Promise.all(
      ['Own Syllabus College', 'Ordinary College'].map((name) =>
        id('insert into institutions (university_id, name) values ($1, $2) returning id', [
          makaut,
          name,
        ]),
      ),
    )
    const own = await addVersion(cse, 'Autonomous 2024', 2024, `institution_id='${college}'`)
    await save(asha, { year: 2025, college })
    expect(await curriculum(asha)).toMatchObject({
      own_college: true,
      version: { label: 'Autonomous 2024' },
    })
    await save(other, { year: 2025, college: neighbour })
    expect(await curriculum(other)).toMatchObject({
      own_college: false,
      version: { label: 'AICTE model curriculum, 2020-21' },
    })
    await d.setup('delete from student_enrolments where syllabus_version_id = $1', [own])
    await d.setup('delete from institutions where id = any($1)', [[college, neighbour]])
  })
})

describe('official rules for a change of syllabus', () => {
  it('count only after approval, and the student decides', async () => {
    const from = await id(
      `select id from syllabus_versions where programme_id = $1 and from_year < 2026 order by from_year desc limit 1`,
      [cse],
    )
    const to = await id(
      `select id from syllabus_versions where programme_id = $1 and from_year = 2026`,
      [cse],
    )
    const papers = await d.setup<{ id: string; code: string }>(
      'select id, code from subjects where syllabus_version_id = $1 order by code limit 2',
      [from],
    )
    await d.setup(
      `insert into subjects (syllabus_version_id, semester, code, name) values ($1, 3, $2, 'Same paper')`,
      [to, papers[0]!.code],
    )
    await save(asha, { year: 2025, term: 2, subjects: papers.map((p) => p.id) })
    const [rule] = await d.as<{ id: string }>(
      admin,
      `insert into curriculum_transitions (from_version, to_version, kind, from_year, to_year, from_semester, rule, source_url)
       values ($1, $2, 'move', 2025, 2025, 3, 'The batch of 2025 continues with the new syllabus from semester 3.', 'https://university.example/notice.pdf')
       returning id`,
      [from, to],
    )
    const follow = () => d.as(asha, 'select follow_transition($1)', [rule!.id])
    expect((await curriculum(asha)).rules).toEqual([])
    expect(await d.as(asha, 'select id from curriculum_transitions')).toEqual([])
    await expect(follow()).rejects.toThrow(/does not apply/)

    await d.as(admin, `select review_record('curriculum_transitions', $1, 'verified')`, [rule!.id])
    // Approved, but the student is still in semester 2.
    expect((await curriculum(asha)).rules).toMatchObject([{ id: rule!.id, applies_now: false }])
    await expect(follow()).rejects.toThrow(/does not apply/)
    await save(asha, { year: 2025, term: 3, subjects: papers.map((p) => p.id) })
    expect((await curriculum(asha)).rules).toMatchObject([{ applies_now: true }])
    // Nothing changes until the student agrees.
    expect(await label(asha)).toBe('AICTE model curriculum, 2020-21')
    await follow()
    expect(await label(asha)).toBe('NEP 2020 curriculum, 2026-27')
    expect(
      await d.as(
        asha,
        'select s.code from student_subjects m join subjects s on s.id = m.subject_id',
      ),
    ).toEqual([{ code: papers[0]!.code }])
    // Saving the profile afterwards does not move the student back.
    await save(asha, { year: 2025, term: 3 })
    expect(await label(asha)).toBe('NEP 2020 curriculum, 2026-27')

    // Another batch cannot use the rule.
    await save(other, { year: 2024, term: 5 })
    await expect(d.as(other, 'select follow_transition($1)', [rule!.id])).rejects.toThrow(
      /does not apply/,
    )
    // Changing the text takes the approval away.
    await d.as(
      admin,
      `update curriculum_transitions set rule = rule || ' Changed.' where id = $1`,
      [rule!.id],
    )
    expect(await one('select verification, verified_by from curriculum_transitions')).toEqual({
      verification: 'unverified',
      verified_by: null,
    })
    await d.setup('delete from curriculum_transitions')
    await d.setup(`delete from subjects where syllabus_version_id = $1 and name = 'Same paper'`, [
      to,
    ])
  })
})

describe('universities without a syllabus', () => {
  let university: string, college: string, law: string
  beforeAll(async () => {
    university = await id(
      `insert into universities (name, short_name) values ('Test University', 'TU') returning id`,
    )
    college = await id(
      `insert into institutions (university_id, name) values ($1, 'Test Law College') returning id`,
      [university],
    )
    law = await id(
      `insert into programmes (university_id, degree, branch, semesters, term_kind) values ($1, 'LL.B.', '', 3, 'year') returning id`,
      [university],
    )
  })

  it('accept students, and say that no syllabus is known', async () => {
    await save(asha, { university, programme: law, college, term: 2 })
    expect(await curriculum(asha)).toMatchObject({
      university: { short_name: 'TU' },
      course: 'LL.B.',
      term_kind: 'year',
      version: null,
      later: null,
      rules: [],
    })
    // The name of a listed college comes from the list.
    expect(await d.as(asha, 'select institution_name from student_enrolments')).toEqual([
      { institution_name: 'Test Law College' },
    ])
    await save(asha, { university, programme: null, written: 'B.A. Bengali' })
    expect(await curriculum(asha)).toMatchObject({ course: 'B.A. Bengali', version: null })
  })

  it('gets the syllabus when it is added and the profile is saved again', async () => {
    await save(asha, { university, programme: law })
    const added = await addVersion(law, 'Syllabus of 2024', 2024)
    expect(await label(asha)).toBeUndefined()
    await save(asha, { university, programme: law })
    expect(await label(asha)).toBe('Syllabus of 2024')
    await d.setup('delete from student_enrolments where syllabus_version_id = $1', [added])
    await d.setup('delete from syllabus_versions where id = $1', [added])
  })

  it('refuses combinations that do not exist', async () => {
    await expect(save(asha, { university, programme: cse })).rejects.toThrow(/course does not/)
    await expect(save(asha, { college })).rejects.toThrow(/college does not/)
    await expect(save(asha, { university, programme: law, term: 4 })).rejects.toThrow(
      /That year is not part/,
    )
    await expect(save(asha, { programme: null })).rejects.toThrow(/Choose your course/)
    await expect(save(asha, { year: 2090 })).rejects.toThrow(/future/)
    const hidden = await id(
      `insert into universities (name, short_name, is_active) values ('Closed', 'CLOSED', false) returning id`,
    )
    await expect(
      save(asha, { university: hidden, programme: null, written: 'X Y' }),
    ).rejects.toThrow(/Choose your university/)
    expect(await d.as(asha, 'select * from student_enrolments')).toEqual([])
    expect(await curriculum(asha)).toBeNull()
  })
})

describe('subjects that a student adds', () => {
  const add = (user: string, name: string, code = '') =>
    d.as<{ id: string }>(user, 'select add_own_subject($1, $2) as id', [name, code])
  const mine = async (user: string) =>
    (
      await d.as<{ name: string }>(
        user,
        `select s.name from student_subjects m join subjects s on s.id = m.subject_id order by s.name`,
      )
    ).map((row) => row.name)

  it('are private, also for administrators, and are not in the log', async () => {
    await expect(add(asha, 'Political Science')).rejects.toThrow(/Set up your profile/)
    await save(asha, { programme: null, written: 'B.A. in Bengali' })
    const [own] = await add(asha, '  Modern   poetry ', 'ben-a-cc-5')
    expect(await d.as(asha, 'select name, code from subjects where id = $1', [own!.id])).toEqual([
      { name: 'Modern poetry', code: 'BEN-A-CC-5' },
    ])
    for (const person of [other, admin, null])
      expect(await d.as(person, 'select 1 from subjects where id = $1', [own!.id])).toEqual([])
    await d.as(admin, `update subjects set name = 'Changed' where id = $1`, [own!.id])
    await d.as(admin, 'delete from subjects where id = $1', [own!.id])
    await expect(d.as(other, 'select remove_own_subject($1)', [own!.id])).rejects.toThrow(
      /did not add/,
    )
    await expect(
      d.as(
        admin,
        `insert into subjects (owner_id, semester, code, name) values ($1, 1, '', 'Forged')`,
        [asha],
      ),
    ).rejects.toThrow(/row-level security/)
    expect(await mine(asha)).toEqual(['Modern poetry'])
    expect(await d.setup('select 1 from activity_logs where entity_id = $1', [own!.id])).toEqual([])
    // The server uses such a subject only for its owner.
    const details = (user: string) =>
      d.asService<{ x: unknown }>('select paper_details($1, $2) as x', [own!.id, user])
    expect((await details(asha))[0]!.x).toMatchObject({
      name: 'Modern poetry',
      course: 'B.A. in Bengali',
      syllabus: null,
    })
    expect((await details(other))[0]!.x).toBeNull()
  })

  it('stay when the profile is saved, and results stay when one is removed', async () => {
    const [paper] = await d.setup<{ id: string }>(
      `select s.id from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
       where v.programme_id = $1 and v.from_year = 2020 limit 1`,
      [cse],
    )
    await save(asha, { subjects: [paper!.id] })
    const [own] = await add(asha, 'French')
    await add(asha, 'German')
    expect(await add(asha, 'FRENCH', 'FR1')).toEqual([own])
    await save(asha, { subjects: [paper!.id] })
    expect(await mine(asha)).toHaveLength(3)

    await d.setup(
      `insert into quizzes (owner_id, subject_id, title, kind) values ($1, $2, 'French test', 'practice')`,
      [asha, own!.id],
    )
    const [german] = await d.as<{ id: string }>(
      asha,
      `select id from subjects where name = 'German'`,
    )
    for (const subject of [own!, german!])
      await d.as(asha, 'select remove_own_subject($1)', [subject.id])
    expect(await mine(asha)).toHaveLength(1)
    expect(await d.as(asha, 'select name from subjects where owner_id is not null')).toEqual([
      { name: 'French' },
    ])
  })
})

describe('the documents that the tutor may quote', () => {
  const paper = (stream: string, code: string) =>
    id(
      `select s.id from subjects s join syllabus_versions v on v.id = s.syllabus_version_id
       join programmes p on p.id = v.programme_id
       where p.slug = $1 and s.code = $2 and v.from_year <= 2025 order by v.from_year desc limit 1`,
      [stream, code],
    )
  const papersFor = async (user: string | null, subject: string | null) =>
    (await d.setup<{ id: string }>('select private.papers_for($1, $2) as id', [user, subject])).map(
      (p) => p.id,
    )
  const vector = `[${Array(1536).fill(0.5).join(',')}]`
  const search = (user: string, subject: string | null) =>
    d.asService<{ title: string; paper: string }>(
      `select title, paper from search_knowledge($1, 'stack queue', $2, 5, $3)`,
      [vector, subject, user],
    )
  const document = async (subject: string, title: string) => {
    const resource = await id(
      `insert into academic_resources (subject_id, title, trust, source_name, licence, permission_confirmed, byte_size, sha256, status)
       values ($1, $2, 'official', 'Test', 'Test', true, 10, encode(sha256(convert_to($2, 'UTF8')), 'hex'), 'approved') returning id`,
      [subject, title],
    )
    await d.setup(
      `insert into document_chunks (resource_id, position, page, content, embedding) values ($1, 0, 1, 'A stack and a queue', $2)`,
      [resource, vector],
    )
  }

  it('serve the same paper in every branch, but only under the same syllabus', async () => {
    const own = await paper('cse', 'PCC-CS301')
    const shared = await paper('cse-aiml', 'PCC-CS301')
    expect(own).not.toBe(shared)
    const found = await papersFor(null, own)
    expect(found).toContain(own)
    const names = await d.setup<{ code: string; name: string; from_year: number }>(
      `select distinct s.code, s.name, v.from_year from subjects s
       join syllabus_versions v on v.id = s.syllabus_version_id where s.id = any($1)`,
      [found],
    )
    expect(names).toHaveLength(1)
    expect(names[0]!.code).toBe('PCC-CS301')
  })

  it('never come from another university, another syllabus or a paper of another student', async () => {
    const university = await id(
      `insert into universities (name, short_name) values ('Second Test University', 'TU2') returning id`,
    )
    const programme = await id(
      `insert into programmes (university_id, degree, branch, semesters) values ($1, 'B.Sc.', 'Computer Science', 6) returning id`,
      [university],
    )
    const version = await addVersion(programme, 'Syllabus of 2020', 2020)
    // The same code and name as at MAKAUT.
    const twin = await id(
      `insert into subjects (syllabus_version_id, code, name, semester)
       select $1, code, name, 3 from subjects where id = $2 returning id`,
      [version, await paper('cse', 'PCC-CS301')],
    )
    await document(twin, 'Notes of the second university')
    await document(await paper('cse', 'PCC-CS301'), 'Notes of MAKAUT')

    await save(asha, { year: 2025, term: 3 })
    await save(other, { university, programme, year: 2025, term: 3 })
    const titles = async (user: string, subject: string | null) =>
      (await search(user, subject)).map((s) => s.title)
    // A general question searches only the student's own syllabus.
    expect(await titles(asha, null)).toEqual(['Notes of MAKAUT'])
    expect(await titles(other, null)).toEqual(['Notes of the second university'])
    expect(await titles(asha, twin)).toEqual(['Notes of the second university'])
    expect((await search(asha, null))[0]!.paper).toContain('(PCC-CS301), ')

    // A student whose course has no syllabus gets no documents, and the tutor is told so.
    await save(other, { university, programme: null, written: 'B.A. Bengali' })
    expect(await titles(other, null)).toEqual([])
    const [session] = await d.as<{ id: string }>(
      other,
      `insert into learning_sessions (title) values ('General') returning id`,
    )
    const { c } = await one<{ c: { has_sources: boolean; study: object } }>(
      'select tutor_context($1, $2) as c',
      [other, session!.id],
    )
    expect(c).toMatchObject({
      has_sources: false,
      study: { course: 'B.A. Bengali', university: 'Second Test University', syllabus: null },
    })
    await d.setup(`delete from academic_resources where source_name = 'Test'`)
  })

  it('are searched by the server only', async () => {
    await expect(
      d.as(asha, `select * from search_knowledge($1, 'x', null, 5, $2)`, [vector, asha]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      d.as(asha, 'select paper_details(gen_random_uuid(), gen_random_uuid())'),
    ).rejects.toThrow(/permission denied/)
  })
})

describe('records of universities, colleges and courses', () => {
  it('can be read by everyone and changed only by administrators', async () => {
    for (const who of [null, asha]) {
      expect(await d.as(who, 'select id from universities limit 1')).toHaveLength(1)
      await d.as(who, 'select id from institutions limit 1')
      await expect(
        d.as(who, `insert into universities (name, short_name) values ('A', 'B')`),
      ).rejects.toThrow(/permission denied|row-level/)
      await expect(
        d.as(
          who,
          `insert into institution_programmes (institution_id, programme_id) values ($1, $1)`,
          [cse],
        ),
      ).rejects.toThrow(/permission denied|row-level/)
      await expect(
        d.as(who, `select review_record('programmes', $1, 'verified')`, [cse]),
      ).rejects.toThrow(/permission|not on the website/i)
    }
    // Who checked a record is not public, and "checked" cannot be typed in.
    await expect(d.as(null, 'select verified_by from universities')).rejects.toThrow(
      /permission denied/,
    )
    await expect(d.as(admin, `update programmes set verification = 'verified'`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(
      d.as(asha, `update student_enrolments set semester = 2 where user_id = $1`, [asha]),
    ).rejects.toThrow(/permission denied/)
  })

  it('are verified only against a named source, and lose the mark with an edit', async () => {
    const state = () =>
      one('select verification, verified_by from universities where short_name = $1', ['RVW'])
    const university = await id(
      `insert into universities (name, short_name) values ('Review University', 'RVW') returning id`,
    )
    const review = (to: string) =>
      d.as(admin, `select review_record('universities', $1, $2::public.verification)`, [
        university,
        to,
      ])
    await expect(review('verified')).rejects.toThrow(/official source first/)
    await d.as(
      admin,
      `update universities set source_url = 'https://www.ugc.gov.in' where id = $1`,
      [university],
    )
    await review('verified')
    expect(await state()).toEqual({ verification: 'verified', verified_by: admin })
    await d.as(admin, `update universities set website = 'https://rvw.example' where id = $1`, [
      university,
    ])
    expect(await state()).toEqual({ verification: 'unverified', verified_by: null })
    await expect(
      d.as(admin, `select review_record('profiles', $1, 'verified')`, [admin]),
    ).rejects.toThrow(/cannot be reviewed/)
    expect(
      await d.setup(
        `select action from activity_logs where entity = 'universities' and entity_id = $1 order by id`,
        [university],
      ),
    ).toEqual([
      { action: 'universities.update' },
      { action: 'universities.update' },
      { action: 'record.verified' },
      { action: 'universities.update' },
    ])
  })
})

describe('coverage', () => {
  it('follows from the records and not from a label', async () => {
    const university = await id(
      `insert into universities (name, short_name) values ('Stage University', 'STG') returning id`,
    )
    const stage = async () =>
      (
        await d.as<{ stage: number }>(
          null,
          'select stage from academic_coverage() where university_id = $1',
          [university],
        )
      )[0]!.stage
    expect(await stage()).toBe(1)
    await d.setup(`update universities set verification = 'verified' where id = $1`, [university])
    expect(await stage()).toBe(2)
    await d.setup(`insert into institutions (university_id, name) values ($1, 'A College')`, [
      university,
    ])
    expect(await stage()).toBe(3)
    const course = await id(
      `insert into programmes (university_id, degree, branch) values ($1, 'B.A.', 'History') returning id`,
      [university],
    )
    expect(await stage()).toBe(4)
    const version = await addVersion(course, 'First', 2024)
    expect(await stage()).toBe(4)
    const paper = await id(
      `insert into subjects (syllabus_version_id, semester, code, name) values ($1, 1, 'H1', 'Early India') returning id`,
      [version],
    )
    expect(await stage()).toBe(5)
    await d.setup(`update syllabus_versions set verification = 'approved' where id = $1`, [version])
    expect(await stage()).toBe(6)
    await d.setup(
      'insert into subject_question_sets (subject_id, set_id) select $1, id from question_sets limit 1',
      [paper],
    )
    expect(await stage()).toBe(7)
    // Withdrawing one check leaves the others as they are, and nothing is claimed that is not true.
    await d.setup(`update universities set verification = 'imported' where id = $1`, [university])
    expect(
      await d.as(null, 'select stage, steps from academic_coverage() where university_id = $1', [
        university,
      ]),
    ).toEqual([{ stage: 6, steps: [true, false, true, true, true, true, false] }])
  })
})
