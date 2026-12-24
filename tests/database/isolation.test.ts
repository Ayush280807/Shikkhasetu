// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'
import { populate } from '../support/population'

/**
 * Who may see and change which records, written down a second time, independently of the rules
 * inside the database, and compared with what the database really gives to each kind of person.
 * A new table or function fails here until somebody has decided who may use it.
 */
let d: Database
let person: (name: string) => string
beforeAll(async () => {
  d = await createDatabase()
  person = await populate(d)
}, 120_000)
afterAll(() => d.close())

type Role = 'visitor' | 'person' | 'teacher' | 'reviewer' | 'admin' | 'owner'
/** A condition for the rows of a table. $1 is the person who looks. Every role adds to "person". */
type Rule = Partial<Record<Role, string>>

const viewers: { name: string; roles: Role[]; level?: 'aal1' }[] = [
  { name: 'visitor', roles: ['visitor'] },
  { name: 'student-1', roles: ['person'] },
  { name: 'student-2', roles: ['person'] },
  { name: 'teacher-1', roles: ['person', 'teacher'] },
  { name: 'teacher-2', roles: ['person', 'teacher'] },
  { name: 'reviewer-1', roles: ['person', 'reviewer'] },
  { name: 'admin-1', roles: ['person', 'reviewer', 'admin'] },
  { name: 'owner-1', roles: ['person', 'reviewer', 'admin', 'owner'] },
  // Without the code from the phone, the team has no more rights than a student.
  { name: 'admin-2', roles: ['person'], level: 'aal1' },
  { name: 'reviewer-2', roles: ['person'], level: 'aal1' },
]

const own: Rule = { person: 'user_id = $1' }
const everyone: Rule = { visitor: 'true', person: 'true' }
const team: Rule = { admin: 'true' }
const myClasses = 'select id from classes where teacher_id = $1'
const joined = 'select class_id from class_members where student_id = $1'
const inClass: Rule = {
  person: `class_id in (${joined})`,
  teacher: `class_id in (${myClasses})`,
}
const published = `status in ('verified', 'approved', 'archived') or (status = 'collected' and is_open)`
const papers = (condition: string) => `paper_id in (select id from past_papers where ${condition})`

const mayRead: Record<string, Rule> = {
  academic_resources: { person: `status = 'approved'`, admin: 'true' },
  activity_logs: { reviewer: 'actor_id = $1', owner: 'true' },
  ai_allowances: team,
  ai_limits: team,
  ai_models: team,
  ai_requests: team,
  assignment_submissions: {
    person: 'student_id = $1',
    teacher: `assignment_id in (select id from assignments where class_id in (${myClasses}))`,
  },
  assignments: {
    person: `is_published and class_id in (${joined})`,
    teacher: `class_id in (${myClasses})`,
  },
  attempt_answers: { person: 'attempt_id in (select id from quiz_attempts where user_id = $1)' },
  background_jobs: team,
  class_announcements: inClass,
  class_members: { person: 'student_id = $1', teacher: `class_id in (${myClasses})` },
  class_resources: inClass,
  classes: { person: `id in (${joined})`, teacher: 'teacher_id = $1' },
  content_reports: { person: 'reporter_id = $1', reviewer: 'person_id is null', admin: 'true' },
  curriculum_transitions: {
    visitor: `verification = 'verified'`,
    person: `verification = 'verified'`,
    admin: 'true',
  },
  document_chunks: team,
  document_pages: team,
  exam_answers: { person: 'true' },
  import_rows: team,
  important_questions: everyone,
  imports: team,
  ingestion_jobs: team,
  institution_programmes: everyone,
  institutions: everyone,
  job_runs: team,
  learning_preferences: own,
  learning_sessions: own,
  learning_summaries: own,
  messages: own,
  news_items: { visitor: published, person: published, reviewer: 'true' },
  news_links: {},
  news_marks: own,
  news_sources: everyone,
  notification_preferences: own,
  notifications: own,
  past_paper_pages: { person: papers('user_id = $1'), reviewer: papers(`sharing <> 'private'`) },
  past_papers: { person: `user_id = $1 or sharing = 'approved'`, reviewer: `sharing <> 'private'` },
  past_questions: {
    person: papers(`user_id = $1 or sharing = 'approved'`),
    reviewer: papers(`sharing <> 'private'`),
  },
  platform_settings: everyone,
  profiles: { person: 'id = $1', admin: 'true' },
  programmes: everyone,
  question_answers: {
    teacher: 'question_id in (select id from questions where in_bank or owner_id = $1)',
    admin: 'question_id in (select id from questions where in_bank or owner_id is null)',
  },
  question_marks: own,
  question_sets: everyone,
  questions: { person: 'owner_id = $1', teacher: 'in_bank', admin: 'in_bank or owner_id is null' },
  quiz_attempts: own,
  quiz_questions: { person: 'quiz_id in (select id from quizzes where owner_id = $1)' },
  quizzes: {
    person: `owner_id = $1 or id in (select quiz_id from assignments where is_published and class_id in (${joined}))`,
  },
  source_checks: team,
  student_enrolments: own,
  student_subjects: own,
  subject_question_sets: everyone,
  subjects: {
    visitor: 'is_active and syllabus_version_id is not null',
    person: 'owner_id is null or owner_id = $1',
  },
  syllabus_versions: everyone,
  teacher_profiles: { person: 'user_id = $1', admin: 'true' },
  topic_progress: own,
  topics: { person: 'true' },
  units: { person: 'true' },
  universities: everyone,
  university_follows: own,
  uploads: own,
  user_roles: { person: 'user_id = $1', admin: 'true' },
}

