import { createContext, use } from 'react'
import type { Language } from '@/lib/format'

export type Role = 'student' | 'teacher' | 'admin'
export type Me = {
  id: string
  email: string
  name: string
  status: 'active' | 'suspended'
  onboarded: boolean
  roles: Role[]
  language: Language | null
  level: 'simple' | 'standard' | 'advanced'
  memory: boolean
}
export type AuthState =
  | { status: 'loading'; me: null }
  | { status: 'signedOut'; me: null }
  | { status: 'error'; me: null; retry: () => void }
  | { status: 'signedIn'; me: Me }

export const AuthContext = createContext<AuthState>({ status: 'signedOut', me: null })
export const useAuth = () => use(AuthContext)

/** The signed-in person. Use it only on pages behind RequireUser. */
export function useMe(): Me {
  const { me } = useAuth()
  if (!me) throw new Error('useMe was used on a page that does not require sign-in.')
  return me
}

/** Where to go after signing in. Only paths inside this site are allowed. */
export function safeNext(value: string | null) {
  return value && /^\/(app|teach|admin)(\/|$|\?)/.test(value) ? value : '/app'
}
