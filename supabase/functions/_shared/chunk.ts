/** Splits documents into overlapping pieces that are small enough to search and cite. */

export type Page = { page: number; content: string }
export type Chunk = { position: number; page: number; content: string }

const TARGET = 1200
const OVERLAP = 150

/** Removes extraction noise: broken words at line ends, repeated spaces and stray controls. */
export function cleanText(text: string) {
  return text
    .normalize('NFC')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Lines such as headers and footers that repeat on most pages of a longer document. */
function repeatedLines(pages: Page[]) {
  if (pages.length < 4) return new Set<string>()
  const seen = new Map<string, number>()
  for (const { content } of pages) {
    for (const line of new Set(
      content
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    )) {
      seen.set(line, (seen.get(line) ?? 0) + 1)
    }
  }
  return new Set([...seen].filter(([, count]) => count > pages.length * 0.6).map(([line]) => line))
}

/** Cuts at a paragraph, line or sentence end near the target size, or at a space. */
function cutPoint(text: string) {
  if (text.length <= TARGET) return text.length
  const part = text.slice(0, TARGET)
  for (const mark of ['\n\n', '\n', '। ', '. ', '; ', ' ']) {
    const at = part.lastIndexOf(mark)
    if (at > TARGET * 0.5) return at + mark.length
  }
  return TARGET
}

/** Each chunk stays inside one page, so its citation always points to the right page. */
export function chunkPages(pages: Page[]): Chunk[] {
  const cleaned = pages.map((p) => ({ page: p.page, content: cleanText(p.content) }))
  const noise = repeatedLines(cleaned)
  const chunks: Chunk[] = []
  for (const { page, content } of cleaned) {
    let rest = content
      .split('\n')
      .filter((line) => !noise.has(line.trim()))
      .join('\n')
      .trim()
    while (rest) {
      const cut = cutPoint(rest)
      const piece = rest.slice(0, cut).trim()
      if (piece.length >= 20) chunks.push({ position: chunks.length, page, content: piece })
      if (cut >= rest.length) break
      const back = rest.slice(0, cut - OVERLAP).lastIndexOf(' ')
      rest = rest.slice(Math.max(back, cut - OVERLAP * 2, 1)).trim()
    }
  }
  return chunks
}
