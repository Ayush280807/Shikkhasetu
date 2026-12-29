// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let owner: string, admin: string, reviewer: string, teacher: string, asha: string, bimal: string
let subject: string, university: string, classroom: string
let study: { university_id: string; programme_id: string }

const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await d.setup<T>(sql, params))[0]!
/** The first column of the first row, as this person sees it. */
const ask = async (user: string | null, sql: string, params: unknown[] = []) =>
  Object.values((await d.as(user, sql, params))[0] ?? {})[0]
const count = async (user: string | null, table: string) =>
  Number(await ask(user, `select count(*) from ${table}`))
const set = (values: string, who = owner) =>
  d.as(who, `update platform_settings set ${values} returning 1`)

beforeAll(async () => {
  d = await createDatabase()
  owner = await d.createUser('Owner')
  admin = await d.createUser('Admin', ['admin'])
  reviewer = await d.createUser('Reviewer', ['reviewer'])
  teacher = await d.createUser('Teacher', ['teacher'])
  asha = await d.createUser('Asha')
  bimal = await d.createUser('Bimal')
  await d.makeOwner(owner)
  subject = (await d.onboard(asha))['PCC-CS301']!
  await d.onboard(bimal)
  study = await one(
    'select university_id, programme_id from student_enrolments where user_id = $1',
    [asha],
  )
  university = study.university_id
  classroom = (
    await one<{ id: string }>(
      `insert into classes (teacher_id, subject_id, name) values ($1, $2, 'Group A') returning id`,
      [teacher, subject],
    )
  ).id
  await d.setup('insert into class_members (class_id, student_id) values ($1, $2)', [
    classroom,
    asha,
  ])
}, 60_000)
afterEach(() =>
  d.setup(`update platform_settings set maintenance = false, closed = '{}', languages = '{en,bn,hi}',
    notify_about = '{news,papers,syllabus}', news_publishers = 'reviewer', signups_open = true,
    papers_per_day = 12, paper_pages_per_day = 48, papers_kept = 60, pictures_kept = 60`),
)
afterAll(() => d.close())

const denied = /permission|only the owner|row-level security|not active|do not teach/i
const closed = /closed for now/

const addPaper = async (user: string, pages: object[] = [{ content: '1. Define a stack.' }]) =>
  (await ask(user, 'select create_paper($1, $2)', [
    JSON.stringify({ ...study, subject_id: subject, term: 3, exam_year: 2025 }),
    JSON.stringify(pages),
  ])) as string

describe('the settings of the platform', () => {
  it('belong to the owner alone, and every change is written down', async () => {
    for (const who of [admin, reviewer, teacher, asha])
      expect(await set('maintenance = true', who)).toEqual([])
    await expect(d.as(null, 'update platform_settings set maintenance = true')).rejects.toThrow(
      denied,
    )
    await set(`closed = '{news}', papers_per_day = 5`)
    expect(
      await ask(owner, 'select details from activity_logs order by id desc limit 1'),
    ).toMatchObject({ papers_per_day: '12 → 5', closed: expect.stringContaining('news') })
  })

  it('accept only values that make sense', async () => {
    for (const values of [
      `closed = '{login}'`,
      `closed = array[null]`,
      `languages = '{bn}'`,
      `languages = '{en,fr}'`,
      `notify_about = '{adverts}'`,
      `news_publishers = 'student'`,
      'papers_per_day = 0',
      'papers_kept = 100000',
      'pictures_kept = -1',
      `maintenance_note = repeat('x', 301)`,
    ])
      await expect(set(values), values).rejects.toThrow(/violates/)
  })
})

