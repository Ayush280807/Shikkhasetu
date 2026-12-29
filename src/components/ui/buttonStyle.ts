const looks = {
  primary:
    'bg-action text-on-action shadow-lamp hover:bg-action-hover not-disabled:active:translate-y-1 not-disabled:active:shadow-none disabled:shadow-none disabled:hover:bg-action',
  secondary:
    'border-2 border-edge text-heading hover:border-heading hover:bg-heading hover:text-canvas',
  quiet: 'text-accent hover:bg-raised',
  danger: 'border-2 border-danger/60 text-danger hover:border-danger hover:bg-danger-soft',
}
export type ButtonLook = keyof typeof looks
export type ButtonSize = 'normal' | 'small'

/** The look shared by buttons and by links that look like buttons. */
export const buttonStyle = (look: ButtonLook = 'primary', size: ButtonSize = 'normal') =>
  `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-bold transition duration-150 disabled:cursor-not-allowed disabled:opacity-55 ${size === 'small' ? 'min-h-11 px-3.5 sm:min-h-10' : 'min-h-12 px-5'} ${looks[look]}`
