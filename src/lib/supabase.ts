import type { SupabaseClient } from '@supabase/supabase-js'
import { loginStore } from './loginStore'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False until the project's Supabase address and public key are set. See docs/DEPLOYMENT_GUIDE.md. */
export const isConfigured = Boolean(url && key)

let client: SupabaseClient | undefined
let attempt: Promise<SupabaseClient> | undefined
let announce: (client: SupabaseClient) => void

/** Settles as soon as some part of the website has loaded the database client. */
export const connected = new Promise<SupabaseClient>((resolve) => (announce = resolve))

/**
 * Loads the database client, with everything for accounts. It is a third of all the code, so public
 * pages do without it (see openDb.ts), and other pages are loaded together with it (routes.tsx).
 */
export function connect(): Promise<SupabaseClient> {
  attempt ??= import('@supabase/supabase-js').then(({ createClient }) => {
    client = createClient(url!, key!, {
      auth: { flowType: 'pkce', storage: loginStore },
    })
    announce(client)
    return client
  })
  // Without a connection the next call tries again.
  attempt.catch(() => (attempt = undefined))
  return attempt
}

/** The database client. Both values above are public; Row Level Security protects the data. */
export function db(): SupabaseClient {
  if (!client) throw new Error('This website is not connected to its database yet.')
  return client
}
