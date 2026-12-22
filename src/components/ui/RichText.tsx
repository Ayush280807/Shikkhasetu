import { lazy, Suspense } from 'react'

const Markdown = lazy(() => import('./Markdown'))

/** Markdown and maths. The renderer is large, so it is downloaded only when it is needed. */
export function RichText({ children, lang }: { children: string; lang?: string }) {
  return (
    <div lang={lang} className="min-w-0 break-words">
      <Suspense fallback={<p className="whitespace-pre-wrap">{children}</p>}>
        <Markdown>{children}</Markdown>
      </Suspense>
    </div>
  )
}
