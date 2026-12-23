/**
 * Compares the question papers of one subject. Everything here is counted from the questions of
 * the papers, by fixed rules that a student can check. No AI writes any number, year or repetition,
 * and nothing here says what the next examination will ask.
 */
import { plural } from '@/lib/format'
import type { Kind, PaperGroup, PastPaper, PastQuestion } from './papers'

export const labels = {
  frequent: 'Frequently repeated',
  strong: 'Strong PYQ evidence',
  priority: 'High-priority preparation topic',
  historic: 'Historically important',
  worth: 'Worth practising',
} as const
export type Label = keyof typeof labels
export type Evidence = 'strong' | 'medium' | 'limited'
export type Length = 'one' | 'short' | 'long' | 'unknown'

/** One place where a question was asked. */
export type Place = { paper: PastPaper; question: PastQuestion }
/** A question that may have been asked in several papers with the same wording. */
export type Item = {
  id: string
  question: PastQuestion
  /** Every paper with this question, the newest first. */
  places: Place[]
  /** Papers with a question on the same idea, in other words or with other numbers. */
  similar: Place[]
  topic: string
  unit: string | null
  marks: number | null
  length: Length
  label: Label
  evidence: Evidence
  reason: string
}
export type TopicFacts = {
  name: string
  unit: string | null
  /** The papers that asked it, the newest first. */
  papers: PastPaper[]
  questions: number
  /** Its share of the printed marks, as an average of the papers. */
  share: number
  mostMarks: number
  repeated: number
  label: Label
  evidence: Evidence
}
export type UnitFacts = {
  id: string
  number: number
  title: string
  papers: number
  questions: number
  share: number
}
export type SectionFacts = { name: string; questions: number; marks: string; rule: string }
export type Pattern = { paper: PastPaper; sections: SectionFacts[]; changes: string[] }
export type Analysis = {
  /** The papers that were counted, the newest first. */
  papers: PastPaper[]
  /** Papers that turned out to be the same examination as another one. */
  doubles: { paper: PastPaper; same: PastPaper }[]
  items: Item[]
  topics: TopicFacts[]
  units: UnitFacts[]
  kinds: { kind: Kind; questions: number }[]
  marks: { marks: number; questions: number }[]
  patterns: Pattern[]
  /** Topics of the syllabus that none of these papers asked. */
  unasked: { name: string; unit: string | null }[]
  /** Topics that were asked only once, but for many marks. */
  rare: TopicFacts[]
  warnings: string[]
}

export const examName = (paper: Pick<PastPaper, 'exam_session' | 'exam_year'>) =>
  `${paper.exam_session} ${paper.exam_year}`.trim()

// Comparing two questions ------------------------------------------------------------

/** Words that say nothing about the subject of a question. */
const common = new Set(
  `a an and any are as at be between briefly by can compare define derive describe determine differentiate
  discuss distinguish do does draw each enumerate evaluate example examples explain find following for from give given
  has have how if illustrate in is it its justify let list mention name neat not note notes obtain of on or outline
  prove short show sketch state suitable than that the their then there these they this to two three four five
  under use using value what when where which why will with write you your`.split(/\s+/),
)
const wordsOf = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .match(/\p{N}+(?:\.\p{N}+)?|[\p{L}\p{M}]+/gu) ?? []
/** "Trees" and "tree", "sorting" and "sort" count as the same word. */
const stem = (word: string) =>
  word.length < 5
    ? word.replace(/^(\p{L}{3})s$/u, '$1')
    : word
        .replace(/ies$/, 'y')
        .replace(/(?:ing|ed)$/, '')
        .replace(/([^s])s$/, '$1')

type Prints = { words: Set<string>; numbers: string; letters: Map<string, number>; size: number }
function printsOf({ prompt }: PastQuestion): Prints {
  // The letters in front of parts and options do not belong to the wording.
  const all = wordsOf(prompt.replace(/(^|\s)\(?(?:[a-h]|[ivx]{1,4})\)\s/gi, '$1'))
  const letters = new Map<string, number>()
  const joined = ` ${all.join(' ')} `
  for (let i = 0; i < joined.length - 2; i++) {
    const three = joined.slice(i, i + 3)
    letters.set(three, (letters.get(three) ?? 0) + 1)
  }
  return {
    words: new Set(all.filter((word) => !common.has(word) && !/^\p{N}/u.test(word)).map(stem)),
    numbers: all
      .filter((word) => /^\p{N}/u.test(word))
      .sort()
      .join(' '),
    letters,
    size: joined.length - 2,
  }
}
function lettersAgree(a: Prints, b: Prints) {
  let both = 0
  for (const [three, n] of a.letters) both += Math.min(n, b.letters.get(three) ?? 0)
  return (2 * both) / (a.size + b.size)
}

