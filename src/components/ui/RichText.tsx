import { type ComponentType, lazy, type ReactNode, Suspense } from 'react'

const Markdown = lazy(() => import('./Markdown'))
let Ready: ComponentType<{ children: string }> | null = null

/**
 * Loads the renderer before anything is drawn: in the build, and before React takes over a
 * finished page. Otherwise React would replace the finished text while it waits for the renderer.
 */
export const prepareRichText = async () => {
  Ready = (await import('./Markdown')).default
}

/** Everything that Markdown, maths or a link can start with. */
const SIGN =
  /[\\`*_~$<[|]|&[#\w]|:\/\/|www\.|mailto:|xmpp:|@| {2}\n|^(?:\t| {4}|\s*(?:[>#=+-]|\d+[.)](?:\s|$)))/im

/**
 * Most questions and answers are plain paragraphs, or one list. They are shown at once, exactly
 * as the renderer would show them. For everything else this returns null.
 */
export function plainText(text: string): ReactNode[] | null {
  const blocks = text
    .trimEnd()
    .replace(/^ {0,3}(?=\S)/, '')
    .split(/\n\s*\n/)
    .map((block) => block.split('\n'))
  const isList = (lines: string[]) => lines.every((line) => line.startsWith('- '))
  if (blocks.filter(isList).length > 1) return null

  const shown: ReactNode[] = []
  for (const lines of blocks) {
    const list = isList(lines)
    const parts = list ? lines.map((line) => line.slice(2)) : [lines.join('\n')]
    if (parts.some((part) => !part.trim() || SIGN.test(part))) return null
    shown.push(
      list ? (
        <ul key={shown.length}>
          {parts.map((part, i) => (
            <li key={i}>{part}</li>
          ))}
        </ul>
      ) : (
        <p key={shown.length}>{parts}</p>
      ),
    )
  }
  return shown
}

/** Markdown and maths. The renderer is large, so it is downloaded only when it is needed. */
export function RichText({ children, lang }: { children: string; lang?: string }) {
  const plain = plainText(children)
  return (
    <div lang={lang} className="min-w-0 break-words">
      {plain ? (
        <div className="prose-lesson">{plain}</div>
      ) : Ready ? (
        <Ready>{children}</Ready>
      ) : (
        <Suspense fallback={<p className="whitespace-pre-wrap">{children}</p>}>
          <Markdown>{children}</Markdown>
        </Suspense>
      )}
    </div>
  )
}
