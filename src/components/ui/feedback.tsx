import type { UseQueryResult } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { type ReactNode, useRef } from 'react'
import { Button } from './Button'

const notices = {
  info: { icon: Info, style: 'bg-teal-soft text-navy' },
  success: { icon: CircleCheck, style: 'bg-teal-soft text-navy' },
  warning: { icon: CircleAlert, style: 'bg-sun-soft text-ink' },
  error: { icon: CircleAlert, style: 'bg-danger-soft text-danger' },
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
  const { icon: Icon, style } = notices[tone]
  return (
    <div
      role={tone === 'error' ? 'alert' : tone === 'success' ? 'status' : undefined}
      className={`flex gap-3 rounded-lg px-4 py-3 ${style} ${className}`}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** Shows why an action failed. Renders nothing while there is no error. */
export function ActionError({ error }: { error: Error | null }) {
  return error ? <Notice tone="error">{error.message}</Notice> : null
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="grid gap-3 py-2">
      <span className="sr-only">{label}</span>
      {['w-2/5', 'w-full', 'w-4/5'].map((width) => (
        <span key={width} className={`h-5 animate-pulse rounded-md bg-line/70 ${width}`} />
      ))}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate/40 px-5 py-8 text-center">
      <p className="font-semibold text-navy">{title}</p>
      {children && <div className="mx-auto mt-1.5 max-w-md text-slate">{children}</div>}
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
      <Notice tone="error">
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
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-xl bg-white p-6 text-ink backdrop:bg-navy-deep/60"
      >
        <h2 className="text-xl font-bold">{title}</h2>
        <div className="mt-2 text-slate">{children}</div>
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