const paperToEdit: Rule = {
  person: papers(`user_id = $1 and sharing in ('private', 'rejected') and status <> 'uploading'`),
  reviewer: papers(`sharing in ('requested', 'approved')`),
}
const mayUpdate: Record<string, Rule> = {
  assignments: { teacher: `class_id in (${myClasses})` },
  classes: { teacher: 'teacher_id = $1' },
  important_questions: { reviewer: 'any' },
  learning_preferences: own,
  learning_sessions: own,
  notification_preferences: own,
  notifications: own,
  past_questions: paperToEdit,
  profiles: { person: 'id = $1' },
  question_marks: own,
  uploads: own,
}
const mayDelete: Record<string, Rule> = {
  assignments: { teacher: `class_id in (${myClasses})` },
  class_announcements: { teacher: `class_id in (${myClasses})` },
  class_members: { person: 'student_id = $1', teacher: `class_id in (${myClasses})` },
  class_resources: { teacher: `class_id in (${myClasses})` },
  classes: { teacher: 'teacher_id = $1' },
  learning_sessions: own,
  learning_summaries: own,
  notifications: own,
  past_papers: { person: 'user_id = $1', admin: 'any' },
  past_questions: paperToEdit,
  question_marks: own,
  questions: { person: 'owner_id = $1', admin: 'any' },
  quizzes: { person: 'owner_id = $1' },
  topic_progress: own,
  university_follows: own,
  uploads: own,
}
/** Tables of the team, which nobody else can change in any way. */
const teamTables = [
  'academic_resources',
  'ai_limits',
  'ai_models',
  'curriculum_transitions',
  'document_chunks',
  'exam_answers',
  'important_questions',
  'institution_programmes',
  'institutions',
  'news_sources',
  'platform_settings',
  'programmes',
  'question_sets',
  'subject_question_sets',
  'subjects',
  'syllabus_versions',
  'topics',
  'units',
  'universities',
]

type Viewer = (typeof viewers)[number]
const idOf = (viewer: Viewer) => (viewer.name === 'visitor' ? null : person(viewer.name))
/** All conditions of the roles of this person together. */
const condition = (rule: Rule, viewer: Viewer) =>
  viewer.roles
    .map((role) => rule[role] && `(${rule[role]})`)
    .filter(Boolean)
    .join(' or ') || 'false'

