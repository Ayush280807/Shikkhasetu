/**
 * Finds the notices on the page or in the feed of a university. Everything found here is only text
 * from a foreign website: it is cleaned, shortened and never run or followed by the server.
 */
import { isPublicName } from './web.ts'

export type Notice = {
  title: string
  url: string
  document_url: string | null
  published_on: string | null
  description: string
  category: string
}

// Reading a page ------------------------------------------------------------------------

/** What stands in these is not shown as words of the page. */
const SILENT = new Set(
  'script style noscript template svg textarea select iframe object title'.split(' '),
)
type Piece = { text: string } | { tag: string; isEnd: boolean; attributes: string }

/** Where a tag ends. A ">" inside of a quoted value does not count. */
function tagEnd(html: string, from: number) {
  let isValue = false
  for (let at = from; at < html.length; at++) {
    const sign = html[at]!
    if (sign === '>') return at
    if (isValue && (sign === '"' || sign === "'")) {
      const close = html.indexOf(sign, at + 1)
      if (close < 0) return html.indexOf('>', at)
      at = close
      isValue = false
    } else if (sign === '=') isValue = true
    else if (sign.trim()) isValue = false
  }
  return -1
}

/**
 * Reads a page once from its beginning to its end. The work grows only with the length of the
 * page, so no page can keep the server busy, however it is written.
 */
function* scan(html: string): Generator<Piece> {
  const tags = /<(\/?)([a-z][\w-]*)/iy
  let at = 0
  while (at < html.length) {
    const start = html.indexOf('<', at)
    if (start !== at) yield { text: html.slice(at, start < 0 ? undefined : start) }
    if (start < 0) return
    if (html.startsWith('<!--', start)) {
      const end = html.indexOf('-->', start + 4)
      if (end < 0) return
      at = end + 3
      continue
    }
    tags.lastIndex = start
    const [all, slash, name] = tags.exec(html) ?? []
    if (!all) {
      // The type of the document, an instruction, or only a "smaller than".
      const isTag = /[!?/]/.test(html[start + 1] ?? '')
      const end = isTag ? html.indexOf('>', start) : start
      if (end < 0) return
      if (!isTag) yield { text: '<' }
      at = end + 1
      continue
    }
    const end = tagEnd(html, start + all.length)
    if (end < 0) return
    const tag = name!.toLowerCase()
    const attributes = html.slice(start + all.length, end)
    at = end + 1
    if (slash || !SILENT.has(tag)) yield { tag, isEnd: Boolean(slash), attributes }
    else if (tag === 'script' || !attributes.endsWith('/')) {
      const close = new RegExp(`</${tag}\\b`, 'gi')
      close.lastIndex = at
      const found = close.exec(html)
      if (!found) return
      at = found.index
    }
  }
}

const names: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  rarr: '→',
  raquo: '»',
  laquo: '«',
  bull: '•',
  middot: '·',
}
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, code: string) => {
    if (!code.startsWith('#')) return names[code.toLowerCase()] ?? all
    const number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1))
    return number > 31 && number < 0x110000 ? String.fromCodePoint(number) : ' '
  })
const clean = (text: string) =>
  decode(text)
    .replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ')
    .trim()

/** These tags can stand in the middle of a word. All others separate two words. */
const INSIDE = new Set('b strong i em u sup sub font small mark wbr'.split(' '))
/** These separate words, but not two cells or paragraphs. */
const INLINE = new Set('a span br img label time abbr cite code'.split(' '))
/** The visible words of a piece of a page. */
export function plain(html: string) {
  const words: string[] = []
  for (const piece of scan(html)) {
    if ('text' in piece) words.push(piece.text)
    else if (!INSIDE.has(piece.tag)) words.push(' ')
  }
  return clean(words.join(''))
}
/** The words of the main part of a page, or all words when it does not mark a main part. */
export function mainText(html: string) {
  const words: string[] = []
  let depth = 0
  for (const piece of scan(html)) {
    if ('text' in piece) {
      if (depth) words.push(piece.text)
      continue
    }
    if (piece.tag === 'main' || piece.tag === 'article')
      depth = Math.max(depth + (piece.isEnd ? -1 : 1), 0)
    if (!INSIDE.has(piece.tag)) words.push(' ')
  }
  return clean(words.join('')) || plain(html)
}

