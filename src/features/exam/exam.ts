import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { breadcrumbs, type HeadProps } from '@/components/Head'
import {
  type ExamPattern,
  type Stream,
  type Subject,
  type TermKind,
  termName,
  type UniversityName,
  universityName,
} from '@/features/student/academics'
import { load } from '@/lib/data'
import { plural } from '@/lib/format'
import { openDb } from '@/lib/openDb'

export type Marks = 1 | 5 | 15
export type ExamQuestion = {
  id: string
  marks: Marks
  topic: string
  prompt: string
  /** The answer to a one-mark question, or the points of a good answer, one on each line. */
  answer: string
  is_core: boolean
}
/** One unit of the official syllabus: only facts, never the text of the document. */
export type PaperUnit = { number: number; title: string; hours: number | null; topics: string[] }
export type Paper = {
  id: string
  code: string
  name: string
  semester: number
  term_kind: TermKind
  elective_group: string
  stream: string
  programme: string
  university: UniversityName
  version: {
    label: string
    source_url: string
    from_year: number
    to_year: number | null
    checked: boolean
    pattern: ExamPattern | null
  }
  units: PaperUnit[]
  /** Streams share papers. This is the stream and year under which search engines list it. */
  home?: string
  sets: { id: string; title: string; checked: boolean }[]
  questions: ExamQuestion[]
}

export const questionSizes: Marks[] = [1, 5, 15]
type Groups = Record<Marks, { title: string; option: string; usual: string; one: string }>
/** The three groups of an end-semester paper at MAKAUT. */
const withMarks: Groups = {
  1: {
    title: 'Group A: 1 mark each',
    option: '1 mark each',
    usual: 'Usually ten short questions, all to be answered.',
    one: '1-mark question',
  },
  5: {
    title: 'Group B: 5 marks each',
    option: '5 marks each',
    usual: 'Usually any three out of five.',
    one: '5-mark question',
  },
  15: {
    title: 'Group C: 15 marks each',
    option: '15 marks each',
    usual: 'Usually any three out of five.',
    one: '15-mark question',
  },
}
/** Other universities have other marks, so there the same groups only say how long an answer is. */
const withoutMarks: Groups = {
  1: {
    title: 'Short questions',
    option: 'Short questions',
    usual: 'Answer in a sentence or two.',
    one: 'short question',
  },
  5: {
    title: 'Medium questions',
    option: 'Medium questions',
    usual: 'Answer in about a page.',
    one: 'question with an answer of about a page',
  },
  15: {
    title: 'Long questions',
    option: 'Long questions',
    usual: 'Answer in full, with every step or argument.',
    one: 'question with a long answer',
  },
}
export const usesTheseMarks = (university: Pick<UniversityName, 'short_name'>) =>
  university.short_name === 'MAKAUT'
export const groupsOf = (university: Pick<UniversityName, 'short_name'>) =>
  usesTheseMarks(university) ? withMarks : withoutMarks

/**
 * The code of a paper in an address. A slash would divide the address and a dot looks like the end
 * of a file name, so both become a hyphen. The database accepts codes in this form.
 */
export const codeInPath = (code: string) => encodeURIComponent(code.replace(/[/.]/g, '-'))

/** The same pages open for visitors and inside the app, so links keep people where they are. */
export const useExamBase = () =>
  useLocation().pathname.startsWith('/app/') ? '/app/important-questions' : '/important-questions'

export const usePaper = (stream: string, year: string, code: string) =>
  useQuery({
    queryKey: ['exam-paper', stream, year, code],
    staleTime: 10 * 60_000,
    queryFn: () =>
      load<Paper | null>(
        openDb().rpc('exam_paper', {
          p_stream: stream,
          p_year: Number(year) || 0,
          p_code: code,
        }),
      ),
  })

/** The title and description of a paper's page, in the words that students of it search for. */
function aboutPaper({
  name,
  code,
  stream,
  semester,
  term_kind,
  university,
  version,
  units,
  questions,
}: Paper) {
  if (usesTheseMarks(university))
    return {
      title: `${name} (${code}): important questions for ${stream}`,
      description: `${plural(questions.length, 'important question')} for ${name} (${code}), semester ${semester} of ${stream} at MAKAUT: 1, 5 and 15 marks, with answers.`,
    }
  const what = [
    units.length && `${plural(units.length, 'unit')} with topics`,
    questions.length && `${plural(questions.length, 'question')} with answers`,
  ].filter(Boolean)
  // Two syllabi of one course can have a paper with the same code, so the year is part of both.
  return {
    title: `${name} (${code}): ${questions.length ? `${version.from_year} syllabus and questions` : `${version.from_year} syllabus`}, ${stream}, ${universityName(university)}`,
    description: `${name} (${code}), ${termName(term_kind, semester).toLowerCase()} of ${stream}, ${universityName(university)}, admission from ${version.from_year}: ${what.join(' and ')}.`,
  }
}

/** What stands in the head of a paper's page. The build also needs it without the page. */
export const paperHead = (paper: Paper, path: string): HeadProps => ({
  ...aboutPaper(paper),
  // Some documents only name a paper. A page that says no more is nothing to search for.
  hidden: !paper.units.length && !paper.questions.length,
  home: paper.home && `/important-questions/${paper.home}/${codeInPath(paper.code)}`,
  facts: breadcrumbs([
    { name: 'Important questions', path: '/important-questions' },
    { name: paper.stream, path: path.split('/').slice(0, 3).join('/') },
    { name: paper.name, path },
  ]),
})

/** Where to find the questions of a subject, starting with the stream. */
export function paperPath(
  streams: Stream[],
  subject: Pick<Subject, 'syllabus_version_id' | 'code'>,
) {
  for (const { slug, versions } of streams) {
    const version = versions.find((v) => v.id === subject.syllabus_version_id)
    if (slug && version) return `${slug}/${version.from_year}/${codeInPath(subject.code)}`
  }
  return null
}

/** Starts each part of a long question on its own line. Text inside $...$ is left alone. */
export const inParts = (prompt: string) =>
  prompt.startsWith('(a) ')
    ? prompt.replace(/\$[^$]*\$| (\([b-h]\)) /g, (found, part) => (part ? `\n\n${part} ` : found))
    : prompt

export const asList = (points: string) =>
  points
    .split('\n')
    .map((point) => `- ${point}`)
    .join('\n')
