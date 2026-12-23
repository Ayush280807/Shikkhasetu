import { aiFeatures } from '@/components/AiNotice'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextField } from '@/components/ui/fields'
import { Card, Page, Section } from '@/components/ui/Page'
import { Switch } from '@/components/ui/Switch'
import { backend, load, loadChange, useAction } from '@/lib/data'
import { formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import {
  AiSwitch,
  type Limits,
  type Model,
  saveLimits,
  type Slot,
  type ModelState,
  useAiKeys,
  useAiSettings,
  useModelStates,
} from './controls'

const slots = {
  default: ['Everyday model', 'Answers ordinary questions, writes and marks questions.'],
  advanced: ['Stronger model', 'Used for proofs, hard problems and 15-mark answers.'],
  backup: ['Backup model', 'Answers when the everyday model is busy or has reached its limit.'],
  spare: [
    'Third model',
    'Answers when the two others are busy. Each model has a limit of its own.',
  ],
  vision: ['Picture model', 'Reads photos of questions and scanned pages.'],
  speech: ['Voice model', 'Turns a spoken question into text. Recordings are never stored here.'],
  speech_backup: ['Second voice model', 'Listens when the first voice model is busy.'],
  embedding: [
    'Search model',
    'Turns documents and questions into vectors. Changing it makes existing documents unsearchable until they are added again.',
  ],
} as const satisfies Record<Slot, readonly [string, string]>
const presets = [
  [
    'groq',
    'Groq, free plan',
    'Free, with about 100 answers a day from each model for the whole website. Needs a key from console.groq.com, saved as AI_COMPATIBLE_API_KEY. The free search model understands English only.',
    'compatible',
  ],
  [
    'openai',
    'OpenAI, paid',
    'Paid by use, with much higher limits and a search model that understands Bengali and Hindi. Needs a key from platform.openai.com, saved as OPENAI_API_KEY.',
    'openai',
  ],
] as const
/** What an administrator can do about a model that does not work. */
const problems: Record<string, string> = {
  no_key: 'No key has been saved for this provider yet.',
  http_401: 'The provider does not accept the key. Create a new one and save it again.',
  http_403: 'The provider does not allow this key to use the model.',
  http_404: 'The provider does not know this model ID.',
  http_429: 'The key works, but the provider’s limit has been reached. Try again later.',
  network: 'The provider could not be reached.',
  not_supported: 'This model cannot do this kind of work.',
}

export function AiSettingsPage() {
  const settings = useAiSettings()
  const states = useModelStates()
  return (
    <Page
      title="AI settings and budget"
      intro="Limits are checked by the database before every AI request, so they cannot be skipped."
    >
      <Loaded query={settings}>
        {({ limits, models }) => (
          <>
            <Section title="What is switched on">
              <Features limits={limits} />
            </Section>
            <Section title="Limits and budget">
              <LimitsForm limits={limits} />
            </Section>
            <Section title="AI service">
              <Presets />
            </Section>
            <Section title="Models">
              <Notice className="mb-4">
                Prices are US dollars per million tokens, or per hour of speech, and are used to
                calculate spending. Check the provider’s official pricing page when you change a
                model. API keys are not kept here: they are stored as Supabase function secrets.
              </Notice>
              <div className="grid gap-4">
                {(Object.keys(slots) as Slot[]).map((slot) => (
                  <ModelForm
                    key={slot}
                    model={models.find((m) => m.slot === slot)!}
                    state={states.data?.find((s) => s.slot === slot)}
                  />
                ))}
              </div>
            </Section>
          </>
        )}
      </Loaded>
    </Page>
  )
}

/** Everything the AI does, each with its own switch. The database refuses what is off. */
function Features({ limits }: { limits: Limits }) {
  const save = useAction((paused: string[]) => saveLimits({ paused }))
  return (
    <Card className="grid gap-4">
      <AiSwitch limits={limits} />
      <div className="grid gap-x-10 gap-y-3 border-t border-line pt-4 lg:grid-cols-2">
        {Object.entries(aiFeatures).map(([key, label]) => {
          const on = !limits.paused.includes(key)
          return (
            <Switch
              key={key}
              label={label}
              checked={on}
              busy={save.isPending}
              disabled={!limits.is_enabled}
              onChange={() =>
                save.mutate(
                  on ? [...limits.paused, key] : limits.paused.filter((name) => name !== key),
                )
              }
            />
          )
        })}
      </div>
      <ActionError error={save.error} />
    </Card>
  )
}

function Presets() {
  const keys = useAiKeys()
  const choose = useAction((preset: string) =>
    load(db().rpc('use_ai_preset', { p_preset: preset })),
  )
  return (
    <Card className="grid gap-5">
      <p>
        Choosing a service changes all the models below. The keys are saved in Supabase, under Edge
        Functions and Secrets, never on this page.
      </p>
      <ActionError error={keys.error} />
      {presets.map(([id, title, note, service]) => (
        <div key={id} className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <h3 className="flex flex-wrap items-center gap-2 font-bold">
              {title}
              {keys.data && (
                <Badge tone={keys.data[service] ? 'teal' : 'sun'}>
                  {keys.data[service] ? 'Key saved' : 'No key yet'}
                </Badge>
              )}
            </h3>
            <p className="text-muted">{note}</p>
          </div>
          <ConfirmButton
            label={`Use ${title.split(',')[0]}`}
            variant="secondary"
            title={`Change every model to ${title}?`}
            confirm="Change the models"
            busy={choose.isPending && choose.variables === id}
            onConfirm={() => choose.mutate(id)}
          >
            Your own changes to the models are replaced. Documents have to be added again, because
            each service has its own search model.
          </ConfirmButton>
        </div>
      ))}
      <ActionError error={choose.error} />
      {choose.isSuccess && (
        <Notice tone="success">
          The models were changed. Test them below, and check that the limits still suit the
          service.
        </Notice>
      )}
    </Card>
  )
}

/** Sends one tiny request, so an administrator can see whether the key and the model work. */
function TestButton({ slot }: { slot: Slot }) {
  const test = useAction(() =>
    backend<{ ok: boolean; seconds?: number; code?: string; message?: string }>('assist', {
      action: 'test_model',
      request_id: crypto.randomUUID(),
      slot,
    }),
  )
  return (
    <>
      <Button variant="secondary" size="small" busy={test.isPending} onClick={() => test.mutate()}>
        Test the {slots[slot][0].toLowerCase()}
      </Button>
      <div className="basis-full" role="status">
        <ActionError error={test.error} />
        {test.data?.ok && (
          <Notice tone="success">It works. The reply took {test.data.seconds} seconds.</Notice>
        )}
        {test.data && !test.data.ok && (
          <Notice tone="warning">
            {problems[test.data.code!] ?? test.data.message} (Code: {test.data.code})
          </Notice>
        )}
      </div>
    </>
  )
}

function LimitsForm({ limits }: { limits: Limits }) {
  const save = useAction((form: FormData) =>
    saveLimits(
      Object.fromEntries(
        ['per_minute', 'per_day', 'per_month', 'advanced_per_day', 'monthly_budget_usd'].map(
          (name) => [name, Number(form.get(name))],
        ),
      ),
    ),
  )
  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(new FormData(event.currentTarget))
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Budget per month (US dollars)"
            name="monthly_budget_usd"
            type="number"
            min={0}
            step={0.01}
            required
            defaultValue={limits.monthly_budget_usd}
            hint="For the whole platform. Also set a limit in the provider’s own dashboard."
          />
          <TextField
            label="Requests per person per minute"
            name="per_minute"
            type="number"
            min={1}
            max={120}
            required
            defaultValue={limits.per_minute}
          />
          <TextField
            label="Requests per person per day"
            name="per_day"
            type="number"
            min={1}
            max={5000}
            required
            defaultValue={limits.per_day}
          />
          <TextField
            label="Requests per person per month"
            name="per_month"
            type="number"
            min={1}
            max={100000}
            required
            defaultValue={limits.per_month}
          />
          <TextField
            label="Stronger-model requests per person per day"
            name="advanced_per_day"
            type="number"
            min={0}
            max={5000}
            required
            defaultValue={limits.advanced_per_day}
            hint="After this, the everyday model answers instead."
          />
        </div>
        <ActionError error={save.error} />
        {save.isSuccess && (
          <Notice tone="success">Limits saved. They apply from the next request.</Notice>
        )}
        <Button type="submit" busy={save.isPending} className="justify-self-start">
          Save limits
        </Button>
      </form>
    </Card>
  )
}

