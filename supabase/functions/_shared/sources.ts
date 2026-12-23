/** One look at the notice page of a university, and what the database keeps of it. */
import { AppError, must } from './control.ts'
import type { Context } from './http.ts'
import { type Notice, readFeed, readLinks } from './notices.ts'
import { mayRead, readPage, readRobots, type Web } from './web.ts'

export type Source = {
  url: string
  host: string
  way: 'page' | 'feed' | 'link'
  etag?: string | null
  modified?: string | null
  digest?: string | null
  /** The rules of the website, when they were read during the last day. */
  robots?: string | null
}

async function sha256(text: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Reads a source if its website allows that. Nothing is stored here. */
export async function look(web: Web, source: Source) {
  const robots = source.robots ?? (await readRobots(web, source.host))
  const { pathname, search } = new URL(source.url)
  if (!mayRead(robots, pathname + search))
    throw new AppError(502, 'robots', 'This website does not allow programs to read this page.')
  const page = await readPage(web, source)
  if (!page) return { robots, page: null, notices: [] as Notice[], digest: source.digest ?? null }
  const notices = (source.way === 'feed' ? readFeed : readLinks)(page.text, source.url)
  if (!notices.length)
    throw new AppError(502, 'empty', 'No notices were found on this page. It may need a browser.')
  const digest = await sha256(notices.map((notice) => notice.url).join('\n'))
  return { robots, page, notices, digest }
}

export async function checkSource({ db, web }: Pick<Context, 'db' | 'web'>, id: string) {
  const source = must(await db.rpc('source_to_check', { p_source: id })) as Source | null
  if (!source || source.way === 'link') throw new AppError(404, 'gone', 'This source was removed.')
  const started = Date.now()
  let result: Record<string, unknown>
  try {
    const { robots, page, notices, digest } = await look(web, source)
    result = {
      // Pages often change without a new notice, for example in a counter of visitors.
      outcome: page && digest !== source.digest ? 'read' : 'same',
      etag: page?.etag,
      modified: page?.modified,
      digest,
      robots: source.robots ? null : robots,
      entries: notices,
    }
  } catch (error) {
    if (!(error instanceof AppError)) console.error('source', (error as Error).message)
    result = {
      outcome: error instanceof AppError && error.code === 'robots' ? 'refused' : 'failed',
      problem: error instanceof AppError ? error.message : 'This page could not be read.',
    }
  }
  const added = must(
    await db.rpc('save_source_check', {
      p_source: id,
      p_result: { ...result, milliseconds: Date.now() - started },
    }),
  ) as number
  return { outcome: result.outcome as string, problem: result.problem as string | undefined, added }
}