// Dates ---------------------------------------------------------------------------------

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
const month = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
const patterns: [RegExp, (m: RegExpExecArray) => [year: string, month: string, day: string]][] = [
  [/\b(20\d\d)[-/](\d{1,2})[-/](\d{1,2})\b/, (m) => [m[1]!, m[2]!, m[3]!]],
  // In India the day comes first.
  [/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(20\d\d)\b/, (m) => [m[3]!, m[2]!, m[1]!]],
  [
    new RegExp(String.raw`\b(\d{1,2})\s?(?:st|nd|rd|th)?[\s,.-]+${month}[\s,.-]+(20\d\d)\b`, 'i'),
    (m) => [m[3]!, m[2]!, m[1]!],
  ],
  [
    new RegExp(String.raw`\b${month}[\s.-]+(\d{1,2})\s?(?:st|nd|rd|th)?[\s,.-]+(20\d\d)\b`, 'i'),
    (m) => [m[3]!, m[1]!, m[2]!],
  ],
]
/** The first complete date in a text that can be the day of a notice. */
export function findDate(text: string, today = new Date()): string | null {
  const digits = text.slice(0, 2000).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
  let best: { at: number; date: string } | null = null
  for (const [pattern, read] of patterns) {
    const found = pattern.exec(digits)
    if (!found || (best && best.at <= found.index)) continue
    const [year, name, day] = read(found)
    const number = Number(name) || months.indexOf(name.slice(0, 3).toLowerCase()) + 1
    const date = new Date(Date.UTC(Number(year), number - 1, Number(day)))
    // The 31st of February does not exist, and a notice does not come from the future.
    if (date.getUTCMonth() !== number - 1 || date.getTime() > today.getTime() + 86_400_000) continue
    best = { at: found.index, date: date.toISOString().slice(0, 10) }
  }
  return best?.date ?? null
}

// Kinds of notices ----------------------------------------------------------------------

const kinds: [category: string, words: RegExp][] = [
  ['admit_card', /admit card|hall ticket|অ্যাডমিট/i],
  [
    'form_fill_up',
    /form[\s-]*fill|fill(ing)?[\s-]*up|enrol?ment form|exam(ination)? form|ফর্ম.{0,4}(ফিল|পূরণ)/i,
  ],
  [
    'revaluation',
    /re-?evaluation|re-?valuation|scrutiny|re-?view|re-?examin|recheck|\bPPR\b|\bPPS\b/i,
  ],
  ['backlog', /backlog|supplementary|arrear|casual candidate|special exam/i],
  ['counselling', /counsell?ing|seat allot/i],
  ['scholarship', /scholar|fellowship|stipend|freeship|বৃত্তি/i],
  ['result', /result|marksheet|mark sheet|grade card|merit list|ফলাফল|ফল প্রকাশ/i],
  ['calendar', /academic calendar|almanac/i],
  ['syllabus', /syllabus|syllabi|curricul|regulation|পাঠ্যক্রম|সিলেবাস/i],
  [
    'exam_schedule',
    /(exam|test|practical|viva|theory).{0,60}(schedule|routine|time ?table|programme|date)|(schedule|routine|time ?table|programme).{0,60}(exam|test|practical|viva)|পরীক্ষা.{0,20}(সূচি|রুটিন)/i,
  ],
  ['registration', /registration|migration/i],
  ['admission', /admission|prospectus|entrance|ভর্তি/i],
  ['exam_notice', /exam|semester|viva|practical|question paper|পরীক্ষা/i],
  ['holiday', /holiday|vacation|remain closed|puja|ছুটি|অবকাশ/i],
]
export const guessCategory = (text: string) =>
  kinds.find(([, words]) => words.test(text))?.[0] ?? 'circular'

// Links ---------------------------------------------------------------------------------

