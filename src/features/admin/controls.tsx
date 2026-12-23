import { useQuery } from '@tanstack/react-query'
import { ActionError } from '@/components/ui/feedback'
import { Switch } from '@/components/ui/Switch'
import { backend, load, loadChange, useAction } from '@/lib/data'
import { type Platform, usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'

export type Slot =
  'default' | 'advanced' | 'backup' | 'spare' | 'vision' | 'speech' | 'speech_backup' | 'embedding'
export type Model = {
  slot: Slot
  provider: 'openai' | 'compatible' | 'builtin'
  model: string
  input_usd: number
  cached_usd: number
  output_usd: number
  max_input_tokens: number
  max_output_tokens: number
  min_similarity: number
  is_enabled: boolean
}
export type Limits = {
  is_enabled: boolean
  paused: string[]
  per_minute: number
  per_day: number
  per_month: number
  advanced_per_day: number
  monthly_budget_usd: number
}

/** Which models answer at the moment, and which ones are left alone for a while. */
export type ModelState = {
  slot: Slot
  until: string | null
  reason: string | null
  answers_24h: number
}
export const useModelStates = () =>
  useQuery({
    queryKey: ['ai-model-states'],
    refetchInterval: 60_000,
    queryFn: () => load<ModelState[]>(db().rpc('admin_ai_models')),
  })

export const useAiSettings = () =>
  useQuery({
    queryKey: ['ai-settings'],
    queryFn: async () => {
      const [limits, models] = await Promise.all([
        load<Limits>(db().from('ai_limits').select('*').single()),
        load<Model[]>(db().from('ai_models').select('*')),
      ])
      return { limits, models }
    },
  })

/** Whether a key is saved for each AI service. The keys themselves never leave the server. */
export const useAiKeys = () =>
  useQuery({
    queryKey: ['ai-keys'],
    retry: false,
    queryFn: () =>
      backend<Record<'openai' | 'compatible', boolean>>('assist', { action: 'status' }),
  })

export const saveLimits = (values: Partial<Limits>) =>
  loadChange(db().from('ai_limits').update(values).eq('id', true).select('id'))
export const savePlatform = (values: Partial<Platform>) =>
  loadChange(db().from('platform_settings').update(values).eq('id', true).select('id'))

export function AiSwitch({ limits }: { limits: Limits }) {
  const save = useAction((is_enabled: boolean) => saveLimits({ is_enabled }))
  return (
    <>
      <Switch
        label="AI features"
        note="Off stops every AI request at once, for everyone."
        checked={limits.is_enabled}
        busy={save.isPending}
        onChange={save.mutate}
      />
      <ActionError error={save.error} />
    </>
  )
}

/** Who can join. The database checks both switches, so they cannot be avoided. */
export function AccountSwitches() {
  const { data } = usePlatform()
  const save = useAction(savePlatform)
  if (!data) return null
  return (
    <>
      <Switch
        label="New accounts"
        note="Off means that nobody can register. Everyone else can still log in."
        checked={data.signups_open}
        busy={save.isPending}
        onChange={(signups_open) => save.mutate({ signups_open })}
      />
      <Switch
        label="Teacher applications"
        note="Off means that nobody new can apply for teacher tools."
        checked={data.teacher_applications_open}
        busy={save.isPending}
        onChange={(teacher_applications_open) => save.mutate({ teacher_applications_open })}
      />
      <ActionError error={save.error} />
    </>
  )
}
