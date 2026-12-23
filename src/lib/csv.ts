import { UserError } from './data'
import type { QuestionKind } from './format'

/** Writes CSV text. Spreadsheets run cells that begin with these signs, so they become plain text. */
export const toCsv = (rows: (string | number)[][]) =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell)
          const safe = typeof cell === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
          return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
        })
        .join(','),
    )
    .join('\r\n')

/**
 * Reads CSV text, including quoted cells that contain commas, quotes or new lines. The mark that
 * toCsv puts before a sign is taken away again.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const input = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < input.length; i++) {
    const char = input[i]!
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      rows.at(-1)!.push(cell)
      cell = ''
    } else if (char === '\n') {
      rows.at(-1)!.push(cell)
      cell = ''
      rows.push([])
    } else if (char !== '\r') cell += char
  }
  rows.at(-1)!.push(cell)
  return rows
    .filter((row) => row.some((value) => value.trim()))
    .map((row) => row.map((value) => value.replace(/^'(?=[=+\-@\t\r])/, '')))
}

export type ImportedQuestion = {
  topic_id: string | null
  kind: QuestionKind
  difficulty: number
  prompt: string
  options: string[]
  correct_option: number | null
  hint: string
  model_answer: string
  explanation: string
  points: number
}
const LETTERS = 'abcdef'
const columns = (letters: string) => [
  ...['type', 'topic', 'difficulty', 'question'],
  ...[...letters].map((letter) => `option_${letter}`),
  ...['correct', 'answer', 'explanation', 'hint', 'points'],
]
/** The first line of a file with questions. Two more options, e and f, are possible. */
export const csvColumns = columns('abcd').join(',')

/** Writes questions so that readQuestionFile can read them. */
export function writeQuestionFile(
  questions: ImportedQuestion[],
  topics: { id: string; name: string }[],
) {
  const names = new Map(topics.map((topic) => [topic.id, topic.name]))
  const letters = questions.some((q) => q.options.length > 4) ? LETTERS : 'abcd'
  return toCsv([
    columns(letters),
    ...questions.map((q) => [
      q.kind,
      names.get(q.topic_id ?? '') ?? '',
      q.difficulty,
      q.prompt,
      ...[...letters].map((_, i) => q.options[i] ?? ''),
      LETTERS[q.correct_option ?? -1] ?? '',
      q.model_answer,
      q.explanation,
      q.hint,
      q.points,
    ]),
  ])
}

/** Checks every row of a question file. Rows with a problem are listed, never guessed at. */
export function readQuestionFile(text: string, topics: { id: string; name: string }[]) {
  const [header = [], ...rows] = parseCsv(text)
  const names = header.map((name) => name.trim().toLowerCase())
  const missing = ['type', 'question'].filter((name) => !names.includes(name))
  if (missing.length)
    throw new UserError(`The first line must name the columns. Missing: ${missing.join(', ')}.`)
  const questions: ImportedQuestion[] = []
  const problems: string[] = []
  const seen = new Set<string>()
  rows.forEach((row, i) => {
    const get = (name: string) => (row[names.indexOf(name)] ?? '').trim()
    const problem = (reason: string) => void problems.push(`Line ${i + 2}: ${reason}`)
    const kind = get('type').toLowerCase() as QuestionKind
    const prompt = get('question')
    const cells = [...LETTERS].map((letter) => get(`option_${letter}`))
    const options = cells.filter(Boolean)
    const correct = LETTERS.indexOf(get('correct').toLowerCase() || '?')
    const topic = get('topic')
      ? topics.find((t) => t.name.toLowerCase() === get('topic').toLowerCase())
      : undefined
    const difficulty = Number(get('difficulty') || 2)
    const points = Number(get('points') || (kind === 'mcq' ? 1 : 3))
    if (!['mcq', 'short', 'long', 'code'].includes(kind))
      return problem('type must be mcq, short, long or code.')
    if (prompt.length < 5 || prompt.length > 4000)
      return problem('the question must have 5 to 4000 characters.')
    if (seen.has(prompt.toLowerCase())) return problem('this question appears twice in the file.')
    if (get('topic') && !topic)
      return problem(`the topic “${get('topic')}” is not part of this subject.`)
    if (![1, 2, 3].includes(difficulty)) return problem('difficulty must be 1, 2 or 3.')
    if (!Number.isInteger(points) || points < 1 || points > 20)
      return problem('points must be from 1 to 20.')
    if (kind === 'mcq' && (options.length < 2 || new Set(options).size !== options.length))
      return problem('it needs at least two different options.')
    // With a gap, the letter of the correct option would point to another one.
    if (kind === 'mcq' && cells.slice(0, options.length).includes(''))
      return problem('fill the options in order, without an empty one in between.')
    if (kind === 'mcq' && (correct < 0 || correct >= options.length))
      return problem('correct must be the letter of one of the options.')
    if (kind !== 'mcq' && !get('answer')) return problem('written questions need a model answer.')
    seen.add(prompt.toLowerCase())
    questions.push({
      topic_id: topic?.id ?? null,
      kind,
      difficulty,
      prompt,
      points,
      options: kind === 'mcq' ? options : [],
      correct_option: kind === 'mcq' ? correct : null,
      hint: get('hint'),
      model_answer: get('answer'),
      explanation: get('explanation'),
    })
  })
  return { questions, problems }
}