/** Finds pairs of equal and of similar questions. Only questions that share a word are compared. */
function comparePairs(questions: PastQuestion[]) {
  const prints = questions.map(printsOf)
  const byWord = new Map<string, number[]>()
  const same: [number, number][] = []
  const similar: [number, number][] = []
  prints.forEach((mine, i) => {
    const shared = new Map<number, number>()
    for (const word of mine.words) {
      const others = byWord.get(word) ?? []
      for (const j of others) shared.set(j, (shared.get(j) ?? 0) + 1)
      others.push(i)
      byWord.set(word, others)
    }
    for (const [j, count] of shared) {
      const other = prints[j]!
      const overlap = (2 * count) / (mine.words.size + other.words.size)
      if (overlap >= 0.8 && mine.numbers === other.numbers && lettersAgree(mine, other) >= 0.82)
        same.push([j, i])
      else {
        const { topic } = questions[i]!
        if (overlap >= (topic && topic === questions[j]!.topic ? 0.4 : 0.55)) similar.push([j, i])
      }
    }
  })
  return { same, similar }
}

/** Joins numbers that belong together. */
function groupsOf(size: number, pairs: [number, number][]) {
  const parent = Array.from({ length: size }, (_, i) => i)
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i]!)))
  for (const [a, b] of pairs) parent[root(b)] = root(a)
  return parent.map((_, i) => root(i))
}

// Facts --------------------------------------------------------------------------------

const lengthOf = ({ kind, marks, section }: PastQuestion): Length =>
  kind === 'objective' || (marks !== null && marks <= 2)
    ? 'one'
    : marks !== null
      ? marks > 7
        ? 'long'
        : 'short'
      : /long/i.test(section)
        ? 'long'
        : /short/i.test(section)
          ? 'short'
          : 'unknown'

const unique = <T>(values: T[]) => [...new Set(values)]
const names = (papers: PastPaper[]) => papers.map(examName).join(', ')

/** With one or two papers nothing can be called a pattern. */
function judge(asked: number, papers: number): Evidence {
  if (papers < 3) return 'limited'
  if (asked >= 3 && asked / papers >= 0.6) return 'strong'
  return asked >= 2 ? 'medium' : 'limited'
}

/** A question with all its parts, such as 5 with (a), (b) and (c). */
type Whole = {
  paper: PastPaper
  section: string
  rule: string
  marks: number | null
  parts: PastQuestion[]
}
function wholesOf(paper: PastPaper, questions: PastQuestion[]): Whole[] {
  const wholes = new Map<string, Whole>()
  questions
    .filter((q) => q.paper_id === paper.id)
    .sort((a, b) => a.position - b.position)
    .forEach((q, i) => {
      const number = /^\p{N}+/u.exec(q.number)?.[0]
      const key = number && q.kind !== 'objective' ? `${q.section} ${number}` : `#${i}`
      const whole = wholes.get(key)
      if (whole) {
        whole.parts.push(q)
        whole.marks = whole.marks === null || q.marks === null ? null : whole.marks + q.marks
      } else
        wholes.set(key, { paper, section: q.section, rule: q.choice, marks: q.marks, parts: [q] })
    })
  return [...wholes.values()]
}

function patternOf(wholes: Whole[]): SectionFacts[] {
  const sections = new Map<string, Whole[]>()
  for (const whole of wholes)
    sections.set(whole.section, [...(sections.get(whole.section) ?? []), whole])
  return [...sections].map(([name, items]) => {
    const marks = unique(items.map((item) => item.marks).filter((value) => value !== null)).sort(
      (a, b) => a - b,
    )
    return {
      name,
      questions: items.length,
      marks:
        marks.length === 0
          ? ''
          : marks.length < 3
            ? marks.join(' or ')
            : `${marks[0]} to ${marks.at(-1)}`,
      rule: items.find((item) => item.rule)?.rule ?? '',
    }
  })
}

