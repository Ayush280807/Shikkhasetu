/**
 * Measures how much work each page gives the database when the tables are full. It opens the
 * pages of the built website in a real browser, notes every request, and then repeats it.
 *
 * The database is the one of the tests: a single process on this computer, answering one request
 * after the other. The times show which request is slow and whether it becomes slower with more
 * records. They do not show how many people a hosted project can serve at once. That can only be
 * measured on a staging project, with tests/load/run.ts.
 *
 * Usage: npm run test:pages [-- students] [--built]
 */
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createApi } from '../support/api.ts'
import { createDatabase } from '../support/database.ts'
import { fakeProvider } from '../support/fakeProvider.ts'
import { populate } from '../support/population.ts'
import { type Noted, startServer } from '../support/server.ts'

const PORT = 4598
const students = Number(process.argv.slice(2).find((word) => /^\d+$/.test(word)) ?? 2000)
const base = `http://127.0.0.1:${PORT}`
const round = (value: number) => Math.round(value * 10) / 10

const d = await createDatabase()
const api = createApi(d, fakeProvider().provider, base)
const start = performance.now()
const person = await populate(d, {
  students,
  teachers: Math.max(2, Math.round(students / 50)),
  sessions: 10,
  messages: 6,
  quizzes: 6,
  papers: 3,
  notifications: 30,
  requests: 60,
  sharedPapers: Math.max(3, Math.round(students / 5)),
  bankQuestions: Math.max(12, students * 2),
  notices: 60,
  actions: students * 10,
})
// Without a name in the settings of the server, the first administrator would find no owner.
api.nameOwner('owner-1@example.test')
await d.makeOwner(person('owner-1'))
await d.db.exec('vacuum analyze')
const [size] = await d.setup<{ size: string; rows: number }>(
  `select pg_size_pretty(pg_database_size(current_database())) as size,
     (select sum(n_live_tup)::int from pg_stat_user_tables where schemaname = 'public') as rows`,
)
console.log(
  `${students} students, ${size!.rows} records, ${size!.size}, made in ${Math.round((performance.now() - start) / 1000)} s`,
)

const noted: Noted[] = []
const server = await startServer(
  {
    api,
    port: PORT,
    onProblem: (problem) => console.error(problem),
    onRequest: (request) => noted.push(request),
  },
  {
    folder: 'node_modules/.cache/pages-site',
    papers: 150,
    isBuilt: process.argv.includes('--built'),
  },
)

const id = async (sql: string, name: string) =>
  (await d.setup<{ id: string }>(sql, [person(name)]))[0]!.id
const student = 'student-4'
const mine = (table: string, column = 'user_id') =>
  id(`select id from ${table} where ${column} = $1 order by id limit 1`, student)
const room = `select class_id as id from class_members where student_id = $1 limit 1`
const teachersRoom = await id('select id from classes where teacher_id = $1 limit 1', 'teacher-1')
const examPaper = await id(
  `select p.slug || '/' || v.from_year || '/' || s.code as id from subjects s
   join syllabus_versions v on v.id = s.syllabus_version_id join programmes p on p.id = v.programme_id
   where p.slug = 'cse' and $1::uuid is not null and exists (select 1 from subject_question_sets l where l.subject_id = s.id) limit 1`,
  student,
)
const paper = await id(
  `select id from past_papers where user_id = $1 and status = 'ready' limit 1`,
  student,
)
const pages: Record<string, string[]> = {
  visitor: [
    '/universities/makaut',
    '/important-questions/cse',
    `/important-questions/${examPaper}`,
  ],
  [student]: [
    '/app',
    '/app/tutor',
    `/app/tutor/${await mine('learning_sessions')}`,
    '/app/snap',
    '/app/practice',
    '/app/quizzes',
    `/app/attempt/${await mine('quiz_attempts')}`,
    '/app/progress',
    '/app/history',
    '/app/subjects',
    `/app/subjects/${await id('select subject_id as id from student_subjects where user_id = $1 limit 1', student)}`,
    '/app/classes',
    `/app/classes/${await id(room, student)}`,
    `/app/assignments/${await id(`select id from assignments where is_published and class_id = (${room}) limit 1`, student)}`,
    '/app/papers',
    `/app/papers/${paper}`,
    `/app/papers/report?${await id(`select 'university=' || university_id || '&subject=' || subject_key as id from past_papers where user_id = $1 and status = 'ready' limit 1`, student)}`,
    '/app/news',
    `/app/news/${await id('select item_id as id from news_marks where user_id = $1 limit 1', student)}`,
    '/app/notifications',
    '/app/settings',
    '/app/profile',
  ],
  'teacher-1': [
    '/teach',
    '/teach/classes',
    `/teach/classes/${teachersRoom}`,
    '/teach/questions',
    '/teach/quizzes',
  ],
  'admin-1': [
    '/admin',
    '/admin/users',
    `/admin/users/${person(student)}`,
    '/admin/teachers',
    '/admin/classes',
    '/admin/academic',
    '/admin/imports',
    '/admin/documents',
    '/admin/questions',
    '/admin/news',
    '/admin/papers',
    '/admin/reports',
    '/admin/usage',
    '/admin/work',
  ],
  'owner-1': ['/admin/ai', '/admin/settings', '/admin/security', '/admin/logs'],
}

