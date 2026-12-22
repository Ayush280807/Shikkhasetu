import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useState } from 'react'
import { load } from '@/lib/data'
import { db, isConfigured } from '@/lib/supabase'
import { AuthContext, type AuthState, type Me, type Role } from './auth'

type User = { id: string; email: string }

async function loadMe({ id, email }: User): Promise<Me> {
  const [profile, roles, preferences] = await Promise.all([
    load<{ full_name: string; status: Me['status']; onboarded_at: string | null }>(
      db().from('profiles').select('full_name, status, onboarded_at').eq('id', id).single(),
    ),
    load<{ role: Role }[]>(db().from('user_roles').select('role').eq('user_id', id)),
    // Suspended accounts cannot read their preferences, so this may be missing.
    load<Pick<Me, 'language' | 'level'>[] & { memory_consented_at: string | null }[]>(
      db()
        .from('learning_preferences')
        .select('language, level, memory_consented_at')
        .eq('user_id', id),
    ),
  ])
  return {
    id,
    email,
    name: profile.full_name,
    status: profile.status,
    onboarded: profile.onboarded_at !== null,
    roles: roles.map((row) => row.role),
    language: preferences[0]?.language ?? null,
    level: preferences[0]?.level ?? 'standard',
    memory: Boolean(preferences[0]?.memory_consented_at),
  }
}

/** Follows the Supabase session and loads the person's profile and roles. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const [user, setUser] = useState<User | null | undefined>(isConfigured ? undefined : null)

  useEffect(() => {
    if (!isConfigured) return
    const { data } = db().auth.onAuthStateChange((event, session) => {
      const next = session ? { id: session.user.id, email: session.user.email ?? '' } : null
      // Keeps the same object when only the access token changed, so nothing reloads.
      setUser((current) => (current && next && current.id === next.id ? current : next))
      // On a shared computer, the next person must not see cached data.
      if (event === 'SIGNED_OUT') queries.clear()
    })
    return () => data.subscription.unsubscribe()
  }, [queries])

  const me = useQuery({
    queryKey: ['me', user?.id],
    queryFn: () => loadMe(user!),
    enabled: Boolean(user),
  })

  let state: AuthState
  if (user === null) state = { status: 'signedOut', me: null }
  else if (me.data) state = { status: 'signedIn', me: me.data }
  else if (me.error) state = { status: 'error', me: null, retry: () => void me.refetch() }
  else state = { status: 'loading', me: null }
  return <AuthContext value={state}>{children}</AuthContext>
}
