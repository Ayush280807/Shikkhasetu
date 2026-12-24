// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase, type Database } from '../support/database'

let d: Database
let asha: string, bimal: string, teacher: string, otherTeacher: string, admin: string
let subjects: Record<string, string>

beforeAll(async () => {
  d = await createDatabase()
  asha = await d.createUser('Asha')
  bimal = await d.createUser('Bimal')
  teacher = await d.createUser('Teacher', ['teacher'])
  otherTeacher = await d.createUser('Other', ['teacher'])
  admin = await d.createUser('Admin', ['admin'])
  subjects = await d.onboard(asha)
  await d.onboard(bimal)
}, 60_000)
afterAll(() => d.close())

const denied = /permission|not allowed|row-level security|cannot|do not|only/i

describe('visitors who are not signed in', () => {
  const open = {
    platform_settings: 'notice',
    universities: 'id, name, short_name',
    programmes: 'id, branch, slug',
    syllabus_versions: 'id, label, source_url, verification',
    subjects: 'id, name, code',
    units: 'id, number, title, hours',
    topics: 'id, name, position',
    question_sets: 'id, title, verification',
    important_questions: 'id, prompt, answer',
    subject_question_sets: 'subject_id, set_id',
    institutions: 'id, name, kind, verification',
    institution_programmes: 'institution_id, programme_id',
    curriculum_transitions: 'id, rule, source_url',
    news_sources: 'id, name, url, checked_at, succeeded_at',
    news_items: 'id, title, url, status',
  }
  const stillEmpty = ['curriculum_transitions', 'news_items']

  it('can read the notice, the papers and the important questions, and nothing else', async () => {
    for (const [table, columns] of Object.entries(open)) {
      const rows = await d.as(null, `select ${columns} from ${table} limit 1`)
      // No official rule for a change of syllabus and no notice has been added yet.
      expect(rows, table).toHaveLength(stillEmpty.includes(table) ? 0 : 1)
    }
    const tables = await d.setup<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public' and tablename <> all ($1)`,
      [Object.keys(open)],
    )
    expect(tables.length).toBeGreaterThan(24)
    for (const { tablename } of tables) {
      await expect(d.as(null, `select 1 from ${tablename}`), tablename).rejects.toThrow(denied)
    }
  })

  it('cannot see who checked something, or change anything they can read', async () => {
    for (const table of [
      'syllabus_versions',
      'question_sets',
      'universities',
      'institutions',
      'programmes',
      'curriculum_transitions',
    ])
      await expect(d.as(null, `select verified_by from ${table}`), table).rejects.toThrow(denied)
    // The text of a unit is only for people who are signed in. Its title and topics are public facts.
    await expect(d.as(null, 'select content from units')).rejects.toThrow(denied)
    for (const column of ['note', 'problem', 'failures', 'robots', 'etag'])
      await expect(d.as(null, `select ${column} from news_sources`), column).rejects.toThrow(denied)
    await expect(d.as(null, 'select reviewed_by from news_items')).rejects.toThrow(denied)
    for (const table of Object.keys(open)) {
      await expect(d.as(null, `delete from ${table}`), table).rejects.toThrow(denied)
      await expect(d.as(null, `insert into ${table} default values`), table).rejects.toThrow(denied)
    }
    await expect(d.as(null, `update important_questions set answer = 'x'`)).rejects.toThrow(denied)
    await expect(d.as(null, `update programmes set branch = 'x'`)).rejects.toThrow(denied)
  })

  it('can call only three functions that read public records, and the check before a request', async () => {
    const functions = await d.setup<{ name: string }>(
      `select p.proname as name from pg_proc p where pronamespace = 'public'::regnamespace
         and has_function_privilege('anon', p.oid, 'execute') order by 1`,
    )
    expect(functions.map((f) => f.name)).toEqual([
      'academic_coverage',
      'count_request',
      'exam_paper',
      'search_papers',
    ])
  })
})

