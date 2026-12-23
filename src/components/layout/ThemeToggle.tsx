import { Moon, Sun } from 'lucide-react'
import { setTheme, useTheme } from '@/lib/theme'

/** Dark is the normal look. Light helps in bright daylight. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const dark = useTheme() === 'dark'
  const Icon = dark ? Sun : Moon
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? 'Use light colours' : 'Use dark colours'}
      title={dark ? 'Use light colours' : 'Use dark colours'}
      className={`grid size-11 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-heading ${className}`}
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}