/** What is different from the examination before. */
function changesOf(now: Omit<Pattern, 'changes'>, before: Omit<Pattern, 'changes'>) {
  const changes: string[] = []
  const compare = (name: string, a: number | null, b: number | null, unit = '') => {
    if (a && b && a !== b) changes.push(`${name}: ${a}${unit} instead of ${b}${unit}`)
  }
  compare('Full marks', now.paper.full_marks, before.paper.full_marks)
  compare('Time', now.paper.minutes, before.paper.minutes, ' minutes')
  for (const section of now.sections) {
    const old = before.sections.find((other) => other.name === section.name)
    if (!section.name) continue
    if (!old) {
      if (before.sections.some((other) => other.name)) changes.push(`${section.name} is new`)
      continue
    }
    if (old.marks && section.marks && old.marks !== section.marks)
      changes.push(`${section.name}: ${section.marks} marks each instead of ${old.marks}`)
    if (old.questions !== section.questions)
      changes.push(`${section.name}: ${section.questions} questions instead of ${old.questions}`)
  }
  for (const old of before.sections)
    if (
      old.name &&
      now.sections.some((s) => s.name) &&
      !now.sections.some((s) => s.name === old.name)
    )
      changes.push(`${old.name} is gone`)
  return changes
}

/** Two uploads of one examination would make everything in it look repeated. */
function findDoubles(papers: PastPaper[], questions: PastQuestion[], same: [number, number][]) {
  const byId = new Map(papers.map((paper) => [paper.id, paper]))
  const agree = new Map<string, Set<number>>()
  for (const [a, b] of same) {
    const [first, second] = [questions[a]!.paper_id, questions[b]!.paper_id]
    if (first === second || byId.get(first)!.exam_year !== byId.get(second)!.exam_year) continue
    const [x, y] = first < second ? [first, second] : [second, first]
    const key = `${x} ${y}`
    agree.set(key, (agree.get(key) ?? new Set()).add(first === x ? a : b))
  }
  const size = (id: string) => questions.filter((q) => q.paper_id === id).length
  /** The better copy stays: checked first, then the one with more questions. */
  const worth = (paper: PastPaper) =>
    (paper.is_own ? 0 : 1000) + (paper.is_sorted ? 500 : 0) + size(paper.id)
  const doubles: Analysis['doubles'] = []
  for (const [key, both] of agree) {
    const [a, b] = key.split(' ').map((id) => byId.get(id)!) as [PastPaper, PastPaper]
    if (both.size < 0.7 * Math.min(size(a.id), size(b.id))) continue
    const [same, paper] = worth(a) >= worth(b) ? [a, b] : [b, a]
    if (!doubles.some((d) => d.paper === paper || d.paper === same)) doubles.push({ paper, same })
  }
  return doubles
}