describe('maintenance', () => {
  it('leaves only the team inside, and lets everyone read why', async () => {
    await set(`maintenance = true, maintenance_note = 'Back at 6 pm'`)
    for (const who of [null, asha])
      expect(
        await d.as(who, 'select maintenance, maintenance_note from platform_settings'),
      ).toEqual([{ maintenance: true, maintenance_note: 'Back at 6 pm' }])

    for (const who of [asha, teacher]) {
      // The account itself stays readable, so that the page knows who is there.
      expect(await count(who, 'profiles')).toBe(1)
      for (const table of ['user_roles', 'student_subjects', 'classes', 'learning_preferences'])
        expect(await count(who, table), table).toBe(0)
    }
    await expect(d.as(asha, `select join_class('ABCDEFGH')`)).rejects.toThrow(denied)
    await expect(d.as(teacher, 'select class_report($1)', [classroom])).rejects.toThrow(denied)
    await expect(addPaper(asha)).rejects.toThrow()

    // The team works on. Without the second step of the sign-in nobody belongs to it.
    expect(await count(admin, 'profiles')).toBeGreaterThan(3)
    expect(await count(reviewer, 'content_reports')).toBe(0)
    expect(await ask(admin, 'select admin_overview() is not null')).toBe(true)
    expect(await d.as(admin, 'select role from user_roles', [], 'aal1')).toEqual([])

    await set('maintenance = false')
    expect(await count(asha, 'student_subjects')).toBeGreaterThan(0)
    expect(await count(teacher, 'classes')).toBe(1)
  })

  it('tells the backend who may come in', async () => {
    const state = async (user: string, twoStep: boolean) =>
      Object.values(
        (await d.asService('select caller_state($1, $2)', [user, twoStep]))[0]!,
      )[0] as string
    expect([await state(asha, false), await state(admin, false)]).toEqual(['active', 'active'])
    await set('maintenance = true')
    expect([
      await state(asha, false),
      await state(asha, true),
      await state(teacher, true),
      await state(admin, false),
      await state(admin, true),
      await state(reviewer, true),
      await state('00000000-0000-4000-8000-000000000000', true),
    ]).toEqual([
      'maintenance',
      'maintenance',
      'maintenance',
      'maintenance',
      'active',
      'active',
      null,
    ])
    await d.setup(`update profiles set status = 'suspended' where id = $1`, [bimal])
    expect(await state(bimal, true)).toBe('suspended')
    await d.setup(`update profiles set status = 'active' where id = $1`, [bimal])
    await expect(d.as(asha, 'select caller_state($1, true)', [asha])).rejects.toThrow(denied)
  })

  it('stops new accounts and the work in the background, and loses none of it', async () => {
    await d.setup(`insert into background_jobs (kind, key) values ('clean_up', 'x')`)
    await d.setup(`update private.backend set url = 'https://abcdefghijklmnop.supabase.co'`)
    await set('maintenance = true')
    await expect(d.createUser('Late')).rejects.toThrow(/cannot be created right now/)
    const claim = async () => (await d.asService<{ j: unknown }>('select claim_job() as j'))[0]!.j
    expect(await claim()).toBeNull()
    await set('maintenance = false')
    expect(await claim()).toMatchObject({ kind: 'clean_up' })
    await d.setup('delete from background_jobs')
    await d.setup('update private.backend set url = null')
  })
})

