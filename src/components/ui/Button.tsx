import { LoaderCircle } from 'lucide-react'
import type { ComponentProps } from 'react'
import { type ButtonLook, type ButtonSize, buttonStyle } from './buttonStyle'

/** A button for actions. While `busy` it shows a spinner and cannot be pressed twice. */
export function Button({
  variant,
  size,
  busy = false,
  className = '',
  children,
  type = 'button',
  disabled,
  ...rest
}: ComponentProps<'button'> & { variant?: ButtonLook; size?: ButtonSize; busy?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${buttonStyle(variant, size)} ${className}`}
      {...rest}
    >
      {busy && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
      {children}
    </button>
  )
}
