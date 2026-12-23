import type { Language } from '@/lib/format'

/** Turns an answer with Markdown and maths into sentences that a voice can read. */

export type Part = { text: string; language: Language }

/** Some voices stop in the middle of a longer text, so it is read in short parts. */
const LONGEST = 180

const onScreen: Record<Language, { code: string; formula: string }> = {
  en: { code: 'The code is on the screen.', formula: 'the formula on the screen' },
  bn: { code: 'কোডটা স্ক্রিনে দেখো।', formula: 'স্ক্রিনে দেওয়া সূত্রটা' },
  hi: { code: 'कोड स्क्रीन पर देखिए।', formula: 'स्क्रीन पर दिया गया सूत्र' },
}

// Maths is taught with English words in all three languages.
const commands: Record<string, string> = {
  times: 'times',
  cdot: 'times',
  div: 'divided by',
  pm: 'plus or minus',
  le: 'is at most',
  leq: 'is at most',
  ge: 'is at least',
  geq: 'is at least',
  ne: 'is not equal to',
  neq: 'is not equal to',
  approx: 'is about',
  equiv: 'is equivalent to',
  infty: 'infinity',
  sum: 'the sum',
  prod: 'the product',
  int: 'the integral',
  partial: 'd',
  to: 'to',
  rightarrow: 'to',
  Rightarrow: 'implies',
  implies: 'implies',
  iff: 'if and only if',
  in: 'in',
  notin: 'not in',
  cup: 'union',
  cap: 'intersection',
  subset: 'is a subset of',
  subseteq: 'is a subset of',
  emptyset: 'the empty set',
  forall: 'for all',
  exists: 'there exists',
  land: 'and',
  wedge: 'and',
  lor: 'or',
  vee: 'or',
  neg: 'not',
  lnot: 'not',
  ldots: 'and so on',
  cdots: 'and so on',
  dots: 'and so on',
  bmod: 'mod',
}
const signs: [RegExp, string][] = [
  [/<=|≤/g, ' is at most '],
  [/>=|≥/g, ' is at least '],
  [/=/g, ' equals '],
  [/</g, ' is less than '],
  [/>/g, ' is greater than '],
  [/\+/g, ' plus '],
  [/[-−]/g, ' minus '],
  [/×/g, ' times '],
  [/\//g, ' over '],
]
/** The way of writing changes nothing for the ear. */
const looks = /\\(?:left|right|big|Big|bigg|Bigg|displaystyle|limits|quad|qquad|[,;:! ])/g
const wrappers =
  /\\(?:text|textbf|textit|mathrm|mathbf|mathit|mathbb|mathcal|operatorname)\s*\{([^{}]*)\}/g

/** Reads simple formulas in words. Null for one that nobody could follow by ear. */
export function sayMaths(maths: string): string | null {
  if (maths.length > 160 || /\\begin|\\\\|&/.test(maths)) return null
  let text = maths.replace(looks, ' ').replace(wrappers, ' $1 ')
  // From the inside to the outside, so that a root inside a fraction works too.
  for (let depth = 0; depth < 4; depth++) {
    text = text
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, ' $1 over $2 ')
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, ' the root of $1 ')
      .replace(/\^\s*(?:\{2\}|2(?!\d))/g, ' squared ')
      .replace(/\^\s*(?:\{3\}|3(?!\d))/g, ' cubed ')
      .replace(/\^\s*(?:\{([^{}]*)\}|(\d+|\w))/g, ' to the power $1$2 ')
      .replace(/_\s*(?:\{([^{}]*)\}|(\d+|\w))/g, ' $1$2 ')
  }
  for (const [sign, word] of signs) text = text.replace(sign, word)
  return text
    .replace(/\\([a-zA-Z]+)/g, (_, name: string) => ` ${commands[name] ?? name} `)
    .replace(/\^/g, ' to the power ')
    .replace(/[\\{}_]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/([([]) | (?=[)\],.])/g, '$1')
    .trim()
}

