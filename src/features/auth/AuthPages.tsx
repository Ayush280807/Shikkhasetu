import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { PageLoading } from '@/app/PageLoading'
import { Head } from '@/components/Head'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, Loading, Notice } from '@/components/ui/feedback'
import { Choice, PasswordField, TextField } from '@/components/ui/fields'
import { UserError } from '@/lib/data'
import { useEntrance } from '@/lib/entrance'
import { usePlatform } from '@/lib/platform'
import { db, isConfigured } from '@/lib/supabase'
import { safeNext, useAuth } from './auth'
import { passwordRule, requireGoodPassword } from './password'
import { signOut } from './session'
import { CodeForm } from './TwoStep'

const messages: Record<string, string> = {
  invalid_credentials: 'That email and password do not match. Check them, or reset your password.',
  email_not_confirmed: 'Confirm your email first. Open the link we sent when you registered.',
  user_already_exists: 'There is already an account with this email. Log in instead.',
  weak_password: `Choose a stronger password. ${passwordRule}`,
  email_address_not_authorized:
    'The website cannot send emails to this address yet, so it cannot be registered right now. Please try again later.',
  email_address_invalid: 'This email address does not look right. Check it and try again.',
  same_password: 'Choose a password that is different from your current one.',
  over_email_send_rate_limit: 'Too many emails were requested. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
  signup_disabled: 'New registrations are paused right now.',
  unexpected_failure: 'Your account could not be created right now. Please try again later.',
  provider_disabled: 'Google sign-in is not switched on yet. Use your email instead.',
  validation_failed: 'Check the email address and password.',
}
function check(error: { code?: string; message: string } | null) {
  if (!error) return
  const text = messages[error.code ?? '']
  throw new UserError(text ?? 'That did not work. Check your connection and try again.', error.code)
}
const readForm = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault()
  return Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
}
const quietLink = 'text-link'

/** The heads of the pages that search engines may list. The others stay out of the results. */
const loginPage = {
  title: 'Log in',
  description:
    'Log in to ShikkhaSetu to ask the AI tutor, practise for your exams and see your progress.',
}
const registerPage = {
  title: 'Create your account',
  description:
    'Create a free ShikkhaSetu account: ask an AI tutor in Bengali, Hindi or English, practise your college subjects and see your progress. For people aged 18 or over.',
}

function AuthPage({
  title,
  description,
  intro,
  children,
}: {
  title: string
  description?: string
  intro?: ReactNode
  children: ReactNode
}) {
  const entrance = useEntrance()
  return (
    // The lamp of the home page, shining on the form.
    <div className="bg-[radial-gradient(46rem_30rem_at_50%_-6rem,rgb(242_184_75/0.17),transparent)]">
      <Head title={title} description={description} hidden={!description} />
      <div className={`mx-auto w-full max-w-md ${entrance} px-4 pt-12 pb-20 sm:pt-20 sm:pb-28`}>
        <h1 className="text-center text-4xl font-extrabold">{title}</h1>
        {intro && <div className="mt-3 text-center text-pretty text-muted">{intro}</div>}
        <div className="mt-8 rounded-2xl border border-line bg-surface p-5 shadow-float sm:p-8">
          {isConfigured ? children : <NotOpenYet />}
        </div>
      </div>
    </div>
  )
}

function NotOpenYet() {
  return (
    <>
      <Notice tone="warning">
        Accounts are not open yet. The sign-in service still has to be connected to this website.
      </Notice>
      <ButtonLink to="/" variant="secondary" className="mt-5 w-full">
        Back to the home page
      </ButtonLink>
    </>
  )
}

