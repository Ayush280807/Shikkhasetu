import { Bell } from 'lucide-react'
import { Link } from 'react-router'
import { MOST_UNREAD, useUnread } from '@/features/news/news'

/** The way to the notifications, with the number of those that are still new. */
export function BellLink({ onOpen }: { onOpen: () => void }) {
  const count = useUnread().data ?? 0
  const text = count >= MOST_UNREAD ? `${MOST_UNREAD - 1}+` : String(count)
  return (
    <Link
      to="/app/notifications"
      onClick={onOpen}
      aria-label={count ? `Notifications, ${text} new` : 'Notifications'}
      className="relative grid size-11 place-items-center rounded-lg text-heading transition-colors hover:bg-raised"
    >
      <Bell aria-hidden="true" className="size-5.5" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-xs font-bold text-on-sun tabular-nums"
        >
          {text}
        </span>
      )}
    </Link>
  )
}