describe('closed parts', () => {
  it('question papers: nobody but the team sees or adds any, and nothing is lost', async () => {
    const paper = await addPaper(asha)
    await d.as(asha, 'select start_paper($1)', [paper])
    await set(`closed = '{papers}'`)
    for (const table of ['past_papers', 'past_paper_pages', 'past_questions'])
      expect(await count(asha, table), table).toBe(0)
    await expect(addPaper(asha)).rejects.toThrow(closed)
    await expect(d.as(asha, `select save_page_text($1, 1, 'Text')`, [paper])).rejects.toThrow(
      /cannot change/,
    )
    expect(await ask(asha, 'select paper_groups()')).toEqual([])
    expect((await d.asService<{ j: unknown }>('select claim_job() as j'))[0]!.j).toBeNull()
    // The rest of the website goes on.
    expect(await count(asha, 'student_subjects')).toBeGreaterThan(0)
    await set(`closed = '{}'`)
    expect(await count(asha, 'past_papers')).toBe(1)
    expect((await d.asService<{ j: unknown }>('select claim_job() as j'))[0]!.j).toMatchObject({
      kind: 'sort_paper',
      key: paper,
    })
    await d.as(asha, 'delete from past_papers where id = $1', [paper])
    await d.setup('delete from background_jobs')
  })

  it('news: visitors and students see none, and no official page is read', async () => {
    const item = (
      await one<{ id: string }>(
        `insert into news_items (university_id, title, url, category, status) values
           ($1, 'Winter examination', 'https://makautwb.ac.in/a.pdf', 'exam_notice', 'verified') returning id`,
        [university],
      )
    ).id
    await d.setup(
      `update news_sources set next_at = now() - interval '1 hour' where university_id = $1`,
      [university],
    )
    for (const who of [null, asha]) expect(await count(who, 'news_items')).toBe(1)
    await set(`closed = '{news}'`)
    for (const who of [null, asha]) expect(await count(who, 'news_items')).toBe(0)
    expect(await count(reviewer, 'news_items')).toBe(1)
    await expect(d.as(asha, 'select mark_news($1, true)', [item])).rejects.toThrow(denied)
    await expect(
      d.as(asha, 'insert into university_follows (university_id) values ($1)', [university]),
    ).rejects.toThrow()
    const planned = async () => {
      await d.setup('select private.plan_checks()')
      return Number((await one('select count(*) as n from background_jobs')).n)
    }
    expect(await planned()).toBe(0)
    await set(`closed = '{}'`)
    expect(await planned()).toBeGreaterThan(0)
    await d.as(asha, 'select mark_news($1, true)', [item])
    await d.setup('delete from news_items')
    await d.setup('delete from background_jobs')
  })

  it('classes: neither students nor teachers get in', async () => {
    expect(await count(asha, 'classes')).toBe(1)
    await set(`closed = '{classes}'`)
    for (const who of [asha, teacher])
      for (const table of ['classes', 'class_members', 'assignments'])
        expect(await count(who, table), table).toBe(0)
    await expect(d.as(teacher, 'select class_report($1)', [classroom])).rejects.toThrow(denied)
    await expect(
      d.as(teacher, `insert into classes (subject_id, name) values ($1, 'New')`, [subject]),
    ).rejects.toThrow(closed)
    const { join_code } = await one<{ join_code: string }>('select join_code from classes')
    await expect(d.as(bimal, 'select join_class($1)', [join_code])).rejects.toThrow(closed)
    await set(`closed = '{}'`)
    expect(await count(teacher, 'classes')).toBe(1)
  })

  it('practice: nothing new begins, but a test that has begun can be finished', async () => {
    const quiz = (
      await one<{ id: string }>(
        `insert into quizzes (owner_id, subject_id, title, kind) values ($1, $2, 'Stacks', 'practice') returning id`,
        [asha, subject],
      )
    ).id
    const attempt = await ask(asha, 'select start_attempt($1)', [quiz])
    await set(`closed = '{practice}'`)
    expect(await ask(asha, 'select start_attempt($1)', [quiz])).toBe(attempt)
    expect(await ask(asha, 'select get_attempt($1)', [attempt])).toMatchObject({ id: attempt })
    await d.as(asha, `select submit_attempt($1, '[]')`, [attempt])
    await expect(d.as(asha, 'select start_attempt($1)', [quiz])).rejects.toThrow(closed)
    await set(`closed = '{}'`)
    expect(await ask(asha, 'select start_attempt($1)', [quiz])).not.toBe(attempt)
  })
})

describe('limits, languages and notifications', () => {
  it('follow the settings of the owner', async () => {
    await d.setup('delete from private.action_counts')
    await set('papers_per_day = 1, papers_kept = 1')
    const paper = await addPaper(bimal)
    await expect(addPaper(bimal)).rejects.toThrow(/number of papers that you can keep/)
    await set('papers_kept = 5')
    await expect(addPaper(bimal)).rejects.toThrow(/many times/)
    await set('papers_per_day = 12, paper_pages_per_day = 1')
    await expect(addPaper(bimal, [{ has_picture: true }, { has_picture: true }])).rejects.toThrow(
      /many times/,
    )
    await d.as(bimal, 'delete from past_papers where id = $1', [paper])

    const picture = (n: number) =>
      d.as(bimal, `insert into storage.objects (bucket_id, name) values ('uploads', $1)`, [
        `${bimal}/0b3e2f6a-7c1d-4e5f-8a9b-1c2d3e4f5a6${n}.png`,
      ])
    await set('pictures_kept = 1')
    await picture(1)
    await expect(picture(2)).rejects.toThrow(/row-level security/)
    await set('pictures_kept = 2')
    await picture(2)
  })

  it('give the tutor the languages that are offered', async () => {
    await set(`languages = '{en,hi}'`)
    const session = await ask(
      asha,
      `insert into learning_sessions (title) values ('x') returning id`,
    )
    const [row] = await d.asService<{ c: { languages: string[] } }>(
      'select tutor_context($1, $2) as c',
      [asha, session],
    )
    expect(row!.c.languages).toEqual(['en', 'hi'])
  })

  it('tell nobody about what the owner has switched off', async () => {
    const tell = (user: string) =>
      d.setup(
        `select private.notify($1, 'paper', gen_random_uuid()::text, 'Ready', '', '/app/papers')`,
        [user],
      )
    await d.setup('delete from notifications')
    await set(`notify_about = '{news}'`)
    await tell(asha)
    expect(await count(asha, 'notifications')).toBe(0)
    await set(`notify_about = '{news,papers}'`)
    await tell(asha)
    expect(await count(asha, 'notifications')).toBe(1)
  })
})

