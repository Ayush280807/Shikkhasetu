/**
 * Lets many invented students use a STAGING project at the same time and reports how fast it
 * answers. Each has an account of their own, logs in, opens one part of the website after the
 * other, and pauses in between as a person does.
 *
 * Without settings it runs a short try against the stand-in of the tests on this computer. That
 * proves that every request works. Its times say nothing about Supabase. The plan "local" does the
 * same with whole classes that read as slowly as people do.
 *
 * Usage: npm run test:load [-- try|local|normal|high|stress|burst|endurance]
 * For a staging project set LOAD_URL, LOAD_KEY and LOAD_CONFIRM: see docs/LOAD_TESTING.md.
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHistogram, monitorEventLoopDelay, type RecordableHistogram } from 'node:perf_hooks'

/** What a phase is called, how many students are active in it, and for how many seconds. */
type Phase = [name: string, students: number, seconds: number]
const plans: Record<string, Phase[]> = {
  try: [
    ['3 students', 3, 8],
    ['12 students', 12, 20],
  ],
  local: [
    ['50 students', 50, 40],
    ['100 students', 100, 40],
    ['200 students', 200, 60],
    ['50 students again', 50, 30],
  ],
  normal: [
    ['warming up', 100, 60],
    ['500 students', 500, 600],
  ],
  high: [
    ['warming up', 250, 120],
    ['1,000 students', 1000, 600],
  ],
  stress: [
    ['500 students', 500, 180],
    ['1,000 students', 1000, 300],
    ['2,000 students', 2000, 300],
  ],
  burst: [
    ['100 students before', 100, 120],
    ['1,000 at once', 1000, 120],
    ['100 students after', 100, 240],
  ],
  endurance: [
    ['warming up', 100, 60],
    ['500 students for an hour', 500, 3600],
  ],
}
const stop = (reason: string): never => {
  console.error(reason)
  process.exit(1)
}
const name = process.argv[2] ?? 'try'
const plan = plans[name] ?? stop(`Choose one of these plans: ${Object.keys(plans).join(', ')}.`)
let url = process.env.LOAD_URL?.replace(/\/$/, '') ?? ''
const key = process.env.LOAD_KEY ?? 'test-public-key'
const isLocal = !url
if (isLocal && !['try', 'local'].includes(name))
  stop('Set LOAD_URL and LOAD_KEY to a staging project first.')
if (!isLocal) {
  if (process.env.LOAD_CONFIRM !== 'this is staging') stop('Set LOAD_CONFIRM to "this is staging".')
  const own = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
  if (own.includes(new URL(url).host) || url.includes('shikkhasetu-learn'))
    stop('This looks like the real project. Load tests are only for a staging project.')
}
/** People read for some seconds before they open the next page. The short try does not wait. */
const isHasty = isLocal && name === 'try'
const thinking = isHasty ? [0.1, 0.4] : [3, 12]

let close = async () => {}
if (isLocal) {
  const { createApi } = await import('../support/api.ts')
  const { createDatabase } = await import('../support/database.ts')
  const { populate } = await import('../support/population.ts')
  const { startServer } = await import('../support/server.ts')
  const { compatible } = await import('../../supabase/functions/_shared/provider.ts')
  const { fakeAi } = await import('./fakeAi.ts')
  const d = await createDatabase()
  await populate(d)
  // As in the staging project: these students ask much faster than a person could.
  await d.setup('update ai_limits set per_minute = 100, per_day = 1000, per_month = 9000')
  // The pretend AI speaks over the same format as the real one.
  const provider = compatible({
    baseUrl: 'https://fake-ai.test',
    apiKey: 'none',
    fetch: (address, init) => fakeAi(new Request(address as string, init), { wait: 50, each: 1 }),
  })
  const port = 4597
  const base = `http://127.0.0.1:${port}`
  const server = await startServer({
    api: createApi(d, provider, base),
    port,
    onProblem: (problem) => console.error(problem),
  })
  url = base
  close = async () => {
    server.close()
    await d.close()
  }
}

// Measuring ------------------------------------------------------------------------------------

const outcomes = ['ok', 'refused by a limit', 'error', 'too slow'] as const
type Outcome = (typeof outcomes)[number]
type Line = { times: RecordableHistogram } & Record<Outcome, number>
/** By phase, then by the kind of request. Histograms need little memory, even after an hour. */
const results = plan.map(() => new Map<string, Line>())
const problems = new Map<string, number>()
let phase = -1

