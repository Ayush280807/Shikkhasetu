/**
 * TEST ONLY. One address for the built website and for the stand-in of the backend, so that a
 * real browser can use both.
 */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { Readable } from 'node:stream'
import type { createApi } from './api.ts'
import { createSite } from './site.ts'

export interface Noted {
  method: string
  /** With the part after the question mark. */
  path: string
  headers: Record<string, string>
  body?: Buffer
  status: number
}
interface Options {
  api: Pick<ReturnType<typeof createApi>, 'fetch'>
  port: number
  onProblem: (message: string) => void
  onRequest?: (request: Noted) => void
}
interface Site {
  /** Where the website is built. Never dist/, so that test settings cannot be deployed. */
  folder: string
  /** How many papers get a page of their own. All are built the same way. */
  papers: number
  /** Uses what an earlier run has built. */
  isBuilt?: boolean
}

/** Without a site only the backend answers. */
export async function startServer({ api, port, onProblem, onRequest }: Options, site?: Site) {
  const base = `http://127.0.0.1:${port}`
  let openSite: Awaited<ReturnType<typeof createSite>> | null = null
  const server = createServer((request, response) => {
    void (async () => {
      const { pathname } = new URL(request.url!, base)
      if (!/^\/(rest|auth|storage|functions)\/v1\//.test(pathname)) {
        if (openSite) await openSite(request, response)
        else response.writeHead(404).end()
        return
      }
      const chunks: Buffer[] = []
      for await (const chunk of request) chunks.push(chunk as Buffer)
      const body = chunks.length ? Buffer.concat(chunks) : undefined
      const method = request.method!
      const headers = request.headers as Record<string, string>
      const answer = await api.fetch(base + request.url, { method, headers, body })
      // 502 is the planned answer when the AI company has a problem.
      if (answer.status === 500) onProblem(`${pathname} answered ${answer.status}`)
      onRequest?.({ method, path: request.url!, headers, body, status: answer.status })
      response.writeHead(answer.status, Object.fromEntries(answer.headers))
      if (answer.body) Readable.fromWeb(answer.body as never).pipe(response)
      else response.end()
    })().catch((error: Error) => {
      onProblem(`server: ${error.message}`)
      response.destroy()
    })
  })
  await new Promise<void>((done) => server.listen(port, '127.0.0.1', done))

  if (site) {
    const folder = resolve(site.folder)
    // The build asks the backend for the lists of papers, so it runs while the backend answers.
    if (!site.isBuilt) {
      const build = spawn(process.execPath, ['scripts/build.mjs', folder, String(site.papers)], {
        env: {
          ...process.env,
          VITE_SUPABASE_URL: base,
          VITE_SUPABASE_PUBLISHABLE_KEY: 'test-public-key',
        },
        stdio: 'inherit',
      })
      const [problem] = (await once(build, 'exit')) as [number | null]
      if (problem !== 0) throw new Error('The website could not be built')
    }
    openSite = await createSite(folder)
  }
  return {
    base,
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
