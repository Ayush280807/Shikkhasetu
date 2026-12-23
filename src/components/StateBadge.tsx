import { Badge, type BadgeTone } from '@/components/ui/Badge'
import type { Verification } from '@/features/student/academics'

const states: Record<Verification, [text: string, tone: BadgeTone, meaning: string]> = {
  verified: ['Verified', 'navy', 'Checked against the official source.'],
  approved: ['Approved', 'navy', 'Checked by a teacher or administrator.'],
  imported: [
    'Waiting for review',
    'sun',
    'Taken from the source named here, and not reviewed yet.',
  ],
  unverified: ['Not verified', 'sun', 'Nobody has checked this yet.'],
  archived: ['Archived', 'outline', 'Out of date. Kept for its history.'],
}
export const stateMeaning = (state: Verification) => states[state][2]

/** How far a record has been checked. */
export function StateBadge({ state }: { state: Verification }) {
  const [text, tone] = states[state]
  return <Badge tone={tone}>{text}</Badge>
}
