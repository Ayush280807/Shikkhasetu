import { ExternalLink } from 'lucide-react'

/** A link to another website. It opens beside this one, and says so. */
export const Outside = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
    {children}
    <ExternalLink aria-hidden="true" className="ml-1.5 inline size-3.5" />
    <span className="sr-only"> (opens another website)</span>
  </a>
)