export function analyse(group: PaperGroup, chosen: string[], all: PastQuestion[]): Analysis {
  const isChosen = new Set(chosen)
  const wanted = group.papers.filter((p) => isChosen.has(p.id) && p.status === 'ready')
  let questions = all.filter((q) => wanted.some((paper) => paper.id === q.paper_id))
  let { same, similar } = comparePairs(questions)
  const doubles = findDoubles(wanted, questions, same)
  if (doubles.length) {
    const isDouble = new Set(doubles.map((d) => d.paper.id))
    questions = questions.filter((q) => !isDouble.has(q.paper_id))
    ;({ same, similar } = comparePairs(questions))
  }
  const papers = wanted
    .filter((paper) => !doubles.some((d) => d.paper === paper))
    .sort((a, b) => b.exam_year - a.exam_year || a.exam_session.localeCompare(b.exam_session))
  const order = new Map(papers.map((paper, i) => [paper.id, i]))
  const place = (question: PastQuestion): Place => ({
    question,
    paper: papers[order.get(question.paper_id)!]!,
  })
  const newestFirst = (a: Place, b: Place) =>
    order.get(a.paper.id)! - order.get(b.paper.id)! || a.question.position - b.question.position

  // Marks can only be compared as a share, because papers have different full marks.
  const printed = new Map<string, number>()
  for (const q of questions)
    printed.set(q.paper_id, (printed.get(q.paper_id) ?? 0) + (q.marks ?? 0))
  const shareOf = (some: PastQuestion[]) => {
    const counted = [...printed.values()].filter((sum) => sum > 0).length
    const sum = some.reduce(
      (total, q) => total + (q.marks ? q.marks / printed.get(q.paper_id)! : 0),
      0,
    )
    return counted ? sum / counted : 0
  }

  // The same question in several papers becomes one entry.
  const roots = groupsOf(questions.length, same)
  const members = new Map<number, number[]>()
  roots.forEach((root, i) => members.set(root, [...(members.get(root) ?? []), i]))
  const near = new Map<number, Set<number>>()
  for (const [a, b] of similar) {
    const [x, y] = [roots[a]!, roots[b]!]
    if (x === y) continue
    near.set(x, (near.get(x) ?? new Set()).add(y))
    near.set(y, (near.get(y) ?? new Set()).add(x))
  }

  // Topics
  const byTopic = new Map<string, PastQuestion[]>()
  for (const q of questions) if (q.topic) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q])
  const repeatedRoots = new Set(
    [...members]
      .filter(([, list]) => unique(list.map((i) => questions[i]!.paper_id)).length > 1)
      .map(([root]) => root),
  )
  const topics = [...byTopic].map(([name, some]): TopicFacts => {
    const asked = papers.filter((paper) => some.some((q) => q.paper_id === paper.id))
    const evidence = judge(asked.length, papers.length)
    const share = shareOf(some)
    return {
      name,
      unit: some.find((q) => q.unit_id)?.unit_id ?? null,
      papers: asked,
      questions: some.length,
      share,
      mostMarks: Math.max(0, ...some.map((q) => q.marks ?? 0)),
      repeated: unique(questions.flatMap((q, i) => (q.topic === name ? [roots[i]!] : []))).filter(
        (root) => repeatedRoots.has(root),
      ).length,
      label:
        evidence === 'strong'
          ? 'priority'
          : papers.length > 2 && asked.length > 1
            ? 'historic'
            : 'worth',
      evidence,
    }
  })
  const weight = (t: TopicFacts) =>
    (0.6 * t.papers.length) / Math.max(1, papers.length) + t.share + 0.05 * Math.min(t.repeated, 4)
  topics.sort((a, b) => weight(b) - weight(a) || a.name.localeCompare(b.name))
  const topicOf = new Map(topics.map((topic) => [topic.name, topic]))

  // Questions
  const items = [...members].map(([root, list]): Item => {
    const places = list.map((i) => place(questions[i]!)).sort(newestFirst)
    const askedIn = unique(places.map((p) => p.paper))
    const alike = [...(near.get(root) ?? [])]
      .flatMap((other) => members.get(other)!.map((i) => place(questions[i]!)))
      .filter((p) => !askedIn.includes(p.paper))
      .sort(newestFirst)
    const alikeIn = unique(alike.map((p) => p.paper))
    const { question } = places[0]!
    const topic = topicOf.get(question.topic)
    const label: Label =
      askedIn.length >= 3 ? 'frequent' : askedIn.length === 2 ? 'strong' : (topic?.label ?? 'worth')
    // The same words count more than the same idea.
    const evidence =
      askedIn.length > 1 && papers.length > 2
        ? askedIn.length > 2
          ? 'strong'
          : 'medium'
        : topic && papers.length > 2 && alikeIn.length
          ? judge(1 + alikeIn.length, papers.length)
          : 'limited'
    const reasons = [
      askedIn.length > 1
        ? `Asked in ${askedIn.length} of ${papers.length} papers: ${names(askedIn)}.`
        : `Asked in ${examName(askedIn[0]!)}.`,
      alikeIn.length && `A similar question was asked in ${names(alikeIn)}.`,
      topic &&
        topic.papers.length > 1 &&
        `${topic.papers.length} of ${papers.length} papers had a question on ${topic.name}.`,
    ]
    return {
      id: question.id,
      question,
      places,
      similar: alike,
      topic: question.topic,
      unit: question.unit_id,
      marks: question.marks,
      length: lengthOf(question),
      label,
      evidence,
      reason: reasons.filter(Boolean).join(' '),
    }
  })
  const rank: Label[] = ['frequent', 'strong', 'priority', 'historic', 'worth']
  const topicWeight = (item: Item) => {
    const topic = topicOf.get(item.topic)
    return topic ? weight(topic) : 0
  }
  // Among repeated questions, those that brought the most marks come first.
  const gain = (item: Item) => (item.places.length > 1 ? item.places.length * (item.marks ?? 3) : 0)
  items.sort(
    (a, b) =>
      rank.indexOf(a.label) - rank.indexOf(b.label) ||
      gain(b) - gain(a) ||
      topicWeight(b) - topicWeight(a) ||
      (b.marks ?? 0) - (a.marks ?? 0) ||
      newestFirst(a.places[0]!, b.places[0]!),
  )

  const units = group.units
    .map(({ id, number, title }): UnitFacts => {
      const some = questions.filter((q) => q.unit_id === id)
      return {
        id,
        number,
        title,
        papers: unique(some.map((q) => q.paper_id)).length,
        questions: some.length,
        share: shareOf(some),
      }
    })
    .filter((unit) => questions.length > 0 && unit.number > 0)

  const tally = <T>(values: T[]) => [
    ...values.reduce((all, v) => all.set(v, (all.get(v) ?? 0) + 1), new Map<T, number>()),
  ]

  const raw = papers.map((paper) => ({
    paper,
    sections: patternOf(wholesOf(paper, questions)),
  }))
  const patterns = raw.map((now, i) => ({
    ...now,
    changes: raw[i + 1] ? changesOf(now, raw[i + 1]!) : [],
  }))

  const asked = new Set(topics.map((topic) => topic.name.toLowerCase()))
  const outline = group.units.flatMap((unit) =>
    unit.topics.map((name) => ({ name, unit: unit.id })),
  )
  const listed = outline.length
    ? outline
    : group.usual_topics.map((name) => ({
        name: name.slice(name.lastIndexOf(': ') + 1).trim(),
        unit: null,
      }))
  const isSorted = questions.length > 0 && questions.every((q) => q.topic)

  return {
    papers,
    doubles,
    items,
    topics,
    units: units.some((unit) => unit.questions) ? units : [],
    kinds: tally(questions.map((q) => q.kind))
      .map(([kind, n]) => ({ kind, questions: n }))
      .sort((a, b) => b.questions - a.questions),
    marks: tally(questions.flatMap((q) => q.marks ?? []))
      .map(([marks, n]) => ({ marks, questions: n }))
      .sort((a, b) => a.marks - b.marks),
    patterns,
    // While some questions have no topic yet, nobody can say what was never asked.
    unasked: isSorted ? listed.filter((topic) => !asked.has(topic.name.toLowerCase())) : [],
    rare:
      papers.length > 2
        ? topics.filter((topic) => topic.papers.length === 1 && topic.mostMarks >= 8)
        : [],
    warnings: warn(group, papers, doubles, questions),
  }
}

