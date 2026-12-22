import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

const styles = {
  primary: 'bg-navy text-white hover:bg-navy-deep',
  secondary: 'border border-navy/30 bg-white text-navy hover:border-navy',
  quiet: 'text-teal-deep hover:bg-teal-soft',
  danger: 'border border-danger/40 bg-white text-danger hover:border-danger hover:bg-danger-soft',
}

/** A button for actions. While `busy` it shows a spinner and cannot be pressed twice. */
export function Button({
  variant = 'primary',
  size = 'normal',
  busy = false,
  className = '',
  children,
  type = 'button',
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof styles
  size?: 'normal' | 'small'
  busy?: boolean
}) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${size === 'small' ? 'min-h-11 px-3.5 sm:min-h-10' : 'min-h-12 px-5'} ${styles[variant]} ${className}`}
      {...rest}
    >
      {busy && <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />}
      {children}
    </button>
  )
}
