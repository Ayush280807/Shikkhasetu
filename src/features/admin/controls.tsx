import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Notice } from '@/components/ui/feedback'
import { TextArea } from '@/components/ui/fields'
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

/** Closes the website for everyone except the team, and opens it again. */
export function MaintenanceControl() {
  const { data } = usePlatform()
  const save = useAction(savePlatform)
  const [typed, setTyped] = useState<string | null>(null)
  if (!data) return null
  const note = typed ?? data.maintenance_note
  return (
    <>
      {data.maintenance ? (
        <Notice tone="warning">
          <p className="font-semibold">The website is closed for maintenance</p>
          <p>
            Only the team can use it.
            {data.maintenance_note && ` Everyone else reads: “${data.maintenance_note}”`}
          </p>
          <Button
            size="small"
            className="mt-3"
            busy={save.isPending}
            onClick={() => save.mutate({ maintenance: false })}
          >
            Open the website
          </Button>
        </Notice>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="min-w-48 flex-1">
            <p className="font-semibold text-heading">Maintenance</p>
            <p className="text-sm text-muted">
              Closes the website for everyone except the team, for example in an emergency.
            </p>
          </div>
          <ConfirmButton
            label="Close the website"
            title="Close the website?"
            confirm="Close it now"
            busy={save.isPending}
            onConfirm={() => save.mutate({ maintenance: true, maintenance_note: note.trim() })}
          >
            <p>
              Students and teachers are shut out at once, even in the middle of a test. Nobody can
              register. What they saved stays, and work in the background waits.
            </p>
            <TextArea
              className="mt-4"
              label="What they read (optional)"
              rows={2}
              maxLength={300}
              value={note}
              onChange={(event) => setTyped(event.target.value)}
              hint="Such as when the website opens again."
            />
          </ConfirmButton>
        </div>
      )}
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
