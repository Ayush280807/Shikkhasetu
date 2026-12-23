/** TEST ONLY. Websites that exist only in the memory of a test, so that no test asks a real one. */
import type { Web } from '../../supabase/functions/_shared/web.ts'

type Page = { body?: string; status?: number; headers?: Record<string, string> }

export function fakeWebsites() {
  /** By complete address. Everything else answers with 404. */
  const pages: Record<string, Page | string> = {}
  /** The addresses of a host. Without an entry a host has one public address. */
  const addresses: Record<string, string[]> = {}
  const requests: { url: string; headers: Headers }[] = []
  const web: Web = {
    resolve: (host) => Promise.resolve(addresses[host] ?? ['93.184.216.34']),
    fetch(url, init) {
      requests.push({ url, headers: new Headers(init.headers) })
      const page = pages[url] ?? { status: 404 }
      const { body = '', status = 200, headers } = typeof page === 'string' ? { body: page } : page
      return Promise.resolve(
        new Response(status === 304 ? null : body, {
          status,
          headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers },
        }),
      )
    },
  }
  return { web, pages, addresses, requests }
}
