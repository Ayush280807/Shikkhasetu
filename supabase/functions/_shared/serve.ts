/** Connects a handler to Supabase's Deno runtime. Only this file reads secrets. */
import { createClient } from '@supabase/supabase-js'
import type { Context, Handler } from './http.ts'
import { builtin, compatible, openai } from './provider.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
  resolveDns?(host: string, type: 'A' | 'AAAA'): Promise<string[]>
}
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void }
declare const Supabase: {
  ai: { Session: new (model: string) => { run(text: string, options: object): Promise<number[]> } }
}

/**
 * The addresses of a host name. Where the runtime cannot look them up itself, a public name server
 * is asked over https. It only learns the name of a university's website.
 */
async function resolve(host: string) {
  const ask = async (type: 'A' | 'AAAA', number: number) => {
    try {
      return await Deno.resolveDns!(host, type)
    } catch (error) {
      if ((error as Error).name === 'NotFound') return []
    }
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=${type}`, {
      headers: { Accept: 'application/dns-json' },
      signal: AbortSignal.timeout(5000),
    })
    const { Answer = [] } = (await response.json()) as { Answer?: { type: number; data: string }[] }
    return Answer.filter((row) => row.type === number).map((row) => row.data)
  }
  return (await Promise.all([ask('A', 1), ask('AAAA', 28)])).flat()
}

export function serve(handler: Handler) {
  const env = (name: string) => Deno.env.get(name) || undefined
  // Newer projects provide a dictionary of keys. Older ones provide a single service key.
  const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
  const secret = keys.default ?? env('SUPABASE_SERVICE_ROLE_KEY')
  const url = env('SUPABASE_URL')
  if (!url || !secret) throw new Error('Supabase did not provide its URL and backend key.')
  if (!env('ALLOWED_ORIGINS'))
    console.error('ALLOWED_ORIGINS is not set, so no website can use the backend.')

  const context: Context = {
    url,
    db: createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }),
    allowedOrigins: (env('ALLOWED_ORIGINS') ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    background: (work) => EdgeRuntime.waitUntil(work),
    web: { fetch, resolve },
    // To the person asking, this is only a slow start. Longer waits are explained instead.
    patience: 20,
    ownerEmail: env('OWNER_ADMIN_EMAIL') ?? '',
    provider(name) {
      const openaiKey = env('OPENAI_API_KEY')
      const otherKey = env('AI_COMPATIBLE_API_KEY')
      const otherUrl = env('AI_COMPATIBLE_BASE_URL')
      if (name === 'openai' && openaiKey) {
        return openai({ baseUrl: 'https://api.openai.com/v1', apiKey: openaiKey })
      }
      if (name === 'compatible' && otherKey && otherUrl) {
        return compatible({ baseUrl: otherUrl.replace(/\/$/, ''), apiKey: otherKey })
      }
      if (name === 'builtin') {
        const session = new Supabase.ai.Session('gte-small')
        return builtin((text) => session.run(text, { mean_pool: true, normalize: true }))
      }
      return null
    },
  }
  Deno.serve((request) => handler(request, context))
}
