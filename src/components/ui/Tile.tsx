import type { LucideIcon } from 'lucide-react'

const tones = {
  teal: 'bg-accent-soft text-accent',
  sun: 'bg-sun-soft text-sun-ink',
  violet: 'bg-violet-soft text-violet',
  leaf: 'bg-leaf-soft text-leaf',
  rose: 'bg-rose-soft text-rose',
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
      className={`grid shrink-0 place-items-center ${size === 'large' ? 'size-13 rounded-2xl' : 'size-11 rounded-xl'} ${tones[tone]}`}
    >
      <Icon className={size === 'large' ? 'size-6.5' : 'size-5.5'} />
    </span>
  )
}
