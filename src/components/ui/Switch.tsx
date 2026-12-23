import { type ReactNode, useId } from 'react'

/** Turns something on or off at once. The word next to it always says which of the two it is. */
export function Switch({
  label,
  note,
  checked,
  busy = false,
  disabled = false,
  onChange,
}: {
  label: string
  note?: ReactNode
  checked: boolean
  busy?: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        <p id={id} className="font-semibold text-heading">
          {label}
        </p>
        {note && (
          <p id={`${id}-note`} className="text-sm text-muted">
            {note}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={note ? `${id}-note` : undefined}
        aria-busy={busy || undefined}
        disabled={busy || disabled}
        onClick={() => onChange(!checked)}
        className="group flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-1 disabled:cursor-default disabled:opacity-60"
      >
        <span className="w-7 text-right text-sm font-semibold text-muted group-aria-checked:text-heading">
          {checked ? 'On' : 'Off'}
        </span>
        <span className="flex h-7 w-12 items-center rounded-full border border-edge bg-well px-0.75 transition-colors group-hover:border-muted group-aria-checked:border-accent group-aria-checked:bg-accent">
          <span className="size-5 rounded-full bg-muted transition-transform duration-200 group-aria-checked:translate-x-5 group-aria-checked:bg-canvas" />
        </span>
      </button>
    </div>
  )
}