function note(what: string, ms: number, outcome: Outcome, problem = '') {
  if (problem) problems.set(problem, (problems.get(problem) ?? 0) + 1)
  const lines = results[phase]
  if (!lines) return // Before the test and after it.
  if (!lines.has(what))
    lines.set(what, {
      times: createHistogram({ figures: 3 }),
      ok: 0,
      'refused by a limit': 0,
      error: 0,
      'too slow': 0,
    })
  const line = lines.get(what)!
  line[outcome]++
  if (outcome === 'ok') line.times.record(Math.max(1, Math.round(ms)))
}

/** Ends what a student is doing. The reason has been noted already. */
class Interrupted extends Error {}

interface Student {
  email: string
  id: string
  access: string
  refresh: string
  /** When the access runs out. */
  until: number
  subjects: string[]
  session: string
  paper: string
}
interface Ask {
  method?: string
  body?: unknown
  headers?: Record<string, string>
  /** Seconds until the student would give up. */
  patience?: number
}
/** What the server says about a problem, without the numbers that differ each time. */
function reasonOf(text: string) {
  try {
    text = (JSON.parse(text) as { message?: string }).message ?? text
  } catch {
    // An answer from in front of the server, such as a page of the network.
  }
  return text.slice(0, 160)
}

async function send<T>(student: Student | null, what: string, path: string, ask: Ask = {}) {
  const { method = ask.body === undefined ? 'GET' : 'POST', patience = 15, body } = ask
  const isForm = body instanceof FormData
  const start = performance.now()
  const failed = (outcome: Outcome, reason: string) => {
    note(what, performance.now() - start, outcome, outcome === 'ok' ? '' : `${what}: ${reason}`)
    return new Interrupted(reason)
  }
  let response: Response
  let text: string
  let first: number
  try {
    response = await fetch(url + path, {
      method,
      headers: {
        apikey: key,
        Authorization: `Bearer ${student?.access || key}`,
        ...(body !== undefined && !isForm && { 'Content-Type': 'application/json' }),
        ...ask.headers,
      },
      body: body === undefined || isForm ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(patience * 1000),
    })
    first = performance.now() - start
    text = await response.text()
  } catch (error) {
    throw (error as Error).name === 'TimeoutError'
      ? failed('too slow', `no answer in ${patience} s`)
      : failed('error', 'no connection')
  }
  if (response.status === 429) throw failed('refused by a limit', reasonOf(text))
  if (!response.ok) throw failed('error', `${response.status} ${reasonOf(text)}`)
  note(what, performance.now() - start, 'ok')
  const isJson = response.headers.get('content-type')?.includes('json')
  return { data: (isJson && text ? JSON.parse(text) : text) as T, first }
}

/** Reads and writes tables and calls functions of the database, as the website does. */
const table = async <T>(student: Student, what: string, path: string, ask?: Ask) => {
  await stayLoggedIn(student)
  return (await send<T>(student, what, `/rest/v1/${path}`, ask)).data
}
const call = <T>(student: Student, what: string, name: string, body: object = {}) =>
  table<T>(student, what, `rpc/${name}`, { body })
const service = async <T>(student: Student, what: string, name: string, body: object) => {
  await stayLoggedIn(student)
  return send<T>(student, what, `/functions/v1/${name}`, { body, patience: 60 })
}

// The students ---------------------------------------------------------------------------------

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!
const pause = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000))
const think = () => pause(thinking[0]! + Math.random() * (thinking[1]! - thinking[0]!))
const together = (requests: Promise<unknown>[]) => Promise.all(requests)
// Capital and small letters and digits, as the log-in settings ask for.
const password = `Aa1-${randomUUID()}`
// The first bytes of a JPEG picture. The rest is noise, which no server can make smaller.
const picture = new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(250_000)], {
  type: 'image/jpeg',
})

