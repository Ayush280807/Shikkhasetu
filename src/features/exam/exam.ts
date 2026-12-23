import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { breadcrumbs, type HeadProps } from '@/components/Head'
import type { Stream, Subject } from '@/features/student/academics'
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
export type Paper = {
  id: string
  code: string
  name: string
  semester: number
  elective_group: string
  stream: string
  programme: string
  version: { label: string; source_url: string }
  /** Streams share papers. This is the stream and year under which search engines list it. */
  home?: string
  sets: { id: string; title: string; checked: boolean }[]
  questions: ExamQuestion[]
}

/** The three groups of an end-semester paper. */
export const examGroups: Record<Marks, { title: string; usual: string }> = {
  1: { title: 'Group A: 1 mark each', usual: 'Usually ten short questions, all to be answered.' },
  5: { title: 'Group B: 5 marks each', usual: 'Usually any three out of five.' },
  15: { title: 'Group C: 15 marks each', usual: 'Usually any three out of five.' },
}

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

/** What stands in the head of a paper's page. The build also needs it without the page. */
export const paperHead = (paper: Paper, path: string): HeadProps => ({
  title: `${paper.name} (${paper.code}): important questions for ${paper.stream}`,
  description: `${plural(paper.questions.length, 'important question')} for ${paper.name} (${paper.code}), semester ${paper.semester} of ${paper.stream} at MAKAUT: 1, 5 and 15 marks, with answers.`,
  home: paper.home && `/important-questions/${paper.home}/${encodeURIComponent(paper.code)}`,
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
    if (slug && version) return `${slug}/${version.from_year}/${encodeURIComponent(subject.code)}`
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
