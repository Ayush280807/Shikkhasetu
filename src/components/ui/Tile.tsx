import type { LucideIcon } from 'lucide-react'

const tones = {
  teal: 'bg-accent text-canvas',
  sun: 'bg-sun text-on-sun',
  violet: 'bg-heading text-canvas',
  leaf: 'bg-river text-paper',
  rose: 'bg-brick text-paper',
}
export type Tone = keyof typeof tones

/** The symbol of a page or a task on its own colour. A name always stands beside it. */
export function Tile({
  icon: Icon,
  tone = 'teal',
  size = 'normal',
}: {
  icon: LucideIcon
  tone?: Tone
  size?: 'normal' | 'large'
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center ${size === 'large' ? 'size-13' : 'size-11'} ${tones[tone]}`}
    >
      <Icon className={size === 'large' ? 'size-6.5' : 'size-5.5'} />
    </span>
  )
}
