import { createContext, use } from 'react'
import type { Language } from '@/lib/format'
import { type Part, usePlatform } from '@/lib/platform'

export type Role = 'student' | 'teacher' | 'reviewer' | 'admin' | 'owner'
/** Whether someone may open pages for this role. The database checks every action itself. */
export const covers = (roles: Role[], needed: Role) =>
  roles.includes(needed) || (needed === 'reviewer' && roles.includes('admin'))
/** Everyone who works on the platform needs two-step verification. */
export const isStaff = (roles: Role[]) => covers(roles, 'reviewer')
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
  /** Agreed that recordings go to the service that turns them into text. */
  voice: boolean
  /** True when the code from an authenticator app was entered in this session. */
  twoStep: boolean
}
export type AuthState =
  | { status: 'loading'; me: null }
  | { status: 'signedOut'; me: null }
  /** The password was right, but the code from the authenticator app is still missing. */
  | { status: 'needsCode'; me: null }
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

/** Someone from the team who has entered the code from the authenticator app. */
export const isInTeam = (me: Me) => isStaff(me.roles) && me.twoStep

/** The parts of the website that are closed for this person. The team can still open them. */
export function useClosed(): Part[] {
  const me = useMe()
  const { data } = usePlatform()
  return isInTeam(me) ? [] : (data?.closed ?? [])
}

/** Where to go after signing in. Only paths inside this site are allowed. */
export function safeNext(value: string | null) {
  return value && /^\/(app|teach|admin)(\/|$|\?)/.test(value) ? value : '/app'
}
