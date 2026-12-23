import { useQuery } from '@tanstack/react-query'
import { load, loadPage } from '@/lib/data'
import type { QuestionKind } from '@/lib/format'
import { db } from '@/lib/supabase'

export type BankQuestion = {
  id: string
  subject_id: string
  topic_id: string | null
  kind: QuestionKind
  difficulty: 1 | 2 | 3
  prompt: string
  options: string[]
  hint: string
  points: number
  origin: 'ai' | 'author' | 'dataset'
  source: string
  in_bank: boolean
  correct_option: number | null
  model_answer: string
  explanation: string
}
type Answer = Pick<BankQuestion, 'correct_option' | 'model_answer' | 'explanation'> & {
  question_id: string
}

export async function withAnswers(questions: BankQuestion[]) {
  if (!questions.length) return []
  const answers = await load<Answer[]>(
    db()
      .from('question_answers')
      .select('question_id, correct_option, model_answer, explanation')
      .in(
        'question_id',
        questions.map((q) => q.id),
      ),
  )
  return questions.map((q) => ({ ...q, ...answers.find((a) => a.question_id === q.id) }))
}

/** Which set of questions to show: the shared bank, drafts without an owner, or a person's own. */
export type Shelf = 'bank' | 'drafts' | 'mine'
export const PAGE_SIZE = 10

/** Some questions of a shelf with their answers, and how many there are. */
export async function findQuestions(
  shelf: Shelf,
  me: string,
  subject: string,
  first: number,
  size: number,
) {
  let query = db()
    .from('questions')
    .select('*', { count: 'exact' })
    .eq('subject_id', subject)
    .eq('in_bank', shelf === 'bank')
  if (shelf === 'drafts') query = query.is('owner_id', null)
  if (shelf === 'mine') query = query.eq('owner_id', me)
  const found = await loadPage<BankQuestion>(
    query
      .order('created_at', { ascending: false })
      .order('id')
      .range(first, first + size - 1),
  )
  return { total: found.total, rows: await withAnswers(found.rows) }
}

export const useQuestions = (shelf: Shelf, me: string, subject: string, page: number) =>
  useQuery({
    queryKey: ['questions', shelf, subject, page],
    enabled: Boolean(subject),
    placeholderData: (previous) => previous,
    queryFn: () => findQuestions(shelf, me, subject, page * PAGE_SIZE, PAGE_SIZE),
  })
