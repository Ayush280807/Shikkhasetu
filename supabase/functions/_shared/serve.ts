/** Connects a handler to Supabase's Deno runtime. Only this file reads secrets. */
import { createClient } from '@supabase/supabase-js'
import type { Context, Handler } from './http.ts'
import { builtin, compatible, openai } from './provider.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Promise<Response>): void
}
declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void }
declare const Supabase: {
  ai: { Session: new (model: string) => { run(text: string, options: object): Promise<number[]> } }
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
    db: createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }),
    allowedOrigins: (env('ALLOWED_ORIGINS') ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    background: (work) => EdgeRuntime.waitUntil(work),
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