const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0
/** The language of a sentence by its letters. Null when it has none. */
function languageOf(text: string): Language | null {
  const bengali = count(text, /\p{Script=Bengali}/gu)
  const devanagari = count(text, /\p{Script=Devanagari}/gu)
  if (bengali || devanagari) return bengali >= devanagari ? 'bn' : 'hi'
  return /\p{Script=Latin}/u.test(text) ? 'en' : null
}

/** Cuts a long sentence at a comma or a space. */
function* shorten(sentence: string) {
  let rest = sentence
  while (rest.length > LONGEST) {
    const start = rest.slice(0, LONGEST)
    const comma = Math.max(start.lastIndexOf(', '), start.lastIndexOf('; '))
    const space = start.lastIndexOf(' ')
    const end = comma > LONGEST / 3 ? comma + 1 : space > 0 ? space : LONGEST
    yield rest.slice(0, end)
    rest = rest.slice(end).trim()
  }
  yield rest
}

/** The sentences of an answer, without marks that are only for the eye. */
export function toSpeech(markdown: string): Part[] {
  const main = languageOf(markdown) ?? 'en'
  const say = (maths: string) => ` ${sayMaths(maths) ?? onScreen[main].formula} `
  const plain = markdown
    .replace(/```[\s\S]*?(?:```|$)/g, `\n${onScreen[main].code}\n`)
    .replace(/\$\$([^$]+)\$\$|\\\[([^\]]{1,1000})\\\]/g, (_, a?: string, b?: string) =>
      say(a ?? b!),
    )
    .replace(/\$([^$\n]+)\$|\\\((.{1,300}?)\\\)/g, (_, a?: string, b?: string) => say(a ?? b!))
    .replace(/`([^`\n]*)`/g, '$1')
    .replace(/!\[[^\]\n]{0,300}\]\([^)\n]{0,600}\)/g, '')
    .replace(/\[([^\]\n]{0,300})\]\([^)\n]{0,600}\)/g, '$1')
    // The numbers of the sources.
    .replace(/ ?\[\d{1,2}\]/g, '')
    // The line below the head of a table, and lines that only divide.
    .replace(/^[ \t|:*_-]+$/gm, '')
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+])[ \t]+/gm, '')
    .replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row: string) => `${row.split('|').join(', ')}.`)
    .replace(/\*\*|__|~~|(?<!\w)[*_]|[*_](?!\w)/g, '')
  const parts: Part[] = []
  for (const sentence of plain.split(/(?<=[.!?।])\s+|\n+/)) {
    const text = sentence
      .replace(/\s+/g, ' ')
      .replace(/ (?=[.,;:?!)।])/g, '')
      .trim()
    // Without a letter or number there is nothing to say.
    if (!/[\p{L}\p{N}]/u.test(text)) continue
    const language = languageOf(text) ?? parts.at(-1)?.language ?? main
    for (const part of shorten(text)) parts.push({ text: part, language })
  }
  return parts
}

/** The language in which most of an answer is written. */
export function mainLanguage(parts: Part[]): Language {
  const sizes = { en: 0, bn: 0, hi: 0 }
  for (const { text, language } of parts) sizes[language] += text.length
  return (Object.keys(sizes) as Language[]).reduce((a, b) => (sizes[b] > sizes[a] ? b : a))
}

export type Voice = Pick<SpeechSynthesisVoice, 'voiceURI' | 'name' | 'lang' | 'localService'>

export const voicesFor = <T extends Voice>(voices: readonly T[], language: Language) =>
  voices.filter(({ lang }) => lang.toLowerCase().split(/[-_]/)[0] === language)

/**
 * The voice for a language: the chosen one, otherwise one that works on the device itself, so
 * that the text stays there, and rather one from India.
 */
export function pickVoice<T extends Voice>(
  voices: readonly T[],
  language: Language,
  wanted?: string,
): T | null {
  const fitting = voicesFor(voices, language)
  const worth = (voice: T) => Number(voice.localService) * 2 + Number(/[-_]IN$/i.test(voice.lang))
  return (
    fitting.find((voice) => voice.voiceURI === wanted) ??
    fitting.reduce<T | null>(
      (best, voice) => (best && worth(best) >= worth(voice) ? best : voice),
      null,
    )
  )
}
