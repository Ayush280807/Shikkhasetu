import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { Verification } from '@/features/student/academics'
import { backend, load, pause } from '@/lib/data'
import { db } from '@/lib/supabase'
import type { ExamPattern } from './analyse'

export const kinds = {
  objective: 'Choice or one word',
  definition: 'Definition',
  theory: 'Theory',
  numerical: 'Numerical',
  derivation: 'Derivation or proof',
  program: 'Program or algorithm',
  diagram: 'Diagram',
}
export type Kind = keyof typeof kinds

/** Where the reading of a paper stands. */
export type PaperStatus = 'uploading' | 'reading' | 'sorting' | 'ready' | 'failed'
export type Sharing = 'private' | 'requested' | 'approved' | 'rejected'
export type PastPaper = {
  id: string
  is_own: boolean
  course: string
  term: number
  exam_year: number
  exam_session: string
  full_marks: number | null
  minutes: number | null
  status: PaperStatus
  is_sorted: boolean
  verification: Verification
  source_url: string | null
  /** The syllabus of the batch that wrote this examination, where it is known. */
  syllabus: string | null
  /** Whether that is also the syllabus of this student. Null when one of the two is not known. */
  same_syllabus: boolean | null
  questions: number
  unsure: number
}
export type PastQuestion = {
  id: string
  paper_id: string
  position: number
  page: number | null
  section: string
  number: string
  /** The printed rule, such as "Answer any three questions". */
  choice: string
  /** Text that several questions share. */
  context: string
  prompt: string
  marks: number | null
  kind: Kind
  topic: string
  unit_id: string | null
  difficulty: 1 | 2 | 3
  is_unsure: boolean
}
/** The papers of one subject at one university, as far as this person may see them. */
export type PaperGroup = {
  university: { id: string; name: string; short_name: string }
  subject: { id: string | null; name: string; code: string; term: number }
  syllabus: { label: string; pattern: ExamPattern | null; checked: boolean } | null
  units: { id: string; number: number; title: string; topics: string[] }[]
  /** Topics of our own question bank, used where no official outline has been added. */
  usual_topics: string[]
  papers: PastPaper[]
}
export type GroupSummary = {
  university_id: string
  university: string
  key: string
  subject_id: string | null
  name: string
  code: string
  term: number
  ready: number
  own: number
  years: number[]
}

export const reportPath = (group: { university_id: string; key: string }) =>
  `/app/papers/report?${new URLSearchParams({ university: group.university_id, subject: group.key })}`

/** Reads a list that can be longer than the 1,000 rows of one answer. */
async function loadAll<T>(
  part: (from: number, to: number) => Parameters<typeof load<T[]>>[0],
): Promise<T[]> {
  const rows: T[] = []
  while (true) {
    const some = await load<T[]>(part(rows.length, rows.length + 999))
    rows.push(...some)
    if (some.length < 1000) return rows
  }
}

export const useGroups = () =>
  useQuery({
    queryKey: ['papers', 'groups'],
    queryFn: () => load<GroupSummary[]>(db().rpc('paper_groups')),
  })
export const useGroup = (university: string, key: string) =>
  useQuery({
    queryKey: ['papers', 'group', university, key],
    queryFn: () =>
      load<PaperGroup | null>(db().rpc('paper_group', { p_university: university, p_key: key })),
  })

const questionColumns =
  'id, paper_id, position, page, section, number, choice, context, prompt, marks, kind, topic, unit_id, difficulty, is_unsure'
export const useQuestions = (papers: string[]) =>
  useQuery({
    queryKey: ['papers', 'questions', papers],
    enabled: papers.length > 0,
    placeholderData: (before) => before,
    queryFn: () =>
      loadAll<PastQuestion>((from, to) =>
        db()
          .from('past_questions')
          .select(questionColumns)
          .in('paper_id', papers)
          .order('paper_id')
          .order('position')
          .range(from, to),
      ),
  })

export type Mark = { question_id: string; is_saved: boolean; is_done: boolean }
/** What the student has saved for later or finished. */
export const useMarks = () =>
  useQuery({
    queryKey: ['papers', 'marks'],
    queryFn: async () => {
      const rows = await loadAll<Mark>((from, to) =>
        db()
          .from('question_marks')
          .select('question_id, is_saved, is_done')
          .order('question_id')
          .range(from, to),
      )
      return new Map(rows.map((row) => [row.question_id, row]))
    },
  })

export type FullPaper = Omit<
  PastPaper,
  'is_own' | 'syllabus' | 'same_syllabus' | 'questions' | 'unsure'
> & {
  user_id: string | null
  university_id: string
  institution_id: string | null
  programme_id: string | null
  subject_id: string | null
  subject_name: string
  subject_code: string
  subject_key: string
  problem: string | null
  unused: string
  edited_at: string | null
  sharing: Sharing
  review_note: string
  created_at: string
  universities: { short_name: string }
}
export type PaperPage = {
  page: number
  has_picture: boolean
  content: string
  unclear: string[]
  origin: 'file' | 'ai' | 'person'
  status: 'waiting' | 'read' | 'failed'
}
const paperColumns =
  'id, user_id, university_id, institution_id, programme_id, subject_id, subject_name, subject_code, subject_key, course, term, exam_year, exam_session, full_marks, minutes, status, problem, unused, is_sorted, edited_at, sharing, verification, review_note, source_url, created_at, universities (short_name)'

/** True while the reading or sorting of a paper has not come to an end. */
export const isOpen = (paper: Pick<FullPaper, 'status' | 'is_sorted' | 'problem'>) =>
  paper.status === 'reading' ||
  paper.status === 'sorting' ||
  (paper.status === 'ready' && !paper.is_sorted && !paper.problem)

export const usePaper = (id: string) =>
  useQuery({
    queryKey: ['papers', 'one', id],
    queryFn: async () => {
      const [paper, pages] = await Promise.all([
        load<FullPaper | null>(
          db().from('past_papers').select(paperColumns).eq('id', id).maybeSingle(),
        ),
        load<PaperPage[]>(
          db()
            .from('past_paper_pages')
            .select('page, has_picture, content, unclear, origin, status')
            .eq('paper_id', id)
            .order('page'),
        ),
      ])
      return paper && { ...paper, pages }
    },
  })
export type OpenPaper = NonNullable<ReturnType<typeof usePaper>['data']>

/**
 * Keeps the reading of papers going while the student watches. Every call does one step on the
 * server. When this page is closed, the timer of the server goes on with the rest.
 */
export function useWork(isActive: boolean) {
  const queries = useQueryClient()
  useEffect(() => {
    if (!isActive) return
    const stop = new AbortController()
    const run = async () => {
      let wait = 5
      while (!stop.signal.aborted) {
        const { worked } = await backend<{ worked: boolean }>('jobs', {}).catch(() => ({
          worked: false,
        }))
        if (stop.signal.aborted) return
        await queries.invalidateQueries({ queryKey: ['papers'] })
        // Nothing to do means that the AI is busy, so the pauses become longer.
        wait = worked ? 5 : Math.min(wait * 1.6, 60)
        if (!worked) await pause(wait, stop.signal).catch(() => {})
      }
    }
    void run()
    return () => stop.abort()
  }, [isActive, queries])
}