/** Only addresses that a browser can open and that do not lead into a private network. */
function address(href: string, base: string) {
  let url: URL
  try {
    url = new URL(decode(href).trim(), base)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol) || !isPublicName(url.hostname) || url.username) return null
  url.hash = ''
  for (const key of [...url.searchParams.keys()])
    if (key.startsWith('utm_')) url.searchParams.delete(key)
  return url.href.length <= 1000 ? url : null
}
function attribute(attributes: string, name: string) {
  const [, double, single, bare] =
    new RegExp(`(?<![\\w-])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(
      attributes.slice(0, 5000),
    ) ?? []
  return double ?? single ?? bare ?? ''
}

/** From where to where something stands in the list of words. */
type Range = [from: number, to: number]
type Link = {
  url: URL
  hint: string
  own: Range
  /** The row, list entry or box that is about this link alone. */
  card: Range
  /** All links in that row. A second one often only says "Download". */
  row: Link[]
}
/** An open element. Without a list it holds too many links to be about one notice. */
type Box = { tag: string; from: number; size: number; links: Link[] | null; isHidden: boolean }

const VOID = new Set(
  'area base br col embed hr img input link meta param source track wbr'.split(' '),
)
const ROWS = new Set(['tr', 'li', 'article'])
/** Elements that also end where the next one of their kind begins, and what they stand in. */
const NEXT: Record<string, string[]> = {
  li: ['ul', 'ol'],
  tr: ['table'],
  td: ['tr', 'table'],
  th: ['tr', 'table'],
  dd: ['dl'],
  dt: ['dl'],
  p: ['div', 'td', 'li', 'article', 'section'],
  a: [],
}
const MOST_LINKS = 3000
const CARD_SIZE = 1000

function findLinks(html: string, base: string, withMenus: boolean) {
  const links: Link[] = []
  const words: string[] = []
  const open: Box[] = []
  let size = 0

  /** Ends the open elements from this place on. The outermost box about one link becomes its card. */
  function close(index: number) {
    while (open.length > index) {
      const box = open.pop()!
      const parent = open.at(-1)
      if (box.links?.length) {
        const range: Range = [box.from, words.length]
        if (box.tag === 'a') box.links[0]!.own = range
        const count = new Set(box.links.map((link) => link.url.href)).size
        if (size - box.size <= CARD_SIZE && (count === 1 || (count <= 4 && ROWS.has(box.tag))))
          for (const link of box.links) Object.assign(link, { card: range, row: box.links })
      }
      if (!parent?.links) continue
      const all = box.links && [...parent.links, ...box.links]
      parent.links = all && all.length <= 12 ? all : null
    }
  }

  for (const piece of scan(html)) {
    const isHidden = open.at(-1)?.isHidden ?? false
    if ('text' in piece) {
      if (isHidden) continue
      const text = piece.text.replace(/\s+/g, ' ')
      words.push(text)
      size += text.length - 1
      continue
    }
    const { tag, isEnd, attributes } = piece
    if (INLINE.has(tag)) words.push(' ')
    else if (!INSIDE.has(tag) && words.at(-1) !== '\n') words.push('\n')
    if (VOID.has(tag)) continue
    if (isEnd) {
      const index = open.findLastIndex((box) => box.tag === tag)
      if (index >= 0) close(index)
      continue
    }
    const outer = NEXT[tag]
    if (outer) {
      const index = open.findLastIndex((box) => box.tag === tag || outer.includes(box.tag))
      if (open[index]?.tag === tag) close(index)
    }
    // No real page is nested this deeply.
    if (open.length >= 200) continue
    const isMenu =
      !withMenus &&
      (tag === 'nav' ||
        ((tag === 'header' || tag === 'footer') &&
          !open.some((box) => box.tag === 'article' || box.tag === 'main')))
    const box: Box = { tag, from: words.length, size, links: [], isHidden: isHidden || isMenu }
    open.push(box)
    if (tag !== 'a' || isHidden) continue
    const url = address(attribute(attributes, 'href'), base)
    if (!url) continue
    const hint = clean(attribute(attributes, 'title'))
    const link: Link = { url, hint, own: [0, 0], card: [0, 0], row: [] }
    box.links = [link]
    if (links.push(link) >= MOST_LINKS) break
  }
  close(0)
  return { links, words }
}

/** Words of a link that say nothing about the notice. */
const EMPTY =
  /^(?:[^\p{L}\p{M}]|new|click|here|to|view|details?|see|read|full|message|more|all|download|pdf|file|open|link|the|of|for|size|kb|mb|no|sl|date|dated|published|on|ref|memo|notice|notifications?|circulars?|attachments?|documents?|orders?)*$/iu
const isTitle = (text: string) =>
  (text.match(/[\p{L}\p{M}]/gu)?.length ?? 0) >= 8 && !EMPTY.test(text)
/** Removes numbers, signs and words like "Download" from both ends of a title. */
function tidy(text: string) {
  let rest = text.slice(0, 1000)
  for (let before = ''; before !== rest;) {
    before = rest
    rest = rest
      .replace(/^(?:[\s–—•»|:.,-]|\d{1,4}[.)]\s|new!?\s)/i, '')
      .replace(/(?:[\s–—|:,-]|\s(?:click here|download|view|read more|new!?|pdf))$/i, '')
  }
  return rest
}

/** The cell or paragraph with the most words. The others hold numbers, days and "Download". */
function longest(text: string) {
  const count = (part: string) => part.match(/[\p{L}\p{M}]/gu)?.length ?? 0
  const parts = text.split('\n').map(clean)
  return tidy(parts.reduce((best, part) => (count(part) > count(best) ? part : best), ''))
}

/** Purchases and jobs at the university. They are official, but not news for students. */
const NOT_FOR_STUDENTS =
  /\b(e-?tenders?|tenders?|quotations?|auction|bids?|NIT|EOI|expression of interest|empanelment|walk[\s-]*in|recruitment|vacanc(y|ies)|[JS]RF|project (assistant|associate|fellow|scientist)|guest (teacher|faculty|lecturer)s?|(assistant|associate) professors?)\b/i

const DOCUMENT = /\.(pdf|docx?|xlsx?|jpe?g|png)$/i
const notice = (title: string, url: URL, published_on: string | null, description = '') => ({
  title: title.slice(0, 300),
  url: url.href,
  document_url: DOCUMENT.test(url.pathname) ? url.href : null,
  published_on,
  description: description.slice(0, 2000),
  category: guessCategory(`${title} ${description.slice(0, 300)}`),
})

/** All links of a page that can be notices. What is new among them is decided by comparing. */
export function readLinks(html: string, base: string): Notice[] {
  let { links, words } = findLinks(html, base, false)
  if (!links.length) ({ links, words } = findLinks(html, base, true))
  const text = ([from, to]: Range) => words.slice(from, to).join('')
  const read = (range: Range) => clean(text(range))
  const titles = new Map<Link, string>()
  for (const link of links) {
    const own = tidy(read(link.own))
    const hint = tidy(link.hint)
    const isShort = !isTitle(own) || /(…|\.\.\.)$/.test(own)
    const title = isShort && hint.length > own.length ? hint : own
    if (isTitle(title)) titles.set(link, title)
  }

  const found = new Map<string, Notice>()
  const documents = new Map<string, string>()
  const here = new URL(base)
  for (const link of links) {
    const { url } = link
    const isHere = url.pathname === here.pathname && url.search === here.search
    if ((isHere || url.pathname === '/') && (isHere || !url.search)) continue
    // A "Download" beside the title belongs to the same notice.
    const main = titles.has(link) ? undefined : link.row.find((other) => titles.has(other))
    if (main) {
      documents.set(main.url.href, url.href)
      continue
    }
    if (found.has(url.href)) continue
    const row = read(link.card)
    const title = titles.get(link) ?? longest(text(link.card))
    if (!isTitle(title) || NOT_FOR_STUDENTS.test(title)) continue
    // The day beside the title is the day of the notice. A day in the title can be another one.
    const date = findDate(row.replace(read(link.own), ' ')) ?? findDate(title)
    found.set(url.href, notice(title, url, date ?? findDate(url.pathname)))
  }
  for (const [url, file] of documents) {
    const entry = found.get(url)
    if (entry) entry.document_url ??= file
  }
  return [...found.values()]
}

/** The entries of an RSS or Atom feed. */
export function readFeed(xml: string, base: string): Notice[] {
  const list: Notice[] = []
  for (const part of xml.split(/<(?:item|entry)\b/i).slice(1, 101)) {
    const entry = part.slice(0, 50_000)
    const cell = (tag: string) => {
      const start = new RegExp(`<${tag}(?=[\\s>])`, 'i').exec(entry)
      const from = start ? entry.indexOf('>', start.index) + 1 : 0
      const end = from ? entry.slice(from).search(new RegExp(`</${tag}\\b`, 'i')) : -1
      if (end < 0) return ''
      const inner = entry.slice(from, from + end)
      return inner.replaceAll('<![CDATA[', '').replaceAll(']]>', '')
    }
    let href = plain(cell('link'))
    for (const piece of href ? [] : scan(entry)) {
      if (!('tag' in piece) || piece.tag !== 'link') continue
      if (/^(|alternate)$/i.test(attribute(piece.attributes, 'rel')))
        href ||= attribute(piece.attributes, 'href')
    }
    const url = address(href, base)
    // Feeds often hold a page inside of a text, so the words are taken out twice.
    const title = plain(plain(cell('title')))
    if (!href || !url || !title || NOT_FOR_STUDENTS.test(title)) continue
    const day = new Date(plain(cell('pubDate') || cell('published') || cell('updated')))
    const text = plain(plain(cell('description') || cell('summary')))
    const date = day.getTime() > 0 ? day.toISOString().slice(0, 10) : null
    const end = text.search(/The post .{0,300} appeared first on /i)
    list.push(notice(title, url, date, (end < 0 ? text : text.slice(0, end)).trim()))
  }
  return list
}