describe('publishing news', () => {
  const add = async () =>
    (
      await one<{ id: string }>(
        `insert into news_items (university_id, title, url, category) values
           ($1, 'Result', 'https://makautwb.ac.in/' || gen_random_uuid(), 'result') returning id`,
        [university],
      )
    ).id
  const decide = async (who: string, status: string) => {
    const id = await add()
    const { url } = await one('select url from news_items where id = $1', [id])
    return d.as(who, 'select review_news($1, $2, $3)', [
      id,
      JSON.stringify({ title: 'Result', url, category: 'result' }),
      status,
    ])
  }
  const edit = (who: string) =>
    d.as(
      who,
      `update news_sources set every_hours = every_hours where university_id = $1 returning 1`,
      [university],
    )

  it('is limited to the people whom the owner chooses', async () => {
    await decide(reviewer, 'verified')
    expect((await edit(admin)).length).toBeGreaterThan(0)

    await set(`news_publishers = 'admin'`)
    await expect(decide(reviewer, 'verified')).rejects.toThrow(/cannot publish/)
    await decide(reviewer, 'rejected')
    await decide(admin, 'verified')

    await set(`news_publishers = 'owner'`)
    await expect(decide(admin, 'approved')).rejects.toThrow(/cannot publish/)
    expect(await edit(admin)).toEqual([])
    await expect(
      d.as(
        admin,
        `insert into news_sources (university_id, name, url, category) values ($1, 'x', 'https://makautwb.ac.in/x', '')`,
        [university],
      ),
    ).rejects.toThrow(denied)
    await decide(owner, 'approved')
    expect((await edit(owner)).length).toBeGreaterThan(0)
  })
})

describe('the emergency log-out', () => {
  it('ends every session except those of the owner', async () => {
    for (const user of [owner, asha, asha, admin])
      await d.setup('insert into auth.sessions (user_id) values ($1)', [user])
    for (const who of [admin, asha])
      await expect(d.as(who, 'select end_all_sessions()')).rejects.toThrow(denied)
    expect(await ask(owner, 'select end_all_sessions()')).toBe(3)
    expect(await d.setup('select user_id from auth.sessions')).toEqual([{ user_id: owner }])
    expect(await ask(owner, 'select action from activity_logs order by id desc limit 1')).toBe(
      'platform_settings.sign_out_all',
    )
  })
})

describe('figures', () => {
  type Use = Record<
    'days' | 'joined' | 'active' | 'answers' | 'failures' | 'tests' | 'papers',
    number
  >
  const figures = () =>
    ask(admin, 'select admin_figures()') as Promise<Record<string, number> & { use: Use[] }>

  it('are counted from the records', async () => {
    const before = await figures()
    expect(before).toMatchObject({
      students: 2,
      study_profiles: 2,
      teachers: 1,
      reviewers: 1,
      administrators: 2,
      universities: 62,
    })
    expect(before.courses_with_syllabus).toBeLessThan(before.courses!)
    expect(before.use.map((row) => row.days)).toEqual([1, 7, 30])

    await addPaper(asha)
    const user = await d.createUser('Old')
    await d.setup(`update profiles set created_at = now() - interval '10 days' where id = $1`, [
      user,
    ])
    const after = await figures()
    expect(after.students).toBe(3)
    // A paper that is still being uploaded does not count as a paper yet.
    expect(after.papers).toBe(before.papers)
    expect(after.use[0]!.papers).toBe(before.use[0]!.papers + 1)
    expect(after.use[1]!.joined).toBe(before.use[1]!.joined)
    expect(after.use[2]!.joined).toBe(before.use[2]!.joined + 1)
  })
})