type Session = {
  access_token: string
  refresh_token: string
  expires_in: number
  user: { id: string }
}
function keep(student: Student, session: Session) {
  student.id = session.user.id
  student.access = session.access_token
  student.refresh = session.refresh_token
  student.until = Date.now() + session.expires_in * 1000
}
async function stayLoggedIn(student: Student) {
  if (student.until - Date.now() > 60_000) return
  const body = { refresh_token: student.refresh }
  const path = '/auth/v1/token?grant_type=refresh_token'
  keep(student, (await send<Session>(null, 'staying logged in', path, { body })).data)
}
async function logIn(student: Student) {
  const body = { email: student.email, password }
  const path = '/auth/v1/token?grant_type=password'
  keep(student, (await send<Session>(null, '1 log-in', path, { body, patience: 30 })).data)
}
/** The university, course and batch that every invented student has. */
type Course = { university: string; programme: string; subjects: string[] }
async function signUp(number: number, course: Course) {
  const email = `load-${Date.now()}-${number}@example.test`
  const student: Student = {
    email,
    id: '',
    access: '',
    refresh: '',
    until: 0,
    subjects: [],
    session: '',
    paper: '',
  }
  const session = (
    await send<Session>(null, 'sign-up', '/auth/v1/signup', {
      body: { email, password },
      patience: 30,
    })
  ).data
  if (!session.access_token) stop('Turn off email confirmation in the staging project.')
  keep(student, session)
  await call(student, 'profile', 'save_study_profile', {
    p_full_name: `Load ${number}`,
    p_university: course.university,
    p_programme: course.programme,
    p_programme_name: '',
    p_institution: null,
    p_institution_name: 'Example College',
    p_admission_year: 2025,
    p_lateral: false,
    p_semester: 3,
    p_subjects: course.subjects,
    p_language: 'en',
    p_level: 'simple',
    p_confirmed: true,
    p_memory: true,
  })
  return student
}

/** What the website asks for on every page, once after it has been opened. */
const open = (s: Student, what: string) =>
  together([
    table(s, what, `profiles?select=full_name,status,onboarded_at&id=eq.${s.id}`),
    table(s, what, `user_roles?select=role&user_id=eq.${s.id}`),
    table(
      s,
      what,
      `learning_preferences?select=language,level,memory_consented_at,voice_consented_at&user_id=eq.${s.id}`,
    ),
    table(s, what, 'platform_settings?select=notice,signups_open,maintenance,closed,languages'),
    table(s, what, 'notifications?select=id&is_read=eq.false&limit=100'),
  ])
const count = { headers: { Prefer: 'count=exact' } }
const news = (s: Student, what: string, p_size: number, p_query = '') =>
  call<{ rows: { id: string }[] }>(s, what, 'my_news', {
    p_view: 'mine',
    p_category: '',
    p_query,
    p_from: 0,
    p_size,
  })
const words = ['data', 'network', 'design', 'mathematics', 'machine', 'physics', 'signal', 'power']

