import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { type ReactNode, useEffect, useState } from 'react'
import { browserStore } from '@/lib/browserStore'
import { load } from '@/lib/data'
import { connect, connected, db, isConfigured } from '@/lib/supabase'
import { AuthContext, type AuthState, type Me, type Role } from './auth'

type User = { id: string; email: string; twoStep: boolean; needsCode: boolean }

/** Reads from the session whether the second sign-in step is done, or still needed. */
function describe({ user, access_token }: Session): User {
  const part = access_token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')
  const twoStep = (JSON.parse(atob(part)) as { aal?: string }).aal === 'aal2'
  const uses = user.factors?.some((factor) => factor.status === 'verified') ?? false
  return { id: user.id, email: user.email ?? '', twoStep, needsCode: uses && !twoStep }
}
const same = (a: User, b: User) =>
  a.id === b.id && a.twoStep === b.twoStep && a.needsCode === b.needsCode

async function loadMe({ id, email, twoStep }: User): Promise<Me> {
  const [profile, roles, preferences] = await Promise.all([
    load<{ full_name: string; status: Me['status']; onboarded_at: string | null }>(
      db().from('profiles').select('full_name, status, onboarded_at').eq('id', id).single(),
    ),
    load<{ role: Role }[]>(db().from('user_roles').select('role').eq('user_id', id)),
    // Suspended accounts cannot read their preferences, so this may be missing.
    load<
      (Pick<Me, 'language' | 'level'> &
        Record<'memory_consented_at' | 'voice_consented_at', string | null>)[]
    >(
      db()
        .from('learning_preferences')
        .select('language, level, memory_consented_at, voice_consented_at')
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
    voice: Boolean(preferences[0]?.voice_consented_at),
    twoStep,
  }
}

/** False for a browser without a saved sign-in, unless a link from an email just opened. */
function mayBeSignedIn() {
  if (/[?&]code=/.test(window.location.search)) return true
  try {
    return Object.keys(localStorage).some((name) => /^sb-.+-auth-token$/.test(name))
  } catch {
    return false
  }
}

/** Follows the Supabase session and loads the person's profile and roles. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const [user, setUser] = useState<User | null | undefined>(isConfigured ? undefined : null)
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    if (!isConfigured) return
    const leave = new AbortController()
    void connected.then((client) => {
      if (leave.signal.aborted) return
      const { data } = client.auth.onAuthStateChange((event, session) => {
        const next = session ? describe(session) : null
        // Keeps the same object when only the access token changed, so nothing reloads.
        setUser((current) => (current && next && same(current, next) ? current : next))
        if (event !== 'SIGNED_OUT') return
        // On a shared computer, the next person must not see anything of this one.
        queries.clear()
        browserStore.clear()
      })
      leave.signal.addEventListener('abort', () => data.subscription.unsubscribe())
    })
    // Visitors do not have to wait for the database client to learn that they are visitors.
    void (mayBeSignedIn() ? connect() : Promise.resolve()).then(
      (client) => !client && !leave.signal.aborted && setUser((current) => current ?? null),
      () => setOffline(true),
    )
    return () => leave.abort()
  }, [queries])

  const me = useQuery({
    queryKey: ['me', user?.id, user?.twoStep],
    queryFn: () => loadMe(user!),
    enabled: Boolean(user && !user.needsCode),
  })

  let state: AuthState
  if (user === null) state = { status: 'signedOut', me: null }
  else if (user?.needsCode) state = { status: 'needsCode', me: null }
  else if (me.data) state = { status: 'signedIn', me: me.data }
  else if (me.error) state = { status: 'error', me: null, retry: () => void me.refetch() }
  else if (offline) state = { status: 'error', me: null, retry: () => window.location.reload() }
  else state = { status: 'loading', me: null }
  return <AuthContext value={state}>{children}</AuthContext>
}
