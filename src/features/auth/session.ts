import { browserStore } from '@/lib/browserStore'
import { UserError } from '@/lib/data'
import { db } from '@/lib/supabase'

/** Logs out here, everywhere, or everywhere but here. */
export async function signOut(scope: 'local' | 'global' | 'others' = 'local') {
  if (scope !== 'others') browserStore.clear()
  const { error } = await db().auth.signOut({ scope })
  if (!error) return
  if (scope !== 'local')
    throw new UserError('That did not work. Check your connection and try again.')
  // Without a connection the server cannot be told, but this device must forget the person.
  for (const name of Object.keys(localStorage))
    if (name.startsWith('sb-')) localStorage.removeItem(name)
  window.location.assign('/')
}