describe('two-step verification', () => {
  it('blocks a stolen password until the code was entered', async () => {
    const person = await d.createUser('Careful')
    await d.onboard(person)
    const names = (level: 'aal1' | 'aal2') =>
      d.as(person, 'select full_name from profiles', [], level)
    expect(await names('aal1')).toHaveLength(1)
    // An unfinished setup must not lock anyone out.
    await d.setup('insert into auth.mfa_factors (user_id) values ($1)', [person])
    expect(await names('aal1')).toHaveLength(1)

    await d.setup(`update auth.mfa_factors set status = 'verified' where user_id = $1`, [person])
    expect(await names('aal1')).toEqual([])
    expect(await names('aal2')).toHaveLength(1)
    for (const table of ['user_roles', 'student_subjects', 'learning_preferences', 'units'])
      expect(await d.as(person, `select 1 from ${table}`, [], 'aal1'), table).toEqual([])
    for (const action of [`join_class('ABCDEFGH')`, `apply_as_teacher('College', 'Maths')`])
      await expect(d.as(person, `select ${action}`, [], 'aal1')).rejects.toThrow(/not active/)
  })

  it('gives administrators no power without it', async () => {
    await expect(d.as(admin, 'select admin_overview()', [], 'aal1')).rejects.toThrow(denied)
    await expect(
      d.as(admin, `select admin_set_role($1, 'admin', true)`, [asha], 'aal1'),
    ).rejects.toThrow(denied)
    expect(await d.as(admin, 'select 1 from ai_models', [], 'aal1')).toEqual([])
    expect(await d.as(admin, 'select 1 from activity_logs', [], 'aal1')).toEqual([])
    expect((await d.as(admin, 'select 1 from ai_models')).length).toBeGreaterThan(0)
  })
})

