/**
 * Answers for a built website like Vercel does with vercel.json: headers, redirects, files,
 * rewrites and the 404 page. The tests see what visitors will see.
 */
import { readFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { brotliCompressSync } from 'node:zlib'

type Rule = { source: string }
type Settings = {
  headers: (Rule & { headers: { key: string; value: string }[] })[]
  redirects: (Rule & { destination: string; permanent: boolean })[]
  rewrites: (Rule & { destination: string })[]
}
type File = { type: string; body: Buffer; small: Buffer | null }

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
}

/** Understands the patterns that vercel.json uses: "(.*)", ":name" and ":rest*". */
const fits = (rule: Rule, path: string) =>
  new RegExp(`^${rule.source.replace(/\/:\w+\*/g, '(?:/.*)?').replace(/:\w+/g, '[^/]+')}$`).test(
    path,
  )

export async function createSite(folder: string) {
  const root = resolve(folder)
  const settings = JSON.parse(await readFile('vercel.json', 'utf8')) as Settings
  const cache = new Map<string, File>()

  async function open(path: string) {
    const file = resolve(join(root, path))
    if (file !== root && !file.startsWith(root + sep)) return null
    const name = extname(file) ? file : join(file, 'index.html')
    const known = cache.get(name)
    if (known) return known
    const body = await readFile(name).catch(() => null)
    if (!body) return null
    const type = types[extname(name)] ?? 'application/octet-stream'
    const small = /text|svg|xml|json/.test(type) ? brotliCompressSync(body) : null
    const found = { type, body, small }
    cache.set(name, found)
    return found
  }

  return async (request: IncomingMessage, response: ServerResponse) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname)
    const headers: Record<string, string> = {
      'Cache-Control': 'public, max-age=0, must-revalidate',
    }
    for (const rule of settings.headers)
      if (fits(rule, path)) for (const { key, value } of rule.headers) headers[key] = value

    const moved = settings.redirects.find((rule) => fits(rule, path))
    const slash = path.length > 1 && path.endsWith('/')
    if (moved || slash) {
      headers.Location = moved ? moved.destination : path.replace(/\/+$/, '')
      response.writeHead(!moved || moved.permanent ? 308 : 307, headers).end()
      return
    }
    const rewrite = settings.rewrites.find((rule) => fits(rule, path))
    const file = (await open(path)) ?? (rewrite ? await open(rewrite.destination) : null)
    const answer = file ?? (await open('/404.html'))
    if (!answer) {
      response.writeHead(404, headers).end()
      return
    }
    headers['Content-Type'] = answer.type
    const compress = answer.small && /\bbr\b/.test(String(request.headers['accept-encoding']))
    if (compress) headers['Content-Encoding'] = 'br'
    response.writeHead(file ? 200 : 404, headers).end(compress ? answer.small : answer.body)
  }
}
