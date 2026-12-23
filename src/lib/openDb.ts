import { PostgrestClient } from '@supabase/postgrest-js'
import { UserError } from './data'
import { isConfigured } from './supabase'

let reader: PostgrestClient | undefined

/**
 * Reads what everyone may see, with or without an account. This is a small part of the whole
 * database client, so people who only read public pages do not wait for the rest.
 */
export function openDb() {
  if (!isConfigured) throw new UserError('This website is not connected to its database yet.')
  reader ??= new PostgrestClient(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1`, {
    headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY! },
  })
  return reader
}