function warn(
  group: PaperGroup,
  papers: PastPaper[],
  doubles: Analysis['doubles'],
  questions: PastQuestion[],
) {
  const newest = papers[0]?.exam_year ?? 0
  const old = papers.filter((paper) => newest - paper.exam_year > 6)
  const other = papers.filter((paper) => paper.same_syllabus === false)
  const open = papers.filter((paper) => paper.same_syllabus === null)
  const unsure = questions.filter((q) => q.is_unsure).length
  const untold = questions.filter((q) => !q.topic).length
  return [
    papers.length > 0 &&
      papers.length < 3 &&
      `${papers.length === 1 ? 'One paper shows' : 'Two papers show'} what was asked, but not a pattern. Add more years before you decide what to revise first.`,
    other.length > 0 &&
      `${names(other)}: written by a batch with another syllabus. Topics and marks can differ from yours.`,
    open.length > 0 &&
      `${names(open)}: we do not know whether ${open.length === 1 ? 'this paper follows' : 'these papers follow'} your syllabus, because it has not been added. Compare the topics with your own syllabus.`,
    old.length > 0 &&
      `${names(old)}: more than six years older than your newest paper. Patterns may have changed since then.`,
    ...doubles.map(
      ({ paper, same }) =>
        `${examName(paper)} was added twice${same.is_own ? '' : ', by you and as a shared paper'}, so it is counted only once.`,
    ),
    unsure > 0 &&
      `${plural(unsure, 'question')} should be checked against the original paper, because the text or the marks were not clear.`,
    untold > 0 &&
      `${plural(untold, 'question')} ${untold === 1 ? 'has' : 'have'} no topic yet, so the topics below are not complete.`,
    group.syllabus &&
      !group.syllabus.checked &&
      'Our copy of your syllabus has not been checked by an administrator yet.',
  ].filter((text) => typeof text === 'string')
}

// Practice ---------------------------------------------------------------------------

