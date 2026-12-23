import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False until the project's Supabase address and public key are set. See docs/DEPLOYMENT_GUIDE.md. */
export const isConfigured = Boolean(url && key)

const client = url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null

/** The database client. Both values above are public; Row Level Security protects the data. */
export function db(): SupabaseClient {
  if (!client) throw new Error('This website is not connected to its database yet.')
  return client
}