describe('work in the background', () => {
  type Jobs = {
    has_timer: boolean
    kinds: { kind: string; waiting: number; failed: number }[]
    problems: { kind: string; code: string; jobs: number; is_waiting: boolean }[]
  }
  const jobs = () => ask(admin, 'select admin_jobs()') as Promise<Jobs>

  it('is shown as numbers and codes, without names or files', async () => {
    const paper = await addPaper(bimal)
    await d.as(bimal, 'select start_paper($1)', [paper])
    const { claim } = (
      await d.asService<{ j: { claim: string } }>('select claim_job($1) as j', [bimal])
    )[0]!.j
    await d.asService(`select finish_job($1, 'ai_failed')`, [claim])
    const state = await jobs()
    expect(state.has_timer).toBe(false)
    expect(state.kinds).toEqual([expect.objectContaining({ kind: 'sort_paper', failed: 1 })])
    expect(state.problems).toEqual([
      expect.objectContaining({
        kind: 'sort_paper',
        code: 'ai_failed',
        jobs: 1,
        is_waiting: false,
      }),
    ])
    expect(JSON.stringify(state)).not.toContain(paper)
    for (const who of [reviewer, bimal])
      await expect(d.as(who, 'select admin_jobs()')).rejects.toThrow(denied)

    // The administrator starts it again without seeing the paper.
    expect(await d.as(admin, 'select 1 from past_papers where id = $1', [paper])).toEqual([])
    expect(await ask(admin, `select admin_retry_jobs('sort_paper')`)).toBe(1)
    expect(await one('select status, problem from past_papers where id = $1', [paper])).toEqual({
      status: 'sorting',
      problem: null,
    })
    expect((await jobs()).kinds).toEqual([
      expect.objectContaining({ kind: 'sort_paper', failed: 0, waiting: 1 }),
    ])
    expect(await ask(admin, `select admin_retry_jobs('sort_paper')`)).toBe(0)
  })

  it('reads a page again, and leaves alone what was solved by hand', async () => {
    await d.setup('delete from background_jobs')
    const paper = await addPaper(bimal, [{ has_picture: true }, { has_picture: true }])
    await d.setup(
      `insert into storage.objects (bucket_id, name) select 'papers', $1 || '/' || n || '.jpg' from generate_series(1, 2) n`,
      [paper],
    )
    await d.as(bimal, 'select start_paper($1)', [paper])
    for (let i = 0; i < 2; i++) {
      const { claim } = (
        await d.asService<{ j: { claim: string } }>('select claim_job($1) as j', [bimal])
      )[0]!.j
      await d.asService(`select finish_job($1, 'ai_failed')`, [claim])
    }
    expect((await one('select status from past_papers where id = $1', [paper])).status).toBe(
      'failed',
    )
    await d.as(bimal, `select save_page_text($1, 1, 'Typed by hand')`, [paper])
    expect(await ask(admin, `select admin_retry_jobs('read_page')`)).toBe(1)
    expect(
      await d.setup(
        'select page, status, content from past_paper_pages where paper_id = $1 order by page',
        [paper],
      ),
    ).toEqual([
      { page: 1, status: 'read', content: 'Typed by hand' },
      { page: 2, status: 'waiting', content: '' },
    ])
  })
})