/** A part of the website, how often it is chosen, and whether it asks the AI. */
type Scenario = { share: number; needsAi?: boolean; visit: (s: Student) => Promise<unknown> }
const scenarios: Scenario[] = [
  {
    share: 22,
    async visit(s) {
      const what = '2 dashboard'
      await open(s, what)
      await together([
        call(s, what, 'student_dashboard'),
        news(s, what, 3),
        call(s, what, 'my_ai_usage'),
      ])
    },
  },
  {
    share: 10,
    async visit(s) {
      const what = '3 search'
      const word = pick(words)
      const columns = 'id,title,mode,updated_at'
      await call(s, what, 'search_papers', { p_query: word })
      await news(s, what, 20, word)
      await table(
        s,
        what,
        `learning_sessions?select=${columns}&user_id=eq.${s.id}&title=ilike.*${word}*&order=updated_at.desc&offset=0&limit=20`,
        count,
      )
    },
  },
  {
    share: 10,
    async visit(s) {
      const what = '4 syllabus'
      await call(s, what, 'my_curriculum')
      const mine = await table<{ subject_id: string }[]>(
        s,
        what,
        `student_subjects?select=subject_id&user_id=eq.${s.id}`,
      )
      s.subjects = mine.map((row) => row.subject_id)
      if (!s.subjects.length) return
      const columns = 'id,name,code,semester,elective_group,syllabus_version_id'
      await table(s, what, `subjects?select=${columns}&id=in.(${s.subjects})&order=semester,code`)
      const units = await table<{ id: string }[]>(
        s,
        what,
        `units?select=id,number,title,content,hours&subject_id=eq.${pick(s.subjects)}&order=number`,
      )
      if (units.length)
        await table(
          s,
          what,
          `topics?select=id,name,unit_id&unit_id=in.(${units.map((unit) => unit.id)})&order=position`,
        )
    },
  },
  {
    share: 12,
    async visit(s) {
      const what = '5 question papers'
      const columns =
        'id,subject_name,subject_code,exam_year,exam_session,status,is_sorted,problem,sharing'
      const [groups] = await Promise.all([
        call<{ university_id: string; key: string }[]>(s, what, 'paper_groups'),
        table(
          s,
          what,
          `past_papers?select=${columns}&user_id=eq.${s.id}&order=created_at.desc,id&offset=0&limit=20`,
          count,
        ),
      ])
      if (!groups.length) return
      const { university_id, key: p_key } = pick(groups)
      const found = await call<{ papers: { id: string }[] } | null>(s, what, 'paper_group', {
        p_university: university_id,
        p_key,
      })
      if (!found?.papers.length) return
      const papers = found.papers.map((paper) => paper.id)
      const parts =
        'id,paper_id,position,page,section,number,choice,context,prompt,marks,kind,topic'
      await together([
        table(
          s,
          what,
          `past_questions?select=${parts}&paper_id=in.(${papers})&order=paper_id,position&offset=0&limit=1000`,
        ),
        table(
          s,
          what,
          'question_marks?select=question_id,is_saved,is_done&order=question_id&limit=1000',
        ),
      ])
    },
  },
  {
    share: 2,
    needsAi: true,
    async visit(s) {
      if (!s.paper) await addPaper(s)
      await readPaper(s)
    },
  },
  {
    share: 10,
    needsAi: true,
    async visit(s) {
      if (!s.subjects.length) return
      const { data } = await service<{ quiz_id: string }>(s, '9 new mock test (AI)', 'assist', {
        action: 'generate_questions',
        request_id: randomUUID(),
        subject_id: pick(s.subjects),
        count: 5,
        difficulty: 2,
        kinds: ['mcq'],
        language: 'en',
        make_quiz: true,
      })
      const attempt = await call<string>(s, '9 mock test', 'start_attempt', {
        p_quiz: data.quiz_id,
        p_assignment: null,
      })
      const p_attempt = attempt
      const { questions } = await call<{ questions: { id: string }[] }>(
        s,
        '9 mock test',
        'get_attempt',
        { p_attempt },
      )
      await think()
      await call(s, '10 handing in', 'submit_attempt', {
        p_attempt,
        p_answers: questions.map((question) => ({ question_id: question.id, option: 0 })),
      })
      await call(s, '11 results', 'get_attempt', { p_attempt })
      const columns = 'id,quiz_id,assignment_id,status,started_at,score,max_score'
      const rows = await table<{ quiz_id: string }[]>(
        s,
        '11 results',
        `quiz_attempts?select=${columns}&user_id=eq.${s.id}&order=started_at.desc&offset=0&limit=20`,
        count,
      )
      const quizzes = rows.map((row) => row.quiz_id)
      await table(s, '11 results', `quizzes?select=id,title,kind,owner_id&id=in.(${quizzes})`)
    },
  },
  {
    share: 10,
    async visit(s) {
      const what = '12 news'
      const { rows } = await news(s, what, 20)
      await table(s, what, 'university_follows?select=university_id')
      if (!rows.length) return
      const { id } = pick(rows)
      const columns = 'id,title,description,url,category,published_on,status,universities(name)'
      await table(s, what, `news_items?select=${columns}&id=eq.${id}`)
      await call(s, what, 'mark_news', { p_item: id, p_read: true })
    },
  },
  {
    share: 8,
    async visit(s) {
      const what = '13 notifications'
      const columns = 'id,kind,title,body,link,amount,is_read,created_at'
      const rows = await table<{ id: number }[]>(
        s,
        what,
        `notifications?select=${columns}&order=created_at.desc,id&offset=0&limit=20`,
        count,
      )
      if (rows.length)
        await table(s, what, `notifications?id=eq.${rows[0]!.id}`, {
          method: 'PATCH',
          body: { is_read: true },
        })
    },
  },
  {
    share: 16,
    needsAi: true,
    async visit(s) {
      await ask(s, `How does ${pick(words)} work?`)
      const columns = 'id,role,content,language,citations,is_incomplete,origin'
      await table(
        s,
        '14 conversation',
        `messages?select=${columns}&session_id=eq.${s.session}&order=id.desc&limit=30`,
      )
    },
  },
]

