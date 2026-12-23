const day = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' })
const moment = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

export const formatDate = (value: string) => day.format(new Date(value))
export const formatDateTime = (value: string) => moment.format(new Date(value))
export const formatUsd = (value: number) =>
  `$${value.toFixed(value !== 0 && Math.abs(value) < 0.1 ? 4 : 2)}`
export const formatCount = (value: number) => value.toLocaleString('en-IN')
export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatCount(count)} ${count === 1 ? one : many}`
export const percent = (score: number | null, max: number | null) =>
  score === null || !max ? null : Math.round((100 * score) / max)

export const languages = { en: 'English', bn: 'Bengali', hi: 'Hindi' } as const
export type Language = keyof typeof languages
export const difficulties = { 1: 'Easy', 2: 'Medium', 3: 'Hard' } as const
export const questionKinds = {
  mcq: 'Multiple choice',
  short: 'Short answer',
  long: 'Long answer',
  code: 'Programming',
} as const
export type QuestionKind = keyof typeof questionKinds
export const modes = {
  explain: 'Explain',
  practice: 'Practise',
  test: 'Test',
  revise: 'Revise',
} as const
export type Mode = keyof typeof modes
