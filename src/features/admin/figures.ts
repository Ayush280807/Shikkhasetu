import { useQuery } from '@tanstack/react-query'
import { load } from '@/lib/data'
import { db } from '@/lib/supabase'

type Period = Record<
  'days' | 'joined' | 'active' | 'answers' | 'failures' | 'usd' | 'tests' | 'papers',
  number
>
export type Figures = Record<
  | 'students'
  | 'study_profiles'
  | 'teachers'
  | 'reviewers'
  | 'administrators'
  | 'universities'
  | 'colleges'
  | 'courses'
  | 'courses_with_syllabus'
  | 'papers'
  | 'papers_shared'
  | 'papers_sorted'
  | 'paper_questions'
  | 'bank_questions'
  | 'mock_tests'
  | 'practice_sets',
  number
> & { use: Period[] }

/** What is on the platform and how much it is used, counted from the records. */
export const useFigures = () =>
  useQuery({
    queryKey: ['admin-figures'],
    queryFn: () => load<Figures>(db().rpc('admin_figures')),
  })

export type Work = {
  has_timer: boolean
  has_address: boolean
  ticked_at: string | null
  last_run: string | null
  runs_24h: number
  kinds: {
    kind: string
    waiting: number
    running: number
    done_24h: number
    failed: number
    oldest: string | null
  }[]
  problems: { kind: string; is_waiting: boolean; code: string; jobs: number; last_at: string }[]
}
export const useWork = () =>
  useQuery({
    queryKey: ['admin-jobs'],
    // Opening the page always shows the present state.
    staleTime: 0,
    refetchInterval: 30_000,
    queryFn: () => load<Work>(db().rpc('admin_jobs')),
  })

/** Whether the timer in the database runs, in words. It looks for work once a minute. */
export function timerState(work: Work, now = Date.now()): [isFine: boolean, text: string] {
  if (!work.has_timer)
    return [
      false,
      'The timer is not installed in the database. Work only goes on while somebody has the page open that needs it.',
    ]
  if (!work.has_address)
    return [
      false,
      'The timer does not know the address of the server yet. It learns it when the owner opens the administration.',
    ]
  if (!work.ticked_at) return [false, 'The timer has not run yet.']
  return now - new Date(work.ticked_at).getTime() > 10 * 60_000
    ? [false, 'The timer has not run for more than ten minutes.']
    : [true, 'The timer looks for work every minute.']
}
