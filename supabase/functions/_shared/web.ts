/**
 * Reads pages of official websites that an administrator has approved. Nobody can make the server
 * ask another address: only https, only approved host names, never an address inside a private
 * network, and the same rules again for every redirect.
 */
import { AppError } from './control.ts'

export type Web = {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  /** All addresses that belong to a host name. */
  resolve: (host: string) => Promise<string[]>
}
export type WebPage = { text: string; etag: string | null; modified: string | null }

const MAX_BYTES = 3 * 1024 * 1024
const SECONDS = 20
const REDIRECTS = 3
export const AGENT = 'UniversityNoticeReader'

const refuse = (code: string, message: string) => new AppError(502, code, message)

/** False for private, local, reserved and unknown addresses. */
export function isPublicAddress(address: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(address)
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number) as [number, number, number, number]
    if ([a, b, c, d].some((part) => part > 255)) return false
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b < 128) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b < 32) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0 && (c === 0 || c === 2)) ||
      (a === 192 && b === 88 && c === 99) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113)
    )
  }
  // Many mobile networks reach older servers through this prefix, followed by the older address.
  const wrapped = /^64:ff9b::([\da-f]{1,4}):([\da-f]{1,4})$/i.exec(address)
  if (wrapped) {
    const [high, low] = wrapped.slice(1).map((group) => parseInt(group, 16)) as [number, number]
    return isPublicAddress([high >> 8, high & 255, low >> 8, low & 255].join('.'))
  }
  // Public IPv6 addresses begin with 2 or 3. Some of them only wrap other addresses.
  const groups = address.toLowerCase().split(':')
  const first = parseInt(groups[0] || '0', 16)
  const second = parseInt(groups[1] || '0', 16)
  if (!address.includes(':') || !(first >= 0x2000 && first <= 0x3fff)) return false
  return !(first === 0x2002 || (first === 0x2001 && (second < 0x200 || second === 0xdb8)))
}

const PUBLIC_NAME = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/
const PRIVATE_NAME =
  /(^|\.)(localhost|local|localdomain|internal|intranet|private|lan|home|corp|test|example|invalid|onion|arpa)$/
export const isPublicName = (host: string) => PUBLIC_NAME.test(host) && !PRIVATE_NAME.test(host)

const withoutWww = (host: string) => host.replace(/^www\./, '')
function approved(address: string, host: string, base?: URL) {
  let url: URL
  try {
    url = new URL(address, base)
  } catch {
    throw refuse('address', 'This address is not correct.')
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password)
    throw refuse('address', 'Only ordinary https addresses can be read.')
  if (!isPublicName(url.hostname) || withoutWww(url.hostname) !== withoutWww(host))
    throw refuse('other_host', 'The address leads to another website.')
  return url
}

/**
 * Gives up after a while. Some websites send the beginning of a page and then keep silent, and the
 * time limit of a request alone does not always end that.
 */
async function within<T>(work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const control = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(refuse('no_answer', 'The website took too long to answer.'))
      control.abort()
    }, SECONDS * 1000)
  })
  try {
    return await Promise.race([work(control.signal), late])
  } finally {
    clearTimeout(timer)
  }
}

/** Asks one approved address and follows its redirects, as long as they stay on the same website. */
async function open(
  web: Web,
  address: string,
  host: string,
  headers: Record<string, string>,
  signal: AbortSignal,
) {
  let url = approved(address, host)
  for (let step = 0; step <= REDIRECTS; step++) {
    const found = await web.resolve(url.hostname).catch(() => [])
    if (!found.length || !found.every(isPublicAddress))
      throw refuse('no_public_address', 'This website has no public address.')
    const response = await web
      .fetch(url.href, {
        headers: { 'User-Agent': `Mozilla/5.0 (compatible; ${AGENT}/1.0)`, ...headers },
        redirect: 'manual',
        credentials: 'omit',
        signal,
      })
      .catch(() => {
        throw refuse('no_answer', 'The website did not answer.')
      })
    if (![301, 302, 303, 307, 308].includes(response.status)) return response
    await response.body?.cancel()
    url = approved(response.headers.get('location') ?? '', host, url)
  }
  throw refuse('redirects', 'The website sends its visitors in a circle.')
}

