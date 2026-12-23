// Measures the database side of a STAGING project with many students at once.
// It never calls the AI, because that would cost money and use up limits.
//
// Usage (PowerShell), against a staging Supabase project with email confirmation off:
//   $env:LOAD_URL='https://<staging>.supabase.co'; $env:LOAD_KEY='<publishable key>'
//   $env:LOAD_CONFIRM='this is staging'; node scripts/load-test.mjs 25 30
// The two numbers are the most students at once and the seconds for each step.
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const { LOAD_URL: url, LOAD_KEY: key, LOAD_CONFIRM: confirm } = process.env
const most = Number(process.argv[2] ?? 10)
const seconds = Number(process.argv[3] ?? 10)
const stop = (reason) => {
  console.error(reason)
  process.exit(1)
}
if (!url || !key) stop('Set LOAD_URL and LOAD_KEY. See the top of this file.')
if (confirm !== 'this is staging') stop('Set LOAD_CONFIRM to "this is staging".')
const local = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : ''
if (local.includes(new URL(url).host) || url.includes('shikkhasetu-learn')) {
  stop('This looks like the real project. Load tests are only for staging.')
}
if (most < 1 || most > 200 || seconds < 1 || seconds > 120) stop('Use 1-200 students, 1-120 s.')

// Capital and small letters and digits, as the sign-in settings ask for.
const password = `Aa1-${randomUUID()}`
async function createStudent(i) {
  const client = createClient(url, key, { auth: { persistSession: false } })
  const email = `load-${Date.now()}-${i}@example.test`
  const { data, error } = await client.auth.signUp({ email, password })
  if (error || !data.session) stop(`Sign-up failed: ${error?.message ?? 'confirmation is on'}`)
  return client
}
/** What a student's browser asks for when they open the main pages. */
const requests = {
  dashboard: (c) => c.rpc('student_dashboard'),
  subjects: (c) => c.from('subjects').select('id, name, code').eq('is_active', true),
  history: (c) => c.from('learning_sessions').select('id, title').limit(20),
  usage: (c) => c.rpc('my_ai_usage'),
}

console.log(`Creating ${most} test students`)
const students = []
for (let i = 0; i < most; i++) students.push(await createStudent(i))

for (const count of [...new Set([1, Math.ceil(most / 2), most])]) {
  const times = []
  let failed = 0
  const end = Date.now() + seconds * 1000
  await Promise.all(
    students.slice(0, count).map(async (client) => {
      while (Date.now() < end) {
        for (const send of Object.values(requests)) {
          const start = performance.now()
          const { error } = await send(client)
          times.push(performance.now() - start)
          if (error) failed++
        }
        await new Promise((next) => setTimeout(next, 500 + Math.random() * 1000))
      }
    }),
  )
  times.sort((a, b) => a - b)
  const at = (share) =>
    Math.round(times[Math.min(Math.floor(times.length * share), times.length - 1)])
  console.log(
    `${count} students: ${times.length} requests, ${(times.length / seconds).toFixed(1)}/s, ` +
      `median ${at(0.5)} ms, 95% under ${at(0.95)} ms, slowest ${at(1)} ms, ${failed} failed`,
  )
}
for (const client of students) {
  const { data } = await client.auth.getSession()
  await fetch(`${url}/functions/v1/account`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: key },
    body: JSON.stringify({ confirm: 'DELETE' }),
  })
}
console.log('Test students deleted')