/** Shown only when Google sign-in has been switched on in Supabase, so it always works. */
function GoogleButton() {
  const enabled = useQuery({
    queryKey: ['google-sign-in'],
    staleTime: Infinity,
    queryFn: async () => {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '' },
      })
      const settings = (await response.json()) as { external?: { google?: boolean } }
      return settings.external?.google === true
    },
  })
  const google = useMutation({
    mutationFn: async () =>
      check(
        (
          await db().auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: `${window.location.origin}/login` },
          })
        ).error,
      ),
  })
  if (!enabled.data) return null
  return (
    <div className="grid gap-4">
      <ActionError error={google.error} />
      <Button
        variant="secondary"
        className="w-full"
        busy={google.isPending}
        onClick={() => google.mutate()}
      >
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.3h6a5.1 5.1 0 0 1-2.2 3.3v2.8h3.6c2.1-1.9 3.2-4.8 3.2-8.2z"
          />
          <path
            fill="#34A853"
            d="M12 23c3 0 5.5-1 7.3-2.6l-3.6-2.8c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.6H2.2v2.9A11 11 0 0 0 12 23z"
          />
          <path fill="#FBBC05" d="M5.8 14.1a6.6 6.6 0 0 1 0-4.2V7H2.2a11 11 0 0 0 0 9.9l3.6-2.8z" />
          <path
            fill="#EA4335"
            d="M12 5.4c1.6 0 3.1.6 4.2 1.6L19.4 3.9A11 11 0 0 0 2.2 7l3.6 2.9C6.7 7.3 9.1 5.4 12 5.4z"
          />
        </svg>
        Continue with Google
      </Button>
      <p className="flex items-center gap-3 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        or use your email
      </p>
    </div>
  )
}

/** People who are already signed in do not need these pages. */
function useSignedInRedirect(page: { title: string; description: string }) {
  const auth = useAuth()
  const [params] = useSearchParams()
  if (auth.status === 'loading')
    return (
      <AuthPage {...page}>
        <Loading />
      </AuthPage>
    )
  if (auth.status === 'signedIn') return <Navigate to={safeNext(params.get('next'))} replace />
  return null
}

export function LoginPage() {
  const [params] = useSearchParams()
  const login = useMutation({
    mutationFn: async ({ email, password }: Record<string, string>) =>
      check(
        (await db().auth.signInWithPassword({ email: email!.trim(), password: password! })).error,
      ),
  })
  const redirect = useSignedInRedirect(loginPage)
  const needsCode = useAuth().status === 'needsCode'
  if (redirect) return redirect
  if (needsCode) return <CodePage />
  return (
    <AuthPage
      {...loginPage}
      intro={
        <>
          New here?{' '}
          <Link to="/register" className={quietLink}>
            Create an account
          </Link>
        </>
      }
    >
      <GoogleButton />
      <form className="mt-4 grid gap-4" onSubmit={(event) => login.mutate(readForm(event))}>
        {params.has('error_description') && !login.error && (
          <Notice tone="error">Sign-in was not completed. Please try again.</Notice>
        )}
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <PasswordField label="Password" name="password" autoComplete="current-password" required />
        <ActionError error={login.error} />
        <Button type="submit" busy={login.isPending}>
          Log in
        </Button>
        <Link to="/forgot-password" className={`${quietLink} justify-self-center py-2`}>
          Forgot your password?
        </Link>
      </form>
    </AuthPage>
  )
}

/** The second step, for accounts that use an authenticator app. */
function CodePage() {
  return (
    <AuthPage
      title="Enter your code"
      intro="Open your authenticator app and type the six digits it shows for ShikkhaSetu."
    >
      <CodeForm />
    </AuthPage>
  )
}

