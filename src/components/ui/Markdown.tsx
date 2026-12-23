import 'katex/dist/katex.min.css'
import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

/**
 * Rewrites everything between two markers. This looks for the markers one after the other,
 * because a pattern would search a long text again and again when the end marker is missing.
 */
function rewrite(text: string, open: string, close: string, change: (inside: string) => string) {
  let result = ''
  let from = 0
  while (true) {
    const start = text.indexOf(open, from)
    const end = start < 0 ? -1 : text.indexOf(close, start + open.length)
    if (end < 0) return result + text.slice(from)
    result += text.slice(from, start) + change(text.slice(start + open.length, end).trim())
    from = end + close.length
  }
}

/** AI models often write \( \) and \[ \] for maths, but the renderer needs dollar signs. */
export function normaliseMaths(text: string) {
  return text
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : rewrite(
            rewrite(part, '\\[', '\\]', (maths) => `\n$$\n${maths}\n$$\n`),
            '\\(',
            '\\)',
            (maths) => `$${maths}$`,
          ),
    )
    .join('')
}

/**
 * Shows Markdown with maths and code. Raw HTML in the text is never turned into page
 * elements, and pictures are blocked because loading one could leak data to another site.
 */
export default function Markdown({ children }: { children: string }) {
  return (
    // The mark tells the build and main.tsx that a finished page needs this renderer.
    <div className="prose-lesson" data-renderer="">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
        disallowedElements={['img']}
        components={{
          // The page already has its own h1 and h2, so headings inside text start lower.
          h1: 'h3',
          h2: 'h3',
          h3: 'h4',
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div tabIndex={0} role="region" aria-label="Table" className="relative overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => (
            <pre tabIndex={0} aria-label="Code">
              {children}
            </pre>
          ),
        }}
      >
        {normaliseMaths(children)}
      </ReactMarkdown>
    </div>
  )
}