describe('students', () => {
  it('cannot give themselves a role or change their status', async () => {
    await expect(
      d.as(asha, `insert into user_roles (user_id, role) values ($1, 'admin')`, [asha]),
    ).rejects.toThrow(denied)
    await expect(d.as(asha, `select admin_set_role($1, 'admin', true)`, [asha])).rejects.toThrow(
      denied,
    )
    await expect(d.as(asha, `select review_teacher($1, true)`, [asha])).rejects.toThrow(denied)
    await expect(d.as(asha, `update profiles set status = 'active'`)).rejects.toThrow(denied)
    await expect(d.as(asha, `update profiles set adult_confirmed_at = now()`)).rejects.toThrow(
      denied,
    )
  })

  it('cannot become an admin through sign-up details', async () => {
    const [user] = await d.setup<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data) values ('x@example.test', '{"role":"admin","roles":["admin"]}') returning id`,
    )
    const roles = await d.setup('select role from user_roles where user_id = $1', [user!.id])
    expect(roles).toEqual([{ role: 'student' }])
  })

  it('cannot read, change or delete another student’s records', async () => {
    const [session] = await d.as<{ id: string }>(
      asha,
      `insert into learning_sessions (title) values ('Private') returning id`,
    )
    await d.asService(
      `insert into messages (session_id, user_id, role, content) values ($1, $2, 'user', 'secret')`,
      [session!.id, asha],
    )
    await d.asService(
      `insert into learning_summaries (session_id, user_id, summary) values ($1, $2, 'secret')`,
      [session!.id, asha],
    )
    for (const table of [
      'learning_sessions',
      'messages',
      'learning_summaries',
      'learning_preferences',
      'student_enrolments',
      'student_subjects',
      'profiles',
      'user_roles',
    ]) {
      const column = table === 'profiles' ? 'id' : 'user_id'
      expect(
        await d.as(bimal, `select 1 from ${table} where ${column} = $1`, [asha]),
        table,
      ).toEqual([])
      expect(
        (await d.as(asha, `select 1 from ${table} where ${column} = $1`, [asha])).length,
        table,
      ).toBeGreaterThan(0)
    }
    await d.as(bimal, 'delete from learning_sessions where id = $1', [session!.id])
    await d.as(bimal, `update profiles set full_name = 'Hacked' where id = $1`, [asha])
    expect(await d.as(asha, 'select title from learning_sessions')).toEqual([{ title: 'Private' }])
    expect(await d.as(asha, 'select full_name from profiles')).toEqual([
      { full_name: 'Test Student' },
    ])
  })

  it('cannot forge an AI message or a session for someone else', async () => {
    const [session] = await d.as<{ id: string }>(asha, 'select id from learning_sessions limit 1')
    await expect(
      d.as(
        asha,
        `insert into messages (session_id, user_id, role, content) values ($1, $2, 'assistant', 'fake')`,
        [session!.id, asha],
      ),
    ).rejects.toThrow(denied)
    await expect(
      d.as(asha, `insert into learning_sessions (title, user_id) values ('x', $1)`, [bimal]),
    ).rejects.toThrow(denied)
  })

  it('cannot see quiz answers or the question bank directly', async () => {
    expect(await d.as(asha, 'select * from question_answers')).toEqual([])
    expect(await d.as(asha, 'select * from questions')).toEqual([])
  })

  it('cannot reach AI settings, AI usage, activity logs or unapproved documents', async () => {
    for (const table of [
      'ai_models',
      'ai_limits',
      'ai_requests',
      'activity_logs',
      'academic_resources',
      'document_pages',
      'ingestion_jobs',
    ]) {
      expect(await d.as(asha, `select * from ${table}`), table).toEqual([])
    }
    await d.as(asha, 'update ai_limits set per_day = 5000')
    expect(await d.setup('select per_day from ai_limits')).toEqual([{ per_day: 20 }])
    for (const call of ['admin_overview()', 'admin_ai_report(7)', `admin_list_users('')`]) {
      await expect(d.as(asha, `select * from ${call}`), call).rejects.toThrow(denied)
    }
  })

  it('cannot call functions reserved for the backend', async () => {
    for (const call of [
      `begin_ai_request('${asha}', 'k', 'tutor', 'default', 0)`,
      `finish_ai_request(1, 'ok', null, 0, 0, 0, 0, 0)`,
      `record_ai_grades('${asha}', '[]')`,
      `search_knowledge(null, 'x', null)`,
    ]) {
      await expect(d.as(asha, `select ${call}`), call).rejects.toThrow(denied)
    }
  })

  it('cannot change academic data or verify a syllabus', async () => {
    await expect(
      d.as(asha, `insert into universities (name, short_name) values ('Fake', 'FK')`),
    ).rejects.toThrow(denied)
    await d.as(asha, `update subjects set name = 'Hacked'`)
    expect(await d.setup(`select 1 from subjects where name = 'Hacked'`)).toEqual([])
    await expect(
      d.as(asha, 'select verify_syllabus(id, true) from syllabus_versions'),
    ).rejects.toThrow(denied)
  })
})

describe('private files', () => {
  it('keeps every student inside their own folder', async () => {
    const name = '0b3e2f6a-7c1d-4e5f-8a9b-1c2d3e4f5a6b.png'
    const put = (user: string, folder: string, bucket = 'uploads') =>
      d.as(user, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [
        bucket,
        `${folder}/${name}`,
      ])
    await put(asha, asha)
    await expect(put(bimal, asha)).rejects.toThrow(denied)
    await expect(put(asha, asha, 'documents')).rejects.toThrow(denied)
    expect(await d.as(bimal, 'select * from storage.objects')).toEqual([])
    expect(await d.as(teacher, 'select * from storage.objects')).toEqual([])
    expect(await d.as(asha, 'select name from storage.objects')).toHaveLength(1)
    expect(await d.setup('select 1 from storage.buckets where public')).toEqual([])
    await expect(
      d.as(
        bimal,
        `insert into uploads (storage_path, mime_type, byte_size) values ($1, 'image/png', 10)`,
        [`${asha}/${name}`],
      ),
    ).rejects.toThrow(denied)
  })
})

describe('teachers', () => {
  it('see only their own classes and never private learning history', async () => {
    const [group] = await d.as<{ id: string; join_code: string }>(
      teacher,
      `insert into classes (name, subject_id) values ('CSE A', $1) returning id, join_code`,
      [subjects['PCC-CS301']],
    )
    await d.as(asha, 'select join_class($1)', [group!.join_code])
    expect(await d.as(teacher, 'select student_id from class_members')).toEqual([
      { student_id: asha },
    ])
    expect(await d.as(otherTeacher, 'select * from classes')).toEqual([])
    expect(await d.as(otherTeacher, 'select * from class_members')).toEqual([])
    await expect(d.as(otherTeacher, 'select class_report($1)', [group!.id])).rejects.toThrow(denied)
    await expect(
      d.as(otherTeacher, `insert into assignments (class_id, title) values ($1, 'Intrusion')`, [
        group!.id,
      ]),
    ).rejects.toThrow(denied)
    for (const table of ['learning_sessions', 'messages', 'learning_summaries', 'topic_progress']) {
      expect(await d.as(teacher, `select * from ${table}`), table).toEqual([])
    }
    expect(await d.as(teacher, 'select * from profiles where id = $1', [asha])).toEqual([])
  })

  it('cannot approve themselves as administrators', async () => {
    await expect(
      d.as(teacher, `select admin_set_role($1, 'admin', true)`, [teacher]),
    ).rejects.toThrow(denied)
  })

  it('students cannot create classes', async () => {
    await expect(d.as(bimal, `insert into classes (name) values ('Mine')`)).rejects.toThrow(denied)
  })
})

describe('administrators', () => {
  it('approve teachers, and the action is logged', async () => {
    await d.as(bimal, `select apply_as_teacher('Test College', 'Algorithms')`)
    expect(await d.as(bimal, 'select status from teacher_profiles')).toEqual([
      { status: 'pending' },
    ])
    await d.as(admin, 'select review_teacher($1, true)', [bimal])
    expect(await d.as(bimal, `select 1 from user_roles where role = 'teacher'`)).toHaveLength(1)
    expect(
      await d.as(admin, `select actor_id from activity_logs where action = 'teacher.approve'`),
    ).toEqual([{ actor_id: admin }])
  })

  it('cannot remove their own admin role or suspend themselves', async () => {
    await expect(d.as(admin, `select admin_set_role($1, 'admin', false)`, [admin])).rejects.toThrow(
      denied,
    )
    await expect(d.as(admin, `select admin_set_status($1, 'suspended')`, [admin])).rejects.toThrow(
      denied,
    )
  })

  it('cannot read private conversations', async () => {
    expect(await d.as(admin, 'select * from messages')).toEqual([])
  })
})

it('cuts off a suspended account immediately', async () => {
  const user = await d.createUser('Chitra')
  await d.onboard(user)
  await d.as(user, `insert into learning_sessions (title) values ('Before')`)
  await d.as(admin, `select admin_set_status($1, 'suspended')`, [user])
  expect(await d.as(user, 'select * from learning_sessions')).toEqual([])
  await expect(
    d.as(user, `insert into learning_sessions (title) values ('After')`),
  ).rejects.toThrow(denied)
  const [result] = await d.asService<{ r: { error: string } }>(
    `select begin_ai_request($1, 'k1', 'tutor', 'default', 0) as r`,
    [user],
  )
  expect(result!.r.error).toBe('account')
})

it('checks the caller in every function that runs with extra rights', async () => {
  const unchecked = await d.setup<{ name: string }>(
    `select p.proname as name from pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prosecdef
       and has_function_privilege('authenticated', p.oid, 'execute')
       and (p.prosrc !~ 'private\\.(require_(role|owner|reviewer)|is_active|may_use|has_role|teaches)\\('
         or not coalesce('search_path=""' = any (p.proconfig), false))
     order by 1`,
  )
  expect(unchecked.map((f) => f.name)).toEqual([
    'count_request', // Only counts, for the caller alone.
    'my_ai_usage', // Counts only the caller's own requests.
    'start_as_teacher', // Hands over to apply_as_teacher, which checks.
  ])
})
