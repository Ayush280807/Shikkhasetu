const looks = {
  primary:
    'bg-action text-on-action shadow-lamp hover:bg-action-hover disabled:shadow-none disabled:hover:bg-action',
  secondary: 'border border-edge bg-surface text-heading hover:border-accent hover:bg-raised',
  quiet: 'text-accent hover:bg-raised',
  danger: 'border border-danger/50 bg-surface text-danger hover:border-danger hover:bg-danger-soft',
}
export type ButtonLook = keyof typeof looks
export type ButtonSize = 'normal' | 'small'

/** The look shared by buttons and by links that look like buttons. */
export const buttonStyle = (look: ButtonLook = 'primary', size: ButtonSize = 'normal') =>
  `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100 ${size === 'small' ? 'min-h-11 px-3.5 sm:min-h-10' : 'min-h-12 px-5'} ${looks[look]}`
