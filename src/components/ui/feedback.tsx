import type { UseQueryResult } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { signOut } from '@/features/auth/session'
import { useEntrance } from '@/lib/entrance'
import { Button } from './Button'

const notices = {
  info: { icon: Info, style: 'bg-accent-soft text-heading', mark: 'text-accent' },
  success: { icon: CircleCheck, style: 'bg-accent-soft text-heading', mark: 'text-accent' },
  warning: { icon: CircleAlert, style: 'bg-sun-soft text-heading', mark: 'text-sun-ink' },
  error: { icon: CircleAlert, style: 'bg-danger-soft text-danger', mark: 'text-danger' },
}

export function Notice({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: keyof typeof notices
  children: ReactNode
  className?: string
}) {
  const { icon: Icon, style, mark } = notices[tone]
  const entrance = useEntrance()
  // An answer to something the person did may always draw the eye.
  const isAnswer = tone === 'error' || tone === 'success'
  return (
    <div
      role={tone === 'error' ? 'alert' : tone === 'success' ? 'status' : undefined}
      className={`flex gap-3 rounded-lg px-4 py-3 ${isAnswer ? 'animate-settle' : entrance} ${style} ${className}`}
    >
      <Icon aria-hidden="true" className={`mt-0.5 size-5 shrink-0 ${mark}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Nobody did anything wrong: there is only a limit, or the AI has to rest for a while. */
const isPatience = (error: Error) =>
  /^(busy|minute|day|month|failures|disabled|paused|budget|not_connected|ai_failed)$/.test(
    (error as { code?: string }).code ?? '',
  )

/** Shows why an action failed. Renders nothing while there is no error. */
export function ActionError({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <Notice tone={isPatience(error) ? 'warning' : 'error'}>
      {error.message}
      {/* Actions that cannot be undone ask for a recent login. */}
      {(error as { code?: string }).code === 'sign_in_again' && (
        <Button variant="secondary" size="small" className="mt-3" onClick={() => void signOut()}>
          Log out now
        </Button>
      )}
    </Notice>
  )
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" data-loading className="grid gap-3 py-2">
      <span className="sr-only">{label}</span>
      {['w-2/5', 'w-full', 'w-4/5'].map((width) => (
        <span key={width} className={`h-5 shimmer rounded-md ${width}`} />
      ))}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-edge/60 px-5 py-10 text-center">
      <p className="font-display text-lg font-bold text-heading">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-muted">{children}</div>}
    </div>
  )
}

/** Shows the loading and error states of a request, and its data once it has arrived. */
export function Loaded<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) {
    return (
      <Notice tone={isPatience(query.error) ? 'warning' : 'error'}>
        <p>{query.error.message}</p>
        <Button variant="secondary" size="small" className="mt-3" onClick={() => query.refetch()}>
          Try again
        </Button>
      </Notice>
    )
  }
  return <Loading />
}

/** A button that asks "are you sure?" before doing something that cannot be undone. */
export function ConfirmButton({
  label,
  title,
  children,
  confirm,
  onConfirm,
  busy,
  size = 'small',
  variant = 'danger',
}: {
  label: string
  title: string
  children: ReactNode
  confirm: string
  onConfirm: () => void
  busy?: boolean
  size?: 'normal' | 'small'
  /** Red is for actions that remove something. */
  variant?: 'danger' | 'primary' | 'secondary'
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <Button variant={variant} size={size} busy={busy} onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog
        ref={dialog}
        aria-label={title}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-6 shadow-float"
      >
        <h2 className="text-xl font-bold">{title}</h2>
        <div className="mt-2 text-muted">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" size="small" onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            size="small"
            onClick={() => {
              dialog.current?.close()
              onConfirm()
            }}
          >
            {confirm}
          </Button>
        </div>
      </dialog>
    </>
  )
}