describe('the security check', () => {
  type Check = {
    tables: number
    tables_without_rules: string[]
    public_buckets: string[]
    visitor_functions: string[]
    log_is_locked: boolean
    requests_are_counted: boolean
    passwords: number
    passwords_unsafe: number
    team: { name: string; roles: string[]; has_two_step: boolean }[]
    refused: { action: string; times: number }[]
  }
  const check = () => ask(owner, 'select admin_security()') as Promise<Check>

  it('is for the owner, and finds nothing wrong', async () => {
    for (const who of [admin, reviewer, asha])
      await expect(d.as(who, 'select admin_security()')).rejects.toThrow(denied)
    await d.setup(
      `update auth.users set encrypted_password = extensions.crypt('Six666', extensions.gen_salt('bf', 4)) where id = $1`,
      [asha],
    )
    const state = await check()
    expect(state).toMatchObject({
      tables_without_rules: [],
      public_buckets: [],
      visitor_functions: ['academic_coverage', 'count_request', 'exam_paper', 'search_papers'],
      log_is_locked: true,
      requests_are_counted: true,
      passwords: 1,
      passwords_unsafe: 0,
    })
    expect(state.tables).toBeGreaterThan(50)
    expect(state.team.map((person) => person.name)).toEqual(['Admin', 'Owner', 'Reviewer'])
    // Neither passwords nor addresses of students leave the database.
    expect(JSON.stringify(state)).not.toMatch(/\$2a|asha@/)
  })

  it('notices mistakes', async () => {
    await d.setup('create table public.forgotten (id int)')
    await d.setup(`insert into storage.buckets (id, name, public) values ('open', 'open', true)`)
    await d.setup(`update auth.users set encrypted_password = 'plain' where id = $1`, [bimal])
    await d.setup('alter table activity_logs disable trigger keep')
    await d.setup('alter role authenticator reset pgrst.db_pre_request')
    await d.asService(`select log_refused($1, 'needs.admin')`, [asha])
    expect(await check()).toMatchObject({
      tables_without_rules: ['forgotten'],
      public_buckets: ['open'],
      log_is_locked: false,
      requests_are_counted: false,
      passwords_unsafe: 1,
      refused: expect.arrayContaining([
        expect.objectContaining({ action: 'needs.admin', times: 1 }),
      ]),
    })
    await d.setup('drop table public.forgotten')
    await d.setup(`delete from storage.buckets where id = 'open'`)
    await d.setup('alter table activity_logs enable trigger keep')
  })
})

describe('the activity log', () => {
  type Log = {
    total: number
    rows: { action: string; actor: string | null; person: string | null }[]
  }
  const read = (who: string, filters: Record<string, unknown> = {}) => {
    const names = Object.keys(filters)
    const list = names.map((name, i) => `${name} => $${i + 1}`).join(', ')
    return ask(who, `select read_log(${list})`, Object.values(filters)) as Promise<Log>
  }

  it('is found by words, by people and by time', async () => {
    await d.setup(`update profiles set full_name = 'Bimal' where id = $1`, [bimal])
    await d.as(owner, `select admin_set_role($1, 'reviewer', true)`, [bimal])
    await d.as(owner, `select admin_set_role($1, 'reviewer', false)`, [bimal])
    const grants = await read(owner, { p_text: 'BIM', p_entities: ['user'] })
    expect(grants.rows.slice(0, 2)).toMatchObject([
      { action: 'role.revoke', actor: 'Owner', person: 'Bimal' },
      { action: 'role.grant', actor: 'Owner', person: 'Bimal' },
    ])
    // The page knows what each code means, so it can find entries by those words as well.
    const words = await read(owner, { p_text: 'Gave a role', p_actions: ['role.grant'] })
    expect(new Set(words.rows.map((row) => row.action))).toEqual(new Set(['role.grant']))
    expect((await read(owner, { p_text: 'no such words' })).total).toBe(0)
    // Signs with a meaning in a search are ordinary letters here.
    expect((await read(owner, { p_text: '%' })).total).toBe(0)
    expect((await read(owner, { p_from: '2999-01-01' })).total).toBe(0)

    const all = await read(owner)
    const page = await read(owner, { p_first: 1, p_rows: 2 })
    expect(page.total).toBe(all.total)
    expect(page.rows).toEqual(all.rows.slice(1, 3))
  })

  it('shows everybody but the owner only their own entries', async () => {
    const mine = await read(admin)
    expect(mine.total).toBeGreaterThan(0)
    expect(new Set(mine.rows.map((row) => row.actor))).toEqual(new Set(['Admin']))
    expect((await read(asha)).total).toBe(0)
    await expect(d.as(null, 'select read_log()')).rejects.toThrow(denied)
  })
})

