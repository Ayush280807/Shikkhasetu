import { Navigate, Outlet, useLocation } from 'react-router'
import { PageLoading } from '@/app/PageLoading'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Notice } from '@/components/ui/feedback'
import { type Role, useAuth } from './auth'
import { signOut } from './session'

/**
 * Sends people to the right place before showing a page. This is for convenience only:
 * the database refuses the data itself if someone gets past it.
 */
export function RequireUser({ role, onboarding = false }: { role?: Role; onboarding?: boolean }) {
  const auth = useAuth()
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
      <Message title="We could not load your account">
        <p>Check your connection and try again.</p>
        <Button className="mt-4" onClick={auth.retry}>
          Try again
        </Button>
      </Message>
    )
  }
  if (auth.me.status !== 'active') {
    return (
      <Message title="Your account is suspended">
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
  // Administrators may only manage the platform, so they do not need a study profile.
  const ready = auth.me.onboarded || auth.me.roles.includes('admin')
  if (!ready && !onboarding) return <Navigate to="/onboarding" replace />
  if (auth.me.onboarded && onboarding) return <Navigate to="/app" replace />
  if (role && !auth.me.roles.includes(role)) {
    return (
      <Message title="You do not have access to this page">
        <p>This area is only for {role === 'admin' ? 'administrators' : 'approved teachers'}.</p>
      </Message>
    )
  }
  if (role === 'admin' && !auth.me.twoStep) {
    return (
      <Message title="Protect your administrator account first">
        <p>
          Administrators can change other people’s access, so they must sign in with their password
          and a code from an authenticator app. It takes about two minutes to set up.
        </p>
        <ButtonLink to="/app/settings#two-step" className="mt-4">
          Set up two-step verification
        </ButtonLink>
      </Message>
    )
  }
  return <Outlet />
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="mb-5 text-3xl font-bold">{title}</h1>
      <Notice tone="warning">{children}</Notice>
    </div>
  )
}