/** Functions that only read can be repeated without changing anything. */
const reading = new Set(
  (
    await d.setup<{ name: string }>(
      `select proname as name from pg_proc where pronamespace = 'public'::regnamespace and provolatile <> 'v'`,
    )
  ).map((row) => row.name),
)
const isRepeatable = ({ method, path }: Noted) =>
  method === 'GET' ||
  method === 'HEAD' ||
  (method === 'POST' && reading.has(/^\/rest\/v1\/rpc\/(\w+)/.exec(path)?.[1] ?? ''))

const known = new Map<string, { time: number; size: number }>()
/** The usual time of a request. The first run is left out, because it fills the caches. */
async function measure(request: Noted) {
  const key = `${request.method} ${request.path} ${request.body?.toString() ?? ''} ${request.headers.authorization}`
  const before = known.get(key)
  if (before) return before
  const times: number[] = []
  let size = 0
  for (let i = 0; i < (isRepeatable(request) ? 6 : 0); i++) {
    const begin = performance.now()
    const answer = await api.fetch(base + request.path, {
      method: request.method,
      headers: request.headers,
      body: request.body as BodyInit | undefined,
    })
    size = (await answer.arrayBuffer()).byteLength
    if (i) times.push(performance.now() - begin)
  }
  times.sort((a, b) => a - b)
  const result = { time: times[Math.floor(times.length / 2)] ?? 0, size }
  known.set(key, result)
  return result
}
const short = ({ method, path, body }: Noted) => {
  const [address, query = ''] = path.split('?')
  const filters = query.split('&').filter((part) => !/^(select|order|limit|offset)=/.test(part))
  return `${method === 'GET' ? '' : `${method} `}${address!.replace('/rest/v1/', '')} ${decodeURIComponent(filters.join(' ')) || body?.toString() || ''}`
    .replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, '…')
    .slice(0, 110)
}

const browser = await chromium
  .launch({ channel: 'chrome' })
  .catch(() => chromium.launch({ channel: 'msedge' }))
const report: Record<string, unknown>[] = []
const all = new Map<string, { time: number; size: number; pages: Set<string> }>()
for (const [who, paths] of Object.entries(pages)) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 850 } })
  if (who !== 'visitor') {
    const client = await api.signIn(person(who))
    const { data } = await client.auth.getSession()
    await context.addInitScript(
      ([key, value]) => localStorage.setItem(key!, value!),
      ['sb-127-auth-token', JSON.stringify(data.session)],
    )
  }
  for (const path of paths) {
    const page = await context.newPage()
    noted.length = 0
    await page.goto(base + path)
    const title = page.getByRole('heading', { level: 1 }).first()
    await title.waitFor({ timeout: 60_000 })
    await page.waitForLoadState('networkidle', { timeout: 60_000 })
    if (/do not have access|not found/i.test(await title.innerText()))
      throw new Error(`${who} cannot open ${path}`)
    const requests = [...noted]
    await page.close()
    let time = 0
    let bytes = 0
    let slowest = { name: '', time: 0 }
    for (const request of requests) {
      if (request.status >= 400)
        console.log(`  ${path}: ${short(request)} answered ${request.status}`)
      const result = await measure(request)
      time += result.time
      bytes += result.size
      const name = short(request)
      if (result.time > slowest.time) slowest = { name, time: result.time }
      const entry = all.get(name) ?? { ...result, pages: new Set<string>() }
      entry.pages.add(path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '…').split('?')[0]!)
      entry.time = Math.max(entry.time, result.time)
      all.set(name, entry)
    }
    report.push({
      who,
      page: path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '…').split('?')[0],
      requests: requests.length,
      ms: round(time),
      kB: round(bytes / 1024),
      'slowest request': slowest.name.slice(0, 70),
      'its ms': round(slowest.time),
    })
  }
  await context.close()
}
await browser.close()
server.close()
await d.close()
console.table(report)
const slow = [...all].sort(([, a], [, b]) => b.time - a.time).slice(0, 25)
console.table(
  slow.map(([request, { time, size: bytes, pages: on }]) => ({
    request,
    ms: round(time),
    kB: round(bytes / 1024),
    pages: on.size,
  })),
)
writeFileSync(
  `node_modules/.cache/pages-${students}.json`,
  JSON.stringify(
    { students, size, report, slow: slow.map(([name, s]) => [name, round(s.time)]) },
    null,
    2,
  ),
)
