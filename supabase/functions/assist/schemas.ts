/** The exact JSON the AI must return, and the checks made before anything is saved. */

export const kinds = ['mcq', 'short', 'long', 'code'] as const
export type Kind = (typeof kinds)[number]
export type DraftQuestion = {
  kind: Kind
  prompt: string
  options: string[]
  correct_option: number | null
  hint: string
  model_answer: string
  explanation: string
  points: number
  topic_number: number
}

const text = { type: 'string' }
const object = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
const list = (items: unknown) => ({ type: 'array', items })

export const questionSchema = {
  name: 'questions',
  schema: object({
    questions: list(
      object({
        kind: { type: 'string', enum: kinds },
        prompt: text,
        options: list(text),
        correct_option: { type: ['integer', 'null'] },
        hint: text,
        model_answer: text,
        explanation: text,
        topic_number: { type: 'integer' },
      }),
    ),
  }),
}
export const gradeSchema = {
  name: 'grades',
  schema: object({
    grades: list(
      object({ number: { type: 'integer' }, score: { type: 'number' }, feedback: text }),
    ),
  }),
}
export const imageSchema = {
  name: 'picture_text',
  schema: object({ text, unclear_parts: list(text) }),
}

const points: Record<Kind, number> = { mcq: 1, short: 3, long: 5, code: 5 }

/** Keeps only sound questions. Returns null when fewer than half are usable. */
export function parseQuestions(value: any, wanted: Kind[], count: number): DraftQuestion[] | null {
  const seen = new Set<string>()
  const good = (value.questions as DraftQuestion[])
    .filter((q) => {
      const prompt = q.prompt.trim()
      if (!wanted.includes(q.kind) || prompt.length < 5 || prompt.length > 4000 || seen.has(prompt))
        return false
      seen.add(prompt)
      if (q.kind !== 'mcq') return q.model_answer.trim().length > 0
      const options = q.options.map((o) => o.trim())
      return (
        options.length === 4 &&
        options.every(Boolean) &&
        new Set(options).size === 4 &&
        q.correct_option !== null &&
        q.correct_option >= 0 &&
        q.correct_option < 4
      )
    })
    .slice(0, count)
    .map((q) => ({
      ...q,
      prompt: q.prompt.trim(),
      options: q.kind === 'mcq' ? q.options.map((o) => o.trim()) : [],
      correct_option: q.kind === 'mcq' ? q.correct_option : null,
      hint: q.hint.slice(0, 1000),
      model_answer: q.model_answer.slice(0, 8000),
      explanation: q.explanation.slice(0, 8000),
      points: points[q.kind],
    }))
  return good.length >= Math.ceil(count / 2) ? good : null
}

/** Every answer must be marked exactly once, within its maximum. */
export function parseGrades(value: any, maxScores: number[]) {
  const grades = maxScores.map((max, i) => {
    const grade = value.grades.find((g: { number: number }) => g.number === i + 1)
    if (!grade || !Number.isFinite(grade.score)) return null
    return {
      score: Math.round(Math.min(Math.max(grade.score, 0), max) * 2) / 2,
      feedback: String(grade.feedback).slice(0, 4000),
    }
  })
  return grades.includes(null) ? null : (grades as { score: number; feedback: string }[])
}

export function parseImage(value: any) {
  if (typeof value.text !== 'string') return null
  return {
    text: value.text.trim().slice(0, 20000) as string,
    unclear_parts: (value.unclear_parts as unknown[]).map(String).slice(0, 30),
  }
}