function ModelForm({ model, state }: { model: Model; state?: ModelState }) {
  const [title, note] = slots[model.slot]
  const save = useAction((form: FormData) =>
    loadChange(
      db()
        .from('ai_models')
        .update({
          is_enabled: form.get('is_enabled') === 'on',
          provider: form.get('provider'),
          model: (form.get('model') as string).trim(),
          ...Object.fromEntries(
            [
              'input_usd',
              'cached_usd',
              'output_usd',
              'max_input_tokens',
              'max_output_tokens',
              'min_similarity',
            ].map((name) => [name, Number(form.get(name) ?? 0)]),
          ),
        })
        .eq('slot', model.slot)
        .select('slot'),
    ),
  )
  const isSpeech = model.slot.startsWith('speech')
  const isSearch = model.slot === 'embedding'
  const isText = !isSearch && !isSpeech
  return (
    <Card>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="text-muted">{note}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2">
        <code className="rounded bg-well px-1.5 py-0.5 text-sm">{model.model}</code>
        {!model.is_enabled && <Badge tone="outline">Switched off</Badge>}
        {state && (
          <span className="text-sm text-muted">
            {plural(state.answers_24h, 'answer')} in the last 24 hours
          </span>
        )}
      </p>
      {state?.until && (
        <Notice tone="warning" className="mt-3">
          The other models answer instead until {formatDateTime(state.until)}.{' '}
          {problems[state.reason!] ?? 'The provider did not answer properly.'}
        </Notice>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <TestButton slot={model.slot} />
      </div>
      <details className="mt-2 soft-open">
        <summary className="w-fit py-2 font-semibold text-accent">
          Change the {title.toLowerCase()}
        </summary>
        <form
          // Fills in the fields again when another service was chosen.
          key={JSON.stringify(model)}
          className="mt-2 grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate(new FormData(event.currentTarget))
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Provider"
              name="provider"
              defaultValue={model.provider}
              options={[
                ['openai', 'OpenAI'],
                ['compatible', 'Groq or another compatible service'],
                ...(isSearch ? [['builtin', 'Built into Supabase (free)'] as const] : []),
              ]}
            />
            <TextField
              label="Model ID"
              name="model"
              required
              minLength={2}
              maxLength={100}
              defaultValue={model.model}
              hint="Exactly as in the provider’s documentation."
            />
            <TextField
              label={isSpeech ? 'Price for an hour of speech' : 'Input price'}
              name="input_usd"
              type="number"
              min={0}
              step={0.0001}
              required
              defaultValue={model.input_usd}
            />
            {!isSpeech && (
              <TextField
                label="Cached input price"
                name="cached_usd"
                type="number"
                min={0}
                step={0.0001}
                required
                defaultValue={model.cached_usd}
              />
            )}
            {isText && (
              <TextField
                label="Output price"
                name="output_usd"
                type="number"
                min={0}
                step={0.0001}
                required
                defaultValue={model.output_usd}
              />
            )}
            {isText && (
              <TextField
                label="Longest answer (tokens)"
                name="max_output_tokens"
                type="number"
                min={500}
                max={32000}
                required
                defaultValue={model.max_output_tokens}
                hint="Includes the model’s own thinking."
              />
            )}
            {isText && (
              <TextField
                label="Longest question (tokens)"
                name="max_input_tokens"
                type="number"
                min={0}
                max={1000000}
                required
                defaultValue={model.max_input_tokens}
                hint="With earlier messages and sources. 0 means no limit."
              />
            )}
            {isSearch && (
              <TextField
                label="Least similarity"
                name="min_similarity"
                type="number"
                min={0}
                max={1}
                step={0.01}
                required
                defaultValue={model.min_similarity}
                hint="Raise it if the tutor cites sources that do not fit the question."
              />
            )}
          </div>
          <Choice name="is_enabled" defaultChecked={model.is_enabled}>
            Use this model
          </Choice>
          <ActionError error={save.error} />
          {save.isSuccess && <Notice tone="success">Saved.</Notice>}
          <Button
            type="submit"
            variant="secondary"
            busy={save.isPending}
            className="justify-self-start"
          >
            Save {title.toLowerCase()}
          </Button>
        </form>
      </details>
    </Card>
  )
}