export function RegisterPage() {
  const register = useMutation({
    mutationFn: async ({ name, email, password }: Record<string, string>) => {
      await requireGoodPassword(password!)
      const { data, error } = await db().auth.signUp({
        email: email!.trim(),
        password: password!,
        options: {
          data: { full_name: name!.trim() },
          emailRedirectTo: `${window.location.origin}/login`,
        },
      })
      check(error)
      return { needsEmail: !data.session, email: email! }
    },
  })
  const platform = usePlatform()
  const redirect = useSignedInRedirect(registerPage)
  if (redirect) return redirect
  if (platform.data && (platform.data.maintenance || !platform.data.signups_open)) {
    return (
      <AuthPage {...registerPage}>
        <Notice tone="warning">
          {platform.data.maintenance
            ? `ShikkhaSetu is closed for a while, so nobody can register right now. ${platform.data.maintenance_note}`
            : 'New registrations are paused right now. If you already have an account, you can still log in.'}
        </Notice>
        <ButtonLink to="/login" className="mt-5 w-full">
          Go to log in
        </ButtonLink>
      </AuthPage>
    )
  }
  if (register.data?.needsEmail) {
    return (
      <AuthPage title="Check your email">
        <p>
          We sent a link to <strong className="break-all">{register.data.email}</strong>. Open it to
          confirm your address, then log in. If it does not arrive, look in your spam folder.
        </p>
        <ButtonLink to="/login" className="mt-5 w-full">
          Go to log in
        </ButtonLink>
      </AuthPage>
    )
  }
  return (
    <AuthPage
      {...registerPage}
      intro={
        <>
          Already registered?{' '}
          <Link to="/login" className={quietLink}>
            Log in
          </Link>
        </>
      }
    >
      <GoogleButton />
      <form className="mt-4 grid gap-4" onSubmit={(event) => register.mutate(readForm(event))}>
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
        />
        <TextField label="Email" name="email" type="email" autoComplete="email" required />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={72}
          hint={passwordRule}
        />
        <Choice name="confirmed" required>
          I am 18 or over, and I accept the{' '}
          <Link to="/terms" className={quietLink}>
            terms
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className={quietLink}>
            privacy policy
          </Link>
          .
        </Choice>
        <ActionError error={register.error} />
        <Button type="submit" busy={register.isPending}>
          Create account
        </Button>
      </form>
    </AuthPage>
  )
}

export function ForgotPasswordPage() {
  const send = useMutation({
    mutationFn: async ({ email }: Record<string, string>) =>
      check(
        (
          await db().auth.resetPasswordForEmail(email!.trim(), {
            redirectTo: `${window.location.origin}/reset-password`,
          })
        ).error,
      ),
  })
  return (
    <AuthPage title="Reset your password" intro="We will email you a link to choose a new one.">
      {send.isSuccess ? (
        // The same message either way, so nobody can test which emails have accounts.
        <Notice tone="success">
          If that email has an account, a reset link is on its way. Open it on this device.
        </Notice>
      ) : (
        <form className="grid gap-4" onSubmit={(event) => send.mutate(readForm(event))}>
          <TextField label="Email" name="email" type="email" autoComplete="email" required />
          <ActionError error={send.error} />
          <Button type="submit" busy={send.isPending}>
            Send reset link
          </Button>
        </form>
      )}
      <Link to="/login" className={`${quietLink} mt-4 inline-block py-2`}>
        Back to log in
      </Link>
    </AuthPage>
  )
}

/** Opened from the emailed link, which signs the person in for this one purpose. */
export function ResetPasswordPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [mismatch, setMismatch] = useState(false)
  const save = useMutation({
    mutationFn: async (password: string) => {
      await requireGoodPassword(password)
      check((await db().auth.updateUser({ password })).error)
      // Someone who knew the old password may still be logged in somewhere.
      await signOut('others').catch(() => {
        throw new UserError(
          'Your password was changed, but your other devices are still logged in. Open Settings and privacy and use “Log out on all devices”.',
        )
      })
    },
    onSuccess: () => navigate('/app', { replace: true }),
  })
  if (auth.status === 'loading') return <PageLoading />
  if (auth.status === 'needsCode') return <CodePage />
  return (
    <AuthPage title="Choose a new password">
      {auth.status === 'signedOut' ? (
        <>
          <Notice tone="warning">This link has expired or was already used.</Notice>
          <ButtonLink to="/forgot-password" className="mt-5 w-full">
            Send a new link
          </ButtonLink>
        </>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            const { password, again } = readForm(event)
            setMismatch(password !== again)
            if (password === again) save.mutate(password!)
          }}
        >
          <PasswordField
            label="New password"
            name="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={72}
            hint={passwordRule}
          />
          <PasswordField
            label="New password again"
            name="again"
            autoComplete="new-password"
            required
          />
          {mismatch && <Notice tone="error">The two passwords are different.</Notice>}
          <ActionError error={save.error} />
          <Button type="submit" busy={save.isPending}>
            Save password
          </Button>
        </form>
      )}
    </AuthPage>
  )
}
