import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { PageLoading } from '@/app/PageLoading'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Notice } from '@/components/ui/feedback'
import { usePlatform } from '@/lib/platform'
import { covers, isInTeam, isStaff, type Role, useAuth } from './auth'
import { signOut } from './session'
import { useStaff } from './staff'

const only: Partial<Record<Role, string>> = {
  teacher: 'approved teachers',
  reviewer: 'the ShikkhaSetu team',
  admin: 'administrators',
  owner: 'the owner of the platform',
}

/**
 * Sends people to the right place before showing a page. This is for convenience only:
 * the database refuses the data itself if someone gets past it.
 */
export function RequireUser({ role, onboarding = false }: { role?: Role; onboarding?: boolean }) {
  const auth = useAuth()
  const platform = usePlatform()
  const { pathname, search } = useLocation()

  if (auth.status === 'loading') return <PageLoading />
  // A paper that a student shares from the app opens for everyone.
  if (auth.status === 'signedOut' && pathname.startsWith('/app/important-questions'))
    return <Navigate to={pathname.slice('/app'.length) + search} replace />
  if (auth.status === 'signedOut' || auth.status === 'needsCode') {
    return (
      <>
        <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />
        <PageLoading />
      </>
    )
  }
  if (auth.status === 'error') {
    return (
      <Message isWholePage title="We could not load your account">
        <p>Check your connection and try again.</p>
        <Button className="mt-4" onClick={auth.retry}>
          Try again
        </Button>
      </Message>
    )
  }
  if (auth.me.status !== 'active') {
    return (
      <Message isWholePage title="Your account is suspended">
        <p>
          An administrator has paused this account. Use the contact page if you think this is a
          mistake.
        </p>
        <Button variant="secondary" className="mt-4" onClick={() => void signOut()}>
          Log out
        </Button>
      </Message>
    )
  }
  if (platform.isLoading) return <PageLoading />
  const isAdministration = /^\/admin(\/|$)/.test(pathname)
  // Behind /admin the server may still recognise the owner, who needs the code for it as well.
  if (platform.data?.maintenance && !isInTeam(auth.me) && !(isAdministration && auth.me.twoStep))
    return <Maintenance note={platform.data.maintenance_note} />
  // The team may only manage the platform, so they do not need a study profile.
  const ready = auth.me.onboarded || isStaff(auth.me.roles) || isAdministration
  if (!ready && !onboarding) return <Navigate to="/onboarding" replace />
  if (auth.me.onboarded && onboarding) return <Navigate to="/app" replace />
  if (role && !covers(auth.me.roles, role))
    return role === 'teacher' ? <NoAccess role={role} /> : <Door role={role} />
  if (role && role !== 'teacher' && !auth.me.twoStep) {
    return (
      <Message title="Protect your account first">
        <p>
          The administration can change other people’s access, so you need your password and a code
          from an authenticator app to open it. It takes about two minutes to set up.
        </p>
        <ButtonLink to="/app/settings#two-step" className="mt-4">
          Set up two-step verification
        </ButtonLink>
      </Message>
    )
  }
  return <Outlet />
}

/** Shown to everyone except the team. When it is over, the page that was asked for opens by itself. */
function Maintenance({ note }: { note: string }) {
  const queries = useQueryClient()
  // Everything loaded in the meantime is empty, even the roles of this person.
  useEffect(() => () => void queries.invalidateQueries(), [queries])
  return (
    <Message isWholePage title="ShikkhaSetu is closed for a while">
      <p>{note || 'We are working on the website.'}</p>
      <p className="mt-2">
        Everything you saved is still there. This page opens by itself when we are ready.
      </p>
      <Button variant="secondary" className="mt-4" onClick={() => void signOut()}>
        Log out
      </Button>
    </Message>
  )
}

const NoAccess = ({ role }: { role: Role }) => (
  <Message title="You do not have access to this page">
    <p>This page is only for {only[role]}.</p>
  </Message>
)

/** The person may be the owner who has not opened the administration before, so the server decides. */
function Door({ role }: { role: Role }) {
  const queries = useQueryClient()
  const staff = useStaff()
  const isNew = staff.data?.is_owner ?? false
  useEffect(() => {
    if (isNew) void queries.invalidateQueries({ queryKey: ['me'] })
  }, [isNew, queries])
  return staff.isPending || isNew ? <PageLoading /> : <NoAccess role={role} />
}

function Message({
  title,
  isWholePage = false,
  children,
}: {
  title: string
  /** Without the menu around it, this is the main part of the page. */
  isWholePage?: boolean
  children: React.ReactNode
}) {
  const Tag = isWholePage ? 'main' : 'div'
  return (
    <Tag className="mx-auto max-w-xl px-4 py-16">
      <h1 className="mb-5 text-3xl font-bold">{title}</h1>
      <Notice tone="warning">{children}</Notice>
    </Tag>
  )
}