/** Runs something as this person, looks at the result, and undoes everything. */
async function attempt(
  viewer: Viewer,
  sql: string,
  params: unknown[] = [],
  look = 'select 0 as n',
) {
  const before = await fingerprint(viewer)
  /** The tables in which records of other people are different afterwards. */
  let changed: string[] = []
  let result: { rows: Record<string, unknown>[]; affectedRows?: number } | undefined
  let code: string | undefined
  let count = 0
  await d.db
    .transaction(async (tx) => {
      const user = idOf(viewer)
      await tx.query(
        `select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.aal', $2, true)`,
        [user ?? '', user ? (viewer.level ?? 'aal2') : ''],
      )
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`)
      result = await tx.query<Record<string, unknown>>(sql, params)
      await tx.exec('reset role')
      count = Number((await tx.query<{ n: number }>(look)).rows[0]!.n)
      const after = await fingerprint(viewer, tx)
      changed = Object.keys(after).filter((table) => after[table] !== before[table])
      await tx.rollback()
    })
    .catch((error: { code?: string; message: string }) => {
      if (!error.code) throw error
      code = error.code
    })
  return { result, code, changed, count }
}
/** One number for the content of each table, without the records that belong to this person. */
async function fingerprint(viewer: Viewer, tx: { query: typeof d.db.query } = d.db) {
  const roles = viewer.roles.filter((role) => role === 'person' || role === 'teacher')
  const sums = Object.entries(mayRead)
    .filter(([table]) => !teamTables.includes(table))
    .map(([table, rule]) => {
      const mine = condition(rule, { ...viewer, roles }).replaceAll('$1', `'${idOf(viewer)}'`)
      return `(select coalesce(sum(hashtextextended(x::text, 0)), 0)::text
        from ${table} x where not coalesce(${mine}, false)) as ${table}`
    })
  return (await tx.query<Record<string, string>>(`select ${sums.join(', ')}`)).rows[0]!
}
/** How many records of one person point to something private of another person. Always none. */
const crossed = `select
    (select count(*) from student_subjects m join subjects s on s.id = m.subject_id and s.owner_id <> m.user_id)
  + (select count(*) from learning_sessions m join subjects s on s.id = m.subject_id and s.owner_id <> m.user_id)
  + (select count(*) from quizzes m join subjects s on s.id = m.subject_id and s.owner_id <> m.owner_id)
  + (select count(*) from classes m join subjects s on s.id = m.subject_id and s.owner_id <> m.teacher_id)
  + (select count(*) from questions m join subjects s on s.id = m.subject_id
      where s.owner_id is not null and s.owner_id is distinct from m.owner_id)
  + (select count(*) from past_papers m join subjects s on s.id = m.subject_id
      where s.owner_id is not null and s.owner_id is distinct from m.user_id)
  + (select count(*) from quiz_questions m join quizzes z on z.id = m.quiz_id join questions q on q.id = m.question_id
      where not q.in_bank and q.owner_id is distinct from z.owner_id)
  + (select count(*) from question_marks m join past_questions q on q.id = m.question_id
      join past_papers p on p.id = q.paper_id where p.sharing = 'private' and p.user_id <> m.user_id) as n`
const denied = '42501'

async function keysOf(table: string) {
  const [row] = await d.setup<{ keys: string }>(
    `select string_agg(quote_ident(a.attname), ', ' order by a.attnum) as keys
     from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
     where i.indrelid = $1::regclass and i.indisprimary`,
    [table],
  )
  return row!.keys
}
/** The columns of a table that signed-in people may write at all. */
async function columnsOf(table: string, action: 'insert' | 'update') {
  const rows = await d.setup<{ name: string }>(
    `select quote_ident(attname) as name from pg_attribute where attrelid = $1::regclass and attnum > 0
       and not attisdropped and attgenerated = '' and has_column_privilege('authenticated', attrelid, attnum, $2)`,
    [table, action],
  )
  return rows.map((row) => row.name)
}

it('has a decision for every table', async () => {
  const tables = await d.setup<{ name: string }>(
    `select tablename as name from pg_tables where schemaname = 'public' order by 1`,
  )
  expect(Object.keys(mayRead).sort()).toEqual(tables.map((t) => t.name))
  // Every table has records, also of other people, or this file would prove nothing.
  for (const table of Object.keys(mayRead).filter((name) => name !== 'news_links')) {
    const [row] = await d.setup<{ n: number }>(`select count(*)::int as n from ${table}`)
    expect(row!.n, table).toBeGreaterThan(0)
  }
})

describe('reading', () => {
  it.each(viewers)('$name ($roles) sees only what this role may see', async (viewer) => {
    for (const [table, rule] of Object.entries(mayRead)) {
      const keys = await keysOf(table)
      const where = condition(rule, viewer)
      const user = idOf(viewer)
      const expected = await d.setup<{ key: string }>(
        `select jsonb_build_array(${keys})::text as key from ${table} where ${where}${user ? ' and $1::uuid is not null' : ''} order by 1`,
        user ? [user] : [],
      )
      const seen = await d
        .as<{ key: string }>(
          user,
          `select jsonb_build_array(${keys})::text as key from ${table} order by 1`,
          [],
          viewer.level ?? 'aal2',
        )
        .catch((error: { code?: string }) => {
          if (error.code !== denied) throw error
          return []
        })
      expect(seen.length, `${viewer.name} reads ${table}`).toBe(expected.length)
      expect(seen, `${viewer.name} reads ${table}`).toEqual(expected)
    }
  })
})

describe('changing', () => {
  it.each(viewers)('$name ($roles) cannot change records of others', async (viewer) => {
    const user = idOf(viewer)
    for (const table of Object.keys(mayRead)) {
      for (const action of ['update', 'delete'] as const) {
        const rule = (action === 'update' ? mayUpdate : mayDelete)[table] ?? {}
        const isTeams = teamTables.includes(table)
        if (isTeams && viewer.roles.includes('admin')) continue
        const where = condition(rule, viewer)
        if (where.includes('any')) continue
        const [allowed] = await d.setup<{ n: number }>(
          `select count(*)::int as n from ${table} where ${where}${user ? ' and $1::uuid is not null' : ''}`,
          user ? [user] : [],
        )
        const columns = await columnsOf(table, 'update')
        if (action === 'update' && !columns.length) continue
        const { result, code } = await attempt(
          viewer,
          action === 'delete'
            ? `delete from ${table}`
            : `update ${table} set ${columns.map((c) => `${c} = ${c}`).join(', ')}`,
        )
        const what = `${viewer.name}: ${action} ${table} (${code ?? 'worked'})`
        if (allowed!.n) expect(result?.affectedRows, what).toBe(allowed!.n)
        else expect(code === denied || result?.affectedRows === 0, what).toBe(true)
      }
    }
  })

  it.each(viewers.filter((v) => !v.roles.includes('admin')))(
    '$name ($roles) cannot add a record in the name of someone else',
    async (viewer) => {
      const user = idOf(viewer)
      for (const table of Object.keys(mayRead)) {
        const columns = await columnsOf(table, 'insert')
        if (!columns.length) continue
        const isTeams = teamTables.includes(table)
        const mine = isTeams
          ? 'false'
          : condition({ ...mayUpdate[table], ...mayDelete[table] }, viewer)
        const others = `from ${table} t where not coalesce(${mine.replaceAll('$1', `'${user}'`)}, false)`
        const [row] = await d.setup<{ record: Record<string, unknown>; n: number }>(
          `select to_jsonb(t) as record, count(*) over () as n ${others} limit 1`,
        )
        expect(row, `a ${table} of someone else for ${viewer.name}`).toBeDefined()
        const { code, count } = await attempt(
          viewer,
          `insert into ${table} (${columns.join(', ')}) select ${columns.join(', ')} from jsonb_populate_record(null::${table}, $1)`,
          [row!.record],
          `select count(*) as n ${others}`,
        )
        // Some tables always write down the person who adds something. That is just as good, and
        // 23505 then means that this person already has such a record.
        const what = `${viewer.name} adds to ${table}`
        const isMarked = !columns.includes('user_id') && code === '23505'
        if (code) expect(isMarked ? denied : code, what).toBe(denied)
        else expect(count, what).toBe(Number(row!.n))
      }
    },
  )

  it.each(viewers.filter((v) => !v.roles.includes('admin') && v.name !== 'visitor'))(
    '$name ($roles) cannot point a record at something private of someone else',
    async (viewer) => {
      const user = idOf(viewer)
      const links = await d.setup<{ table: string; column: string; target: string; key: string }>(
        `select conrelid::regclass::text as table, a.attname as column, confrelid::regclass::text as target, b.attname as key
         from pg_constraint c join pg_attribute a on a.attrelid = conrelid and a.attnum = conkey[1]
           join pg_attribute b on b.attrelid = confrelid and b.attnum = confkey[1]
         where contype = 'f' and connamespace = 'public'::regnamespace and cardinality(conkey) = 1
           and confrelid::regclass::text = any ($1)`,
        [Object.keys(mayRead)],
      )
      for (const { table, column, target, key } of links) {
        const columns = await columnsOf(table, 'insert')
        if (teamTables.includes(table) || !columns.includes(column)) continue
        const asUser = (rule: string) => rule.replaceAll('$1', `'${user}'`)
        const [hidden] = await d.setup<{ id: string }>(
          `select ${key} as id from ${target} where not coalesce(${asUser(condition(mayRead[target]!, viewer))}, false) limit 1`,
        )
        const [own] = await d.setup<{ record: Record<string, unknown> }>(
          `select to_jsonb(t) as record from ${table} t where ${asUser(condition(mayDelete[table] ?? {}, viewer))} limit 1`,
        )
        if (!hidden || !own) continue
        const { code } = await attempt(
          viewer,
          `insert into ${table} (${columns.join(', ')}) select ${columns.join(', ')} from jsonb_populate_record(null::${table}, $1)`,
          [{ ...own.record, [column]: hidden.id }],
        )
        expect(code, `${viewer.name}: ${table}.${column} → ${target}`).toBe(denied)
      }
    },
  )
})

describe('files', () => {
  const folder = `split_part(name, '/', 1)::uuid`
  const paperFiles = (where: string) =>
    `case when bucket_id = 'papers' then ${folder} in (select id from past_papers where ${where}) else false end`
  const mayOpen: Rule = {
    person: `case when bucket_id = 'uploads' then ${folder} = $1 else false end or ${paperFiles('user_id = $1')}`,
    reviewer: paperFiles(`sharing <> 'private'`),
    admin: `bucket_id = 'documents'`,
  }

  it.each(viewers)('$name ($roles) opens only permitted files', async (viewer) => {
    const user = idOf(viewer)
    const mine = condition(mayOpen, viewer).replaceAll('$1', `'${user}'`)
    const list = `select bucket_id, name from storage.objects`
    const expected = await d.setup(`${list} where ${mine} order by 1, 2`)
    const seen = await d
      .as(user, `${list} order by 1, 2`, [], viewer.level ?? 'aal2')
      .catch((error: { code?: string }) => {
        if (error.code !== denied) throw error
        return []
      })
    expect(seen).toEqual(expected)
    const [files] = await d.setup<{ buckets: number; n: number }>(
      'select count(distinct bucket_id)::int as buckets, count(*)::int as n from storage.objects',
    )
    expect(files!.buckets).toBe(3)
    expect(seen.length).toBeLessThan(files!.n)

    for (const sql of [
      `delete from storage.objects where not coalesce(${mine}, false)`,
      `update storage.objects set name = name where not coalesce(${mine}, false)`,
    ]) {
      const { code, result } = await attempt(viewer, sql)
      expect(code === denied || result?.affectedRows === 0, sql).toBe(true)
    }
    // Into the folder of someone else, into a paper that is already complete, and among the documents.
    for (const [bucket, name] of [
      ['uploads', `${person('student-3')}/${crypto.randomUUID()}.jpg`],
      ['uploads', `${user}/../${person('student-3')}/${crypto.randomUUID()}.jpg`],
      ['uploads', `${user}/page.html`],
      ['papers', `${crypto.randomUUID()}/1.jpg`],
      ...(viewer.roles.includes('admin') ? [] : [['documents', 'mine.pdf']]),
    ]) {
      const { code } = await attempt(
        viewer,
        'insert into storage.objects (bucket_id, name) values ($1, $2)',
        [bucket, name],
      )
      expect(code, `${bucket}/${name}`).toBe(denied)
    }
  })
})

describe('functions', () => {
  /** Only for the team: the lowest role that may use them. */
  const teamOnly: Record<string, 'reviewer' | 'admin' | 'owner'> = {
    admin_ai_models: 'admin',
    admin_ai_report: 'admin',
    admin_archive_class: 'admin',
    admin_classes: 'admin',
    admin_dashboard: 'admin',
    admin_end_sessions: 'admin',
    admin_figures: 'admin',
    admin_jobs: 'admin',
    admin_list_users: 'admin',
    admin_overview: 'admin',
    admin_retry_jobs: 'admin',
    admin_security: 'owner',
    admin_set_ai_allowance: 'admin',
    admin_set_role: 'admin',
    admin_set_status: 'admin',
    admin_system: 'admin',
    admin_user: 'admin',
    apply_import: 'admin',
    create_resource: 'admin',
    end_all_sessions: 'owner',
    export_records: 'admin',
    import_questions: 'admin',
    read_log: 'reviewer',
    resolve_report: 'reviewer',
    retry_ingestion: 'admin',
    review_news: 'reviewer',
    review_paper: 'reviewer',
    review_question_set: 'reviewer',
    review_record: 'admin',
    review_resource: 'admin',
    review_teacher: 'admin',
    start_import: 'admin',
    undo_import: 'admin',
    universities_with_readers: 'admin',
    use_ai_preset: 'owner',
    verify_syllabus: 'admin',
  }
  /** They take no number of a record. What they return about people is only about the caller. */
  const aboutMyself = [
    'academic_coverage()',
    `add_own_subject('Astronomy')`,
    `apply_as_teacher('My college', 'Mathematics')`,
    'count_request()',
    `exam_paper('cse', 2025, 'X')`,
    'my_ai_usage()',
    'my_curriculum()',
    `my_news('mine')`,
    `my_news('saved')`,
    'paper_groups()',
    `search_papers('data structures')`,
    `start_as_teacher('My Name', true, 'My college', 'Mathematics', '')`,
    'student_dashboard()',
  ]
  /** Attempts to reach the records of others: of student 2, student 3 and teacher 2. */
  async function attacks() {
    const find = async (sql: string, ...params: unknown[]) => {
      const [row] = await d.setup<{ id: string }>(sql, params)
      expect(row, sql).toBeDefined()
      return row!.id
    }
    const two = person('student-2')
    const three = person('student-3')
    const university = await find(
      'select university_id as id from student_enrolments where user_id = $1',
      three,
    )
    const paper = await find(
      `select id from past_papers where user_id = $1 and status = 'ready' and sharing = 'private'`,
      three,
    )
    const unread = await find(
      `select id from past_papers where user_id = $1 and status = 'reading'`,
      two,
    )
    const pastQuestion = await find('select id from past_questions where paper_id = $1', paper)
    const key = await find('select subject_key as id from past_papers where id = $1', paper)
    const quiz = await find('select id from quizzes where owner_id = $1', two)
    const attempt = await find(
      'select id from quiz_attempts where user_id = $1 and assignment_id is null',
      two,
    )
    const open = await find(
      `select id from quiz_attempts where user_id = $1 and status = 'in_progress'`,
      three,
    )
    const question = await find('select id from questions where owner_id = $1', two)
    const message = await find('select id from messages where user_id = $1', two)
    const subject = await find('select id from subjects where owner_id = $1', three)
    const hidden = await find(
      `select id from news_items where status = 'collected' and not is_open`,
    )
    const room = await find('select id from classes where teacher_id = $1', person('teacher-2'))
    const test = await find(
      'select id from assignments where class_id = $1 and quiz_id is not null',
      room,
    )
    const essay = await find(
      'select id from assignments where class_id = $1 and quiz_id is null and is_published',
      room,
    )
    const draft = await find(
      `select id from quizzes where owner_id = $1 and kind = 'worksheet'`,
      person('teacher-2'),
    )
    const testQuiz = await find('select quiz_id as id from assignments where id = $1', test)
    const testAttempt = await find('select id from quiz_attempts where assignment_id = $1', test)
    const submission = await find(
      'select id from assignment_submissions where assignment_id = $1',
      essay,
    )
    const rule = await find(`select id from curriculum_transitions where verification = 'imported'`)
    const [bank] = await d.setup<{ id: string; subject: string }>(
      'select id, subject_id as subject from questions where in_bank limit 1',
    )
    const study = {
      university_id: university,
      course: 'B.Tech',
      term: 3,
      subject_name: 'Example',
      exam_year: 2024,
    }
    const mcq = {
      subject_id: bank!.subject,
      kind: 'mcq',
      prompt: 'Changed by someone else',
      options: ['A', 'B'],
      correct_option: 0,
    }
    const calls: [string, unknown[]][] = [
      ['assignment_submissions_list($1)', [test]],
      ['class_report($1)', [room]],
      ['create_paper($1, $2)', [{ ...study, subject_id: subject }, [{ has_picture: true }]]],
      ['create_paper_practice($1, $2)', [[pastQuestion], 'Practice']],
      ['create_practice($1, null, null, 5)', [subject]],
      ['follow_transition($1)', [rule]],
      ['get_attempt($1)', [attempt]],
      ['get_attempt($1)', [testAttempt]],
      ['grade_answer($1, $2, 1, $3)', [attempt, question, 'Text']],
      ['grade_answer($1, $2, 1, $3)', [testAttempt, bank!.id, 'Text']],
      ['join_class($1)', ['ABCDEFGH']],
      ['mark_news($1, true, true)', [hidden]],
      ['paper_group($1, $2)', [university, key]],
      ['read_paper_again($1)', [paper]],
      ['read_paper_again($1, 1)', [unread]],
      ['remove_own_subject($1)', [subject]],
      ['report_content($1, $2)', ['A reason', message]],
      ['report_content($1, null, $2)', ['A reason', question]],
      ['report_person($1, $2)', [room, 'A reason']],
      ['report_person($1, $2, $3)', [room, 'A reason', two]],
      ['review_submission($1, 10, $2)', [submission, 'Text']],
      ['save_page_text($1, 1, $2)', [paper, 'Text']],
      ['save_paper_details($1, $2)', [paper, study]],
      ['save_question($1)', [{ ...mcq, id: question }]],
      ['save_question($1)', [{ ...mcq, id: draft }]],
      ['save_question($1)', [{ ...mcq, subject_id: subject }]],
      ['save_quiz($1, $2, $3, $4, 10, $5)', [quiz, bank!.subject, 'Quiz', 'test', [bank!.id]]],
      ['save_quiz($1, $2, $3, $4, 10, $5)', [testQuiz, bank!.subject, 'Quiz', 'test', [bank!.id]]],
      ['save_quiz($1, $2, $3, $4, 10, $5)', [draft, bank!.subject, 'Quiz', 'test', [bank!.id]]],
      ['save_quiz(null, $1, $2, $3, 10, $4)', [bank!.subject, 'Quiz', 'test', [question]]],
      ['save_quiz(null, $1, $2, $3, 10, $4)', [bank!.subject, 'Quiz', 'test', [draft]]],
      ['save_quiz(null, $1, $2, $3, 10, $4)', [subject, 'Quiz', 'test', [bank!.id]]],
      ['share_paper($1, true)', [paper]],
      ['start_attempt($1)', [quiz]],
      ['start_attempt($1)', [testQuiz]],
      ['start_attempt($1, $2)', [testQuiz, test]],
      ['start_paper($1)', [paper]],
      ['submit_assignment($1, $2)', [essay, 'Text']],
      ['submit_attempt($1, $2)', [open, [{ question_id: question, option: 0 }]]],
      [
        `save_study_profile('Name', $1, null, 'B.Sc.', null, 'College', 2025, false, 3, $2, 'en', 'standard', true, false)`,
        [university, [subject]],
      ],
      [
        `save_academic_profile('Name', (select id from programmes where slug = 'cse-aiml'), 'College', 2025, 3, $1, 'en', 'standard', true, false)`,
        [[subject]],
      ],
    ]
    return { calls, secret: new RegExp(`student[ -][23]\\b|teacher[ -]2|${two}|${three}`, 'i') }
  }
  const nameOf = (call: string) => call.slice(0, call.indexOf('('))

  it('all have a decision', async () => {
    const { calls } = await attacks()
    const known = [
      ...Object.keys(teamOnly),
      ...aboutMyself.map(nameOf),
      ...calls.map((c) => nameOf(c[0])),
    ]
    const functions = await d.setup<{ name: string }>(
      `select proname as name from pg_proc where pronamespace = 'public'::regnamespace
         and has_function_privilege('authenticated', oid, 'execute') order by 1`,
    )
    expect([...new Set(known)].sort()).toEqual(functions.map((f) => f.name))
  })

  it('of the team refuse everyone with less rights', async () => {
    const arguments_ = await d.setup<{ name: string; list: string }>(
      `select proname as name, (select coalesce(string_agg('null::' || format_type(t, null), ', '), '')
         from unnest(proargtypes::oid[]) t) as list from pg_proc
       where pronamespace = 'public'::regnamespace and proname = any ($1)`,
      [Object.keys(teamOnly)],
    )
    for (const viewer of viewers) {
      for (const { name, list } of arguments_) {
        if (viewer.roles.includes(teamOnly[name]!)) continue
        const { code, result } = await attempt(viewer, `select ${name}(${list}) as value`)
        // The log follows the rules of its table, so it is only empty.
        if (name === 'read_log' && !code)
          expect(result!.rows).toEqual([{ value: { rows: [], total: 0 } }])
        else expect(code, `${viewer.name} calls ${name}`).toBe(denied)
      }
    }
  })

  it.each(viewers.filter((v) => v.name !== 'visitor' && !/-2/.test(v.name)))(
    '$name ($roles) reaches no private record of someone else',
    async (viewer) => {
      const { calls, secret } = await attacks()
      for (const call of aboutMyself) {
        const { result } = await attempt(viewer, `select ${call} as value`)
        expect(JSON.stringify(result?.rows ?? []), `${viewer.name}: ${call}`).not.toMatch(secret)
      }
      for (const [call, params] of calls) {
        const { code, changed, result, count } = await attempt(
          viewer,
          `select ${call} as value`,
          params,
          crossed,
        )
        const what = `${viewer.name}: ${call} (${code ?? 'worked'})`
        // Refused, not found, or not possible in this state. Anything else is a mistake in this test.
        if (code) expect([denied, 'P0002', '22023'], what).toContain(code)
        else {
          expect(changed, what).toEqual([])
          expect(count, what).toBe(0)
          expect(JSON.stringify(result!.rows), what).not.toMatch(secret)
        }
      }
    },
  )
})
