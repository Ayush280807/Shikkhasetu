import { useQuery } from '@tanstack/react-query'
import {
  Fingerprint,
  KeyRound,
  LockKeyhole,
  type LucideIcon,
  MonitorSmartphone,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Tile, type Tone } from '@/components/ui/Tile'
import { isSharedDevice } from '@/lib/loginStore'
import { factorsQuery } from './TwoStep'
import { isInTeam, useMe } from './auth'

/** What keeps the studies of this person private, and what they can still switch on. */
export function Protection() {
  const me = useMe()
  const isTeam = isInTeam(me)
  const factors = useQuery(factorsQuery(me.id))
  const hasTwoSteps = Boolean(factors.data?.totp.length)
  return (
    <ul className="grid overflow-hidden panel sm:grid-cols-2">
      <Point icon={LockKeyhole} tone="teal" title="Your studies are private">
        Other people on this website cannot open your conversations, pictures and practice. A
        teacher sees only the work for their class.{' '}
        <Link to="/privacy" className="text-link">
          Who sees what
        </Link>
      </Point>
      <Point icon={KeyRound} tone="violet" title="Your password is unreadable">
        Only a one-way, salted hash of it is stored. Nobody can turn that back into your password.
      </Point>
      <Point
        icon={Fingerprint}
        tone={hasTwoSteps ? 'leaf' : 'sun'}
        title={
          factors.data
            ? `Two-step verification is ${hasTwoSteps ? 'on' : 'off'}`
            : 'Two-step verification'
        }
      >
        {hasTwoSteps
          ? 'Your password alone is not enough to log in.'
          : 'Switch it on below, so that a stolen password is not enough to log in.'}
      </Point>
      <Point
        icon={MonitorSmartphone}
        tone="rose"
        title={
          isSharedDevice()
            ? 'This is a shared computer'
            : isTeam
              ? 'Logins of the team are short'
              : 'This device stays logged in'
        }
      >
        {isSharedDevice()
          ? 'Your login ends with this tab, or after 20 minutes without activity. Log out before you leave, to be sure.'
          : isTeam
            ? 'You can manage the platform, so you are logged out after 30 minutes without activity.'
            : 'It ends after 30 days without use. On a shared computer, untick “Keep me logged in” when you log in.'}
      </Point>
    </ul>
  )
}

function Point({
  icon,
  tone,
  title,
  children,
}: {
  icon: LucideIcon
  tone: Tone
  title: string
  children: ReactNode
}) {
  return (
    <li className="-mr-px -mb-px flex gap-4 border-r border-b border-line p-5">
      <Tile icon={icon} tone={tone} />
      <div className="min-w-0">
        <h3 className="font-sans text-base leading-snug font-semibold tracking-normal">{title}</h3>
        <p className="mt-1 text-sm text-muted">{children}</p>
      </div>
    </li>
  )
}
