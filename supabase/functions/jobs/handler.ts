/**
 * Work in the background. Two callers start it: the page of a student who is waiting for a paper,
 * and once a minute the timer in the database, which proves itself with a secret.
 */
import { AppError, must } from '../_shared/control.ts'
import { type Context, endpoint, type Handler } from '../_shared/http.ts'
import { checkSource } from '../_shared/sources.ts'
import { type Job, type Later, readPage, sortPaper } from './papers.ts'

/** The page of a student does one step at a time, and the timer as many as fit into this. */
const SECONDS = 100
const AT_ONCE = 3

/** Each kind of work does one short step. It returns when to go on, or nothing at the end. */
const work: Record<string, (context: Context, job: Job) => Promise<Later | undefined>> = {
  read_page: readPage,
  sort_paper: sortPaper,
  clean_up: cleanUp,
  // A failure is kept with the source, which then has its own time for the next look.
  check_source: async (context, job) => void (await checkSource(context, job.key)),
}

/** Removes uploads that were started more than a day ago and never finished. */
async function cleanUp({ db }: Context) {
  const papers = must(await db.rpc('stale_papers')) as { id: string; pages: number }[]
  for (const { id, pages } of papers) {
    const names = Array.from({ length: pages }, (_, i) => `${id}/${i + 1}.jpg`)
    must(await db.storage.from('papers').remove(names))
    must(await db.from('past_papers').delete().eq('id', id).eq('status', 'uploading'))
  }
  return undefined
}

const HOUR = 3600
/** What happens after a problem: how long to wait, and whether it counts as a failed attempt. */
function plan(error: unknown) {
  const code = error instanceof AppError ? error.code : (error as Error).name
  const later = (seconds: number, counted = false) => ({
    p_error: code,
    p_wait: Math.ceil(seconds),
    p_counted: counted,
  })
  const wait = error instanceof AppError ? error.wait : undefined
  if (code === 'busy' || code === 'minute')
    return later(Math.min(Math.max(wait ?? 60, 5), 6 * HOUR))
  // An administrator has to do something first. The work is not lost until then.
  if (/^(not_connected|disabled|paused|budget)$/.test(code)) return later(HOUR / 2)
  if (code === 'failures') return later(6 * HOUR)
  if (/^(blocked|account|gone)$/.test(code)) return { p_error: code }
  return later(120, true)
}

/** Takes one job and does one step of it. Returns null when nothing is waiting. */
export async function runNext(context: Context, user: string | null) {
  const { db } = context
  const job = must(await db.rpc('claim_job', { p_user: user })) as Job | null
  if (!job) return null
  let error: unknown
  let next: Later | undefined
  try {
    // Waiting is the task of the list of jobs, so a step never waits for a free model itself.
    next = await work[job.kind]!({ ...context, patience: 0 }, job)
  } catch (problem) {
    error = problem
    if (!(problem instanceof AppError)) console.error('job', job.kind, (problem as Error).message)
  }
  const result = error
    ? plan(error)
    : next
      ? { p_wait: next.wait, p_counted: false, p_progress: next.progress }
      : {}
  must(await db.rpc('finish_job', { p_claim: job.claim, ...result }))
  return { failed: Boolean(error) }
}

async function runMany(context: Context) {
  const { db } = context
  const run = must(await db.rpc('start_job_run')) as number
  const end = Date.now() + SECONDS * 1000
  let done = 0
  let failed = 0
  const worker = async () => {
    while (Date.now() < end) {
      const result = await runNext(context, null)
      if (!result) return
      if (result.failed) failed++
      else done++
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  must(await db.rpc('finish_job_run', { p_id: run, p_done: done, p_failed: failed }))
}

const forPerson = endpoint(async ({ user, context }) => ({
  worked: (await runNext(context, user)) !== null,
}))

export const handler: Handler = async (request, context) => {
  const secret = request.headers.get('x-job-secret')
  if (secret === null) return forPerson(request, context)
  const { data } = await context.db.rpc('check_job_secret', { p_secret: secret })
  if (request.method !== 'POST' || data !== true)
    return Response.json({ code: 'forbidden' }, { status: 403 })
  context.background(
    runMany(context).catch((error: Error) => console.error('jobs', error.name, error.message)),
  )
  return Response.json({ started: true }, { status: 202 })
}
