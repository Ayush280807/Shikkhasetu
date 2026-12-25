import { queryOptions, useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Loaded, Notice } from '@/components/ui/feedback'
import { TextField } from '@/components/ui/fields'
import { Card } from '@/components/ui/Page'
import { UserError } from '@/lib/data'
import { db } from '@/lib/supabase'
import { signOut } from './session'
import { isStaff, useMe } from './auth'

const messages: Record<string, string> = {
  mfa_verification_failed:
    'That code is not right. Codes change every 30 seconds, so try the newest one.',
  mfa_challenge_expired: 'That took too long. Type the newest code.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
}
function check<T>({ data, error }: { data: T; error: { code?: string } | null }): NonNullable<T> {
  if (error || !data)
    throw new UserError(
      messages[error?.code ?? ''] ?? 'That did not work. Check your connection and try again.',
      error?.code,
    )
  return data
}

const verify = async (factorId: string, code: string) =>
  check(await db().auth.mfa.challengeAndVerify({ factorId, code: code.replace(/\s/g, '') }))

function CodeField() {
  return (
    <TextField
      label="Six-digit code"
      name="code"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9 ]{6,7}"
      title="The six digits from your authenticator app"
      required
    />
  )
}
const codeFrom = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault()
  return new FormData(event.currentTarget).get('code') as string
}

/** Asked after the password. The page moves on by itself once the code is accepted. */
export function CodeForm() {
  const submit = useMutation({
    mutationFn: async (code: string) => {
      const [factor] = check(await db().auth.mfa.listFactors()).totp
      if (!factor) throw new UserError('Log out and log in again.')
      await verify(factor.id, code)
    },
  })
  return (
    <form className="grid gap-4" onSubmit={(event) => submit.mutate(codeFrom(event))}>
      <CodeField />
      <ActionError error={submit.error} />
      <Button type="submit" busy={submit.isPending}>
        Continue
      </Button>
      <Button variant="quiet" onClick={() => void signOut()}>
        Use another account
      </Button>
    </form>
  )
}

/** The authenticator apps of an account. An account without one uses only its password. */
export const factorsQuery = (user: string) =>
  queryOptions({
    queryKey: ['two-step', user],
    queryFn: async () => check(await db().auth.mfa.listFactors()),
  })

type NewFactor = { id: string; totp: { qr_code: string; secret: string } }

/** Switches two-step verification on and off in the settings. */
export function TwoStepSettings() {
  const me = useMe()
  const [adding, setAdding] = useState<NewFactor | null>(null)
  const factors = useQuery(factorsQuery(me.id))
  const start = useMutation({
    mutationFn: async () => {
      // An earlier attempt that was never finished would block a new one.
      for (const old of check(await db().auth.mfa.listFactors()).all)
        if (old.status !== 'verified') check(await db().auth.mfa.unenroll({ factorId: old.id }))
      return check(
        await db().auth.mfa.enroll({
          factorType: 'totp',
          friendlyName: 'Authenticator app',
          issuer: 'ShikkhaSetu',
        }),
      ) as NewFactor
    },
    onSuccess: setAdding,
  })
  const finish = useMutation({
    mutationFn: (code: string) => verify(adding!.id, code),
    onSuccess: async () => {
      setAdding(null)
      await factors.refetch()
    },
  })
  const remove = useMutation({
    mutationFn: async (id: string) => {
      check(await db().auth.mfa.unenroll({ factorId: id }))
      // The current session still says "two steps". A fresh one is needed after this.
      await db().auth.refreshSession()
      await factors.refetch()
    },
  })
  return (
    <Card>
      <Loaded query={factors}>
        {({ totp: [active] }) =>
          active ? (
            <>
              <Notice tone="success">
                On. Logging in needs your password and a code from your authenticator app.
              </Notice>
              <div className="mt-4">
                <ConfirmButton
                  label="Turn off"
                  title="Turn off two-step verification?"
                  confirm="Turn off"
                  busy={remove.isPending}
                  onConfirm={() => remove.mutate(active.id)}
                >
                  Your password alone will be enough to log in.
                  {isStaff(me.roles) &&
                    ' You will not be able to open the admin area until you turn it on again.'}
                </ConfirmButton>
              </div>
            </>
          ) : adding ? (
            <div className="grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)]">
              <img
                src={adding.totp.qr_code}
                alt="QR code for your authenticator app"
                className="size-44 rounded-lg border border-line bg-surface p-2"
              />
              <div className="min-w-0">
                <ol className="list-decimal space-y-1.5 pl-5">
                  <li>
                    Open an authenticator app, such as Google Authenticator or Microsoft
                    Authenticator.
                  </li>
                  <li>
                    Scan the picture. On this same phone, choose “enter a setup key” and copy this
                    instead:{' '}
                    <code className="font-semibold break-all select-all">{adding.totp.secret}</code>
                  </li>
                  <li>Type the six digits the app shows.</li>
                </ol>
                <form
                  className="mt-4 grid gap-3"
                  onSubmit={(event) => finish.mutate(codeFrom(event))}
                >
                  <CodeField />
                  <ActionError error={finish.error} />
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" busy={finish.isPending}>
                      Turn on
                    </Button>
                    <Button variant="secondary" onClick={() => setAdding(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <>
              <p>
                Off. Turn this on to ask for a code from your phone as well as your password, so a
                stolen password is not enough to get in.
                {isStaff(me.roles) && ' You need it to open the admin area.'}
              </p>
              <Button className="mt-4" busy={start.isPending} onClick={() => start.mutate()}>
                Set up two-step verification
              </Button>
            </>
          )
        }
      </Loaded>
      <div className="mt-3 empty:hidden">
        <ActionError error={start.error ?? remove.error} />
      </div>
    </Card>
  )
}