describe('exports', () => {
  it('can be brought in again without a change', async () => {
    for (const kind of [
      'universities',
      'colleges',
      'courses',
      'college_courses',
      'syllabi',
      'papers',
      'units',
      'topics',
    ]) {
      const rows = (await ask(admin, 'select export_records($1)', [kind])) as object[]
      expect(rows.length, kind).toBeGreaterThan(10)
      const id = await ask(
        admin,
        `select start_import($1, $2, 'export.csv', 'The export itself', 'https://example.org')`,
        [kind, JSON.stringify(rows.slice(0, 60))],
      )
      const { counts } = await one<{ counts: object }>('select counts from imports where id = $1', [
        id,
      ])
      expect(counts, kind).toEqual({ same: Math.min(rows.length, 60) })
    }
    expect(await ask(admin, 'select action from activity_logs order by id desc limit 1')).toBe(
      'records.export',
    )
  })

  it('come in parts, and are for administrators only', async () => {
    const first = (await ask(admin, `select export_records('college_courses')`)) as object[]
    const second = (await ask(admin, `select export_records('college_courses', 2000)`)) as object[]
    expect(first).toHaveLength(2000)
    expect(second[0]).not.toEqual(first[0])
    await expect(d.as(admin, `select export_records('profiles')`)).rejects.toThrow(
      /cannot be exported/,
    )
    for (const who of [reviewer, teacher, asha])
      await expect(d.as(who, `select export_records('courses')`)).rejects.toThrow(denied)
  })

  it('leave out what students added for themselves', async () => {
    await d.setup(
      `insert into subjects (owner_id, name, code, semester) values ($1, 'My own', 'OWN1', 3)`,
      [asha],
    )
    const rows = await ask(admin, `select export_records('papers', 2000)`)
    expect(JSON.stringify(rows)).not.toContain('OWN1')
  })
})

describe('reports about people', () => {
  const report = (who: string, student: string | null, reason = 'Writes insults') =>
    d.as(who, 'select report_person($1, $2, $3)', [classroom, reason, student])

  it('come from people of the same class', async () => {
    await report(asha, null, 'Asks for my phone number')
    await report(teacher, asha)
    await expect(report(bimal, null)).rejects.toThrow(/cannot report/)
    await expect(report(teacher, bimal)).rejects.toThrow(/cannot report/)
    await expect(report(asha, asha)).rejects.toThrow(/cannot report/)
    await expect(report(asha, null, 'x')).rejects.toThrow()
  })

  it('are seen and answered by administrators only', async () => {
    const rows = await d.as<{ id: string; person_id: string }>(
      admin,
      'select id, person_id, excerpt from content_reports where person_id is not null order by created_at',
    )
    expect(rows.map((row) => row.person_id)).toEqual([teacher, asha])
    // Asha sees her own report, and never the one about her.
    expect(await d.as(asha, 'select person_id from content_reports')).toEqual([
      { person_id: teacher },
    ])
    expect(await count(reviewer, 'content_reports')).toBe(0)
    await expect(
      d.as(reviewer, `select resolve_report($1, 'Done')`, [rows[0]!.id]),
    ).rejects.toThrow(denied)
    expect(await ask(admin, 'select admin_user($1)', [teacher])).toMatchObject({ reports: 1 })
    await d.as(admin, `select resolve_report($1, 'Talked to the teacher')`, [rows[0]!.id])
  })
})

describe('the examination pattern', () => {
  const good = {
    marks: 70,
    minutes: 180,
    groups: [
      { name: 'A', marks: 1, ask: 10, answer: 10 },
      { name: 'B', marks: 5, ask: 5, answer: 3 },
    ],
    source_url: 'https://example.org/regulation.pdf',
  }
  const save = (pattern: unknown) =>
    d.as(
      admin,
      'update syllabus_versions set exam_pattern = $1 where id = $2 returning verification',
      [pattern === null ? null : JSON.stringify(pattern), version],
    )

  let version: string
  beforeAll(async () => {
    const row = await one<{ id: string }>(
      'select syllabus_version_id as id from student_enrolments where user_id = $1',
      [asha],
    )
    version = row.id
  })

  it('is kept only when it is complete and has an official source', async () => {
    const group = good.groups[0]!
    for (const wrong of [
      {},
      [],
      { ...good, marks: '70' },
      { ...good, minutes: 5 },
      { ...good, groups: [] },
      { ...good, groups: 'A' },
      { ...good, groups: [{ ...group, answer: 11 }] },
      { ...good, groups: [{ name: 'A' }] },
      { ...good, groups: [{ ...group, name: '<b>' }] },
      { ...good, source_url: 'javascript:alert(1)' },
      { ...good, note: 'more' },
    ])
      await expect(save(wrong), JSON.stringify(wrong)).rejects.toThrow(/violates/)
    expect(await save(good)).toHaveLength(1)
    await save(null)
  })

  it('has to be checked again after a change', async () => {
    await d.setup(`update syllabus_versions set verification = 'verified' where id = $1`, [version])
    expect(await save(good)).toEqual([{ verification: 'unverified' }])
  })
})