async function readText(response: Response, anyType = false) {
  const type = response.headers.get('content-type') ?? ''
  if (!anyType && !/^(text\/|application\/(xhtml\+xml|rss\+xml|atom\+xml|xml))/i.test(type)) {
    await response.body?.cancel()
    throw refuse('no_page', 'This address holds a file and not a page.')
  }
  const parts: Uint8Array[] = []
  let size = 0
  const reader = response.body!.getReader()
  while (true) {
    const { done, value } = await reader.read().catch(() => {
      throw refuse('no_answer', 'The website stopped in the middle.')
    })
    if (done) break
    size += value.length
    if (size > MAX_BYTES) {
      await reader.cancel()
      throw refuse('too_large', 'This page is too large.')
    }
    parts.push(value)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    bytes.set(part, at)
    at += part.length
  }
  const start = new TextDecoder().decode(bytes.subarray(0, 2000))
  const charset = /charset=["']?([\w-]+)/i.exec(type + start)?.[1] ?? 'utf-8'
  try {
    return new TextDecoder(charset).decode(bytes)
  } catch {
    return new TextDecoder().decode(bytes)
  }
}

/** Compares a path with a rule. In a rule, * stands for anything and $ for the end of the path. */
function fits(rule: string, path: string) {
  const isWhole = rule.endsWith('$')
  const [first = '', ...rest] = (isWhole ? rule.slice(0, -1) : rule).split('*')
  if (!path.startsWith(first)) return false
  let at = first.length
  const last = isWhole ? rest.pop() : undefined
  for (const part of rest) {
    const found = path.indexOf(part, at)
    if (found < 0) return false
    at = found + part.length
  }
  if (last !== undefined) return path.length - last.length >= at && path.endsWith(last)
  return !isWhole || at === path.length
}
/**
 * The rules of a website for programs (RFC 9309): the longest rule that fits decides, and a rule
 * for this program counts more than the rules for everyone.
 */
export function mayRead(robots: string, path: string) {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let isOpen = false
  for (const line of robots.split(/\r?\n/)) {
    const [, name, value] = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line) ?? []
    if (!name) continue
    const rule = value!.trim()
    if (/^user-agent$/i.test(name)) {
      if (!isOpen) groups.push({ agents: [], rules: [] })
      groups.at(-1)!.agents.push(rule.toLowerCase())
      isOpen = true
    } else if (/^(dis)?allow$/i.test(name)) {
      isOpen = false
      if (rule) groups.at(-1)?.rules.push({ allow: /^allow$/i.test(name), path: rule })
    }
  }
  const own = groups.filter((g) => g.agents.includes(AGENT.toLowerCase()))
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes('*'))).flatMap(
    (g) => g.rules,
  )
  const best = rules
    .filter((rule) => fits(rule.path, path))
    .sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]
  return best?.allow ?? true
}
/** Some websites allow reading, but not the use of their texts by an AI. */
export const allowsAi = (robots: string) => !/ai-input\s*=\s*no/i.test(robots)

/** The rules of a website. A website without rules allows reading, and one in trouble does not. */
export const readRobots = (web: Web, host: string) =>
  within(async (signal) => {
    const response = await open(web, `https://${host}/robots.txt`, host, {}, signal)
    if (response.ok) return (await readText(response, true)).slice(0, 20_000)
    await response.body?.cancel()
    if ([401, 403].includes(response.status) || response.status >= 500)
      throw refuse('robots', 'The website does not show its rules for programs.')
    return ''
  })

/** Returns null when nothing has changed since the last time. */
export const readPage = (
  web: Web,
  source: { url: string; host: string; etag?: string | null; modified?: string | null },
) =>
  within(async (signal): Promise<WebPage | null> => {
    const headers = {
      Accept: 'text/html, application/rss+xml, application/atom+xml, application/xml;q=0.9',
      ...(source.etag && { 'If-None-Match': source.etag }),
      ...(source.modified && { 'If-Modified-Since': source.modified }),
    }
    const response = await open(web, source.url, source.host, headers, signal)
    if (response.status === 304) return null
    if (!response.ok) {
      await response.body?.cancel()
      throw refuse(
        `status_${response.status}`,
        `The website answered with error ${response.status}.`,
      )
    }
    return {
      text: await readText(response),
      etag: response.headers.get('etag'),
      modified: response.headers.get('last-modified'),
    }
  })