/** The pattern of an examination, as an administrator entered it from an official document. */
export type ExamPattern = {
  marks?: number
  minutes?: number
  groups?: { name: string; marks: number; ask: number; answer: number }[]
  source_url?: string
}
export type MockPaper = {
  questions: PastQuestion[]
  minutes: number
  marks: number
  /** Where the structure comes from. */
  basis: string
  missing: string[]
}

const numbers = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/** How many questions the printed rule of a section asks for, such as "any three" or "3 × 5 = 15". */
export function answersWanted(rule: string) {
  const sum = /(\d{1,2})\s*[x×*]\s*\d{1,2}/i.exec(rule)
  if (sum) return Number(sum[1])
  const word = new RegExp(`\\bany\\s+(\\d{1,2}|${numbers.join('|')})\\b`, 'i').exec(rule)?.[1]
  if (!word) return null
  return Number(word) || numbers.indexOf(word.toLowerCase()) + 1
}

/** Mixes questions at random. Those with stronger evidence come more often, and topics vary. */
function draw(wholes: Whole[], n: number, items: Map<string, Item>, random: () => number) {
  const rank: Label[] = ['worth', 'historic', 'priority', 'strong', 'frequent']
  const worth = (whole: Whole) =>
    1 + Math.max(...whole.parts.map((q) => rank.indexOf(items.get(q.id)!.label)))
  const topicOf = (whole: Whole) => whole.parts[0]!.topic
  const mixed = wholes
    .map((whole) => ({ whole, key: random() ** (1 / worth(whole)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ whole }) => whole)
  const taken: Whole[] = []
  const known = new Set<string>()
  // Every topic once before any topic comes twice.
  for (let round = 0; taken.length < n && round < mixed.length; round++)
    for (const whole of mixed) {
      if (taken.length === n) break
      const ids = whole.parts.map((q) => items.get(q.id)!.id)
      if (ids.some((id) => known.has(id))) continue
      if (taken.filter((other) => topicOf(other) === topicOf(whole)).length > round) continue
      taken.push(whole)
      ids.forEach((id) => known.add(id))
    }
  return taken
}

/**
 * Makes a mock paper from questions that were really asked. Its structure comes from the official
 * pattern when an administrator has entered it, and otherwise from the newest paper.
 */
export function mockPaper(
  { papers, items }: Pick<Analysis, 'papers' | 'items'>,
  official: ExamPattern | null,
  random: () => number = Math.random,
): MockPaper | null {
  const newest = papers[0]
  if (!newest) return null
  const itemOf = new Map(items.flatMap((item) => item.places.map((p) => [p.question.id, item])))
  const questions = items.flatMap((item) => item.places.map((p) => p.question))
  const wholes = papers.flatMap((paper) => wholesOf(paper, questions))
  const isOfficial = Boolean(official?.groups?.length)
  const groups = isOfficial
    ? official!.groups!.map(({ name, marks, answer }) => ({ name, marks, wanted: answer }))
    : patternOf(wholes.filter((whole) => whole.paper === newest)).flatMap((section) => {
        const own = wholes.filter((w) => w.paper === newest && w.section === section.name)
        const sizes = unique(own.flatMap((w) => w.marks ?? []))
        // The rule counts for the whole section, so it only helps where all marks are equal.
        const rule = sizes.length === 1 ? answersWanted(section.rule) : null
        return sizes.map((marks) => {
          const asked = own.filter((w) => w.marks === marks).length
          return { name: section.name, marks, wanted: Math.min(rule ?? asked, asked) }
        })
      })
  const missing: string[] = []
  const chosen: Whole[] = []
  for (const { name, marks, wanted } of groups) {
    const fitting = wholes.filter((whole) => whole.marks === marks && !chosen.includes(whole))
    const some = draw(fitting, wanted, itemOf, random)
    if (some.length < wanted)
      missing.push(
        `${name ? `${name}: only` : 'Only'} ${some.length} of ${plural(wanted, 'question')} with ${plural(marks, 'mark')} could be found.`,
      )
    chosen.push(...some)
  }
  const parts = chosen.flatMap((whole) => whole.parts).slice(0, 60)
  if (!parts.length) return null
  return {
    questions: parts,
    minutes: (isOfficial && official!.minutes) || newest.minutes || 180,
    marks: parts.reduce((sum, q) => sum + (q.marks ?? 0), 0),
    basis: isOfficial
      ? 'the examination pattern of your syllabus'
      : `the structure of the paper of ${examName(newest)}`,
    missing,
  }
}
