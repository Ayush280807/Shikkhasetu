import { useQuery } from '@tanstack/react-query'
import { Notice } from '@/components/ui/feedback'
import { load } from '@/lib/data'
import { plural } from '@/lib/format'
import { db } from '@/lib/supabase'

const features = {
  tutor: 'The AI tutor is',
  image: 'Reading pictures is',
  questions: 'Writing questions with AI is',
  grading: 'Marking written answers with AI is',
  exam_answer: 'Writing full answers with AI is',
  paper: 'Reading question papers with AI is',
  news: 'Writing summaries with AI is',
  voice: 'Voice input is',
}
export type AiFeature = keyof typeof features
export const aiFeatures = {
  tutor: 'AI tutor',
  image: 'Reading pictures',
  questions: 'Writing questions',
  grading: 'Marking written answers',
  exam_answer: 'Full answers to important questions',
  paper: 'Reading question papers',
  news: 'Summaries of notices',
  voice: 'Voice input',
} as const satisfies Record<AiFeature, string>

type Usage = {
  per_day: number
  used_today: number
  is_enabled: boolean
  paused: string[]
  /** The service that turns speech into text. Null while voice input is off. */
  voice: 'compatible' | 'openai' | null
}

export const useAiUsage = () =>
  useQuery({
    queryKey: ['ai-usage'],
    queryFn: () => load<Usage>(db().rpc('my_ai_usage')),
  })

/** Says before someone starts that an AI feature is paused or that few requests are left. */
export function AiNotice({ feature }: { feature: AiFeature }) {
  const { data } = useAiUsage()
  if (!data) return null
  if (!data.is_enabled || data.paused.includes(feature))
    return (
      <Notice tone="warning">
        {features[feature]} paused by an administrator right now.{' '}
        {feature === 'tutor'
          ? 'Until then, your questions are looked up in the question bank.'
          : 'Please try again later.'}
      </Notice>
    )
  // Papers have a limit of their own, because one paper needs many requests.
  if (feature === 'paper') return null
  const left = Math.max(data.per_day - data.used_today, 0)
  if (!left)
    return (
      <Notice tone="warning">
        You have used your {plural(data.per_day, 'AI request')} for today. The count starts again at
        midnight, Indian time.
        {feature === 'tutor' && ' Until then, your questions are looked up in the question bank.'}
      </Notice>
    )
  if (left > 5) return null
  return <p className="text-sm text-muted">You have {plural(left, 'AI request')} left today.</p>
}
