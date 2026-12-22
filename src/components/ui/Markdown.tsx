import 'katex/dist/katex.min.css'
import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

/** AI models often write \( \) and \[ \] for maths, but the renderer needs dollar signs. */
export function normaliseMaths(text: string) {
  return text
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/\\\[([\s\S]*?)\\\]/g, (_, maths) => `\n$$\n${maths.trim()}\n$$\n`)
            .replace(/\\\(([\s\S]*?)\\\)/g, (_, maths) => `$${maths.trim()}$`),
    )
    .join('')
}

/**
 * Shows Markdown with maths and code. Raw HTML in the text is never turned into page
 * elements, and pictures are blocked because loading one could leak data to another site.
 */
export default function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-lesson">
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
            <div tabIndex={0} role="region" aria-label="Table" className="overflow-x-auto">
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