/** Asks the tutor. The answer arrives in pieces, so the time to the first one counts as well. */
async function ask(s: Student, message: string) {
  if (!s.session) {
    const [created] = await table<{ id: string }[]>(
      s,
      '14 conversation',
      'learning_sessions?select=id',
      { body: { subject_id: null, mode: 'explain' }, headers: { Prefer: 'return=representation' } },
    )
    s.session = created!.id
  }
  const { data, first } = await service<string>(s, '14 AI tutor, whole answer', 'tutor', {
    request_id: randomUUID(),
    session_id: s.session,
    message,
  })
  note('14 AI tutor, first word', first, 'ok')
  return JSON.stringify(data)
}
async function addPaper(s: Student) {
  const what = '6 adding a paper'
  const id = await call<string>(s, what, 'create_paper', {
    p_details: {
      university_id: course.university,
      programme_id: course.programme,
      course: '',
      term: 3,
      subject_id: null,
      subject_name: 'Data Structure and Algorithms',
      subject_code: '',
      exam_year: 2015 + Math.floor(Math.random() * 10),
      exam_session: '',
    },
    p_pages: [{ content: '', has_picture: true }],
  })
  const body = new FormData()
  body.append('', picture)
  await send(s, '6 adding a paper, picture', `/storage/v1/object/papers/${id}/1.jpg`, {
    body,
    patience: 60,
  })
  await call(s, what, 'start_paper', { p_paper: id })
  s.paper = id
}
/** Goes on as the page of the student does, until the paper has been read and sorted. */
async function readPaper(s: Student) {
  for (let step = 0; step < 6; step++) {
    const { data } = await service<{ worked: boolean }>(
      s,
      '7 reading and 8 sorting (AI)',
      'jobs',
      {},
    )
    const [paper] = await table<{ status: string; is_sorted: boolean }[]>(
      s,
      '7 looking at the paper',
      `past_papers?select=id,status,is_sorted,problem&id=eq.${s.paper}`,
    )
    if (paper?.is_sorted) s.paper = ''
    if (paper?.is_sorted || !data.worked) return
  }
}

// The test -------------------------------------------------------------------------------------

type Found = { id: string; university_id: string }[]
const [programme] = (
  await send<Found>(null, 'course', '/rest/v1/programmes?select=id,university_id&slug=eq.cse')
).data
if (!programme) stop('The staging project has no academic records yet.')
const versions = (
  await send<{ id: string }[]>(
    null,
    'course',
    `/rest/v1/syllabus_versions?select=id&programme_id=eq.${programme!.id}`,
  )
).data
const subjects = (
  await send<{ id: string }[]>(
    null,
    'course',
    `/rest/v1/subjects?select=id&semester=eq.3&syllabus_version_id=in.(${versions.map((v) => v.id)})`,
  )
).data
const course: Course = {
  university: programme!.university_id,
  programme: programme!.id,
  // The database keeps those that belong to the syllabus of the student's batch.
  subjects: subjects.map((subject) => subject.id),
}

const most = Math.max(...plan.map(([, students]) => students))
console.log(`Creating ${most} students`)
const students: Student[] = []
// A few at a time, because checking passwords is hard work for the server.
await together(
  Array.from({ length: 4 }, async (_, worker) => {
    for (let i = worker; i < most; i += 4) students.push(await signUp(i, course))
  }),
).catch((error: Error) => stop(`The students could not be created: ${error.message}`))

/** Real answers cost money. Those of the pretend AI say that they are a test. */
const hasPretendAi = /test answer/.test(
  await ask(students[0]!, 'Hello, what is a stack?').catch(() => ''),
)
if (!hasPretendAi)
  console.log('This project has no pretend AI, so the parts that ask the AI are left out.')
const choices = scenarios.filter((scenario) => hasPretendAi || !scenario.needsAi)
const shares = choices.reduce((sum, scenario) => sum + scenario.share, 0)
function choose() {
  let left = Math.random() * shares
  return choices.find((scenario) => (left -= scenario.share) < 0) ?? choices[0]!
}

let active = 0
let isOver = false
async function study(student: Student, number: number) {
  let isHere = false
  while (!isOver) {
    if (number >= active) {
      isHere = false
      await pause(0.25)
      continue
    }
    try {
      if (!isHere) {
        // People do not all arrive in the same second.
        await pause(Math.random() * (isHasty ? 1 : 10))
        await logIn(student)
        await open(student, '1 opening the website')
        isHere = true
      }
      await choose().visit(student)
    } catch (error) {
      // What went wrong has been counted. The student tries something else.
      if (!(error instanceof Interrupted)) throw error
    }
    await think()
  }
}
/** The smallest request there is, once a second. It shows how long everybody has to queue. */
async function probe() {
  while (!isOver) {
    await send(null, 'smallest request', '/rest/v1/platform_settings?select=maintenance').catch(
      () => {},
    )
    await pause(1)
  }
}
const delay = monitorEventLoopDelay({ resolution: 20 })
delay.enable()
const everyone = together([...students.map(study), probe()])
const spent: { seconds: number; cpu: number }[] = []
for (const [i, [title, many, seconds]] of plan.entries()) {
  console.log(`${title}: ${seconds} seconds`)
  phase = i
  active = many
  const [start, cpu] = [performance.now(), process.cpuUsage()]
  await Promise.race([pause(seconds), everyone])
  const { user, system } = process.cpuUsage(cpu)
  const real = (performance.now() - start) / 1000
  spent.push({ seconds: real, cpu: (user + system) / 1e6 / real })
}
phase = -1
isOver = true
await everyone
delay.disable()

// The report -----------------------------------------------------------------------------------

const order = (what: string) => Number(/^\d+/.exec(what)?.[0] ?? 99)
const report = plan.map(([title, many], i) => {
  const lines = [...results[i]!].sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
  const sum = (outcome: Outcome) => lines.reduce((total, [, line]) => total + line[outcome], 0)
  // The first word and the whole answer are one request.
  const twice = results[i]!.get('14 AI tutor, first word')?.ok ?? 0
  const requests = outcomes.reduce((total, outcome) => total + sum(outcome), 0) - twice
  return {
    phase: title,
    students: many,
    seconds: Math.round(spent[i]!.seconds),
    requests,
    'requests per second': Math.round((requests / spent[i]!.seconds) * 10) / 10,
    refused: sum('refused by a limit'),
    errors: sum('error'),
    'too slow': sum('too slow'),
    'work of this computer': `${Math.round(spent[i]!.cpu * 100)}% of one processor`,
    parts: lines.map(([what, line]) => ({
      part: what,
      requests: outcomes.reduce((total, outcome) => total + line[outcome], 0),
      average: Math.round(line.times.mean) || 0,
      median: line.times.percentile(50),
      '95%': line.times.percentile(95),
      '99%': line.times.percentile(99),
      slowest: line.ok ? line.times.max : 0,
      refused: line['refused by a limit'],
      errors: line.error,
      'too slow': line['too slow'],
    })),
  }
})
for (const { parts, ...all } of report) {
  console.log(`\n${all.phase}`)
  console.table([all])
  console.log('Times in milliseconds, of the requests that were answered:')
  console.table(parts)
}
if (problems.size) {
  console.log('\nProblems, the most frequent ones first:')
  for (const [problem, times] of [...problems].sort(([, a], [, b]) => b - a).slice(0, 15))
    console.log(`${times} × ${problem}`)
}
const late = delay.percentile(99) / 1e6
if (late > 100 || spent.some(({ cpu }) => cpu > 0.8))
  console.log(
    `\nThis computer was busy itself (requests waited up to ${Math.round(late)} ms here). The real times are better than these. Use a faster computer or fewer students.`,
  )
mkdirSync('node_modules/.cache', { recursive: true })
const file = `node_modules/.cache/load-${name}.json`
const details = { plan: name, at: new Date().toISOString(), isLocal, hasPretendAi, report }
writeFileSync(file, JSON.stringify({ ...details, problems: Object.fromEntries(problems) }, null, 2))
console.log(`\nSaved as ${file}`)

// Deleting an account needs a recent log-in.
let left = 0
await together(
  Array.from({ length: 4 }, async (_, worker) => {
    for (let i = worker; i < students.length; i += 4) {
      const student = students[i]!
      await logIn(student)
        .then(() => service(student, 'deleting', 'account', { confirm: 'DELETE' }))
        .catch(() => left++)
    }
  }),
)
console.log(left ? `${left} accounts load-…@example.test are left.` : 'The students were deleted.')
await close()
if (isLocal && (problems.size || left)) {
  console.error('FAILED: some requests did not work.')
  process.exitCode = 1
} else if (isLocal)
  console.log('PASSED: every request works. These times say nothing about Supabase.')
