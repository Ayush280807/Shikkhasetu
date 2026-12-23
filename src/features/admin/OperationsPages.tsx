import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, Page, Pager, Section } from '@/components/ui/Page'
import { backend, load, loadPage, useAction, UserError } from '@/lib/data'
import { formatDateTime } from '@/lib/format'
import { db } from '@/lib/supabase'

type Model = {
  slot: keyof typeof slots
  provider: string
  model: string
  input_usd: number
  cached_usd: number
  output_usd: number
  max_input_tokens: number
  max_output_tokens: number
  min_similarity: number
  is_enabled: boolean
}
type Limits = {
  is_enabled: boolean
  per_minute: number
  per_day: number
  per_month: number
  advanced_per_day: number
  monthly_budget_usd: number
}
const slots = {
  default: ['Everyday model', 'Answers ordinary questions, writes and marks questions.'],
  advanced: ['Stronger model', 'Used for proofs, hard problems and 15-mark answers.'],
  backup: ['Backup model', 'Answers when the model above is busy or has reached its limit.'],
  vision: ['Picture model', 'Reads photos of questions and scanned pages.'],
  embedding: [
    'Search model',
    'Turns documents and questions into vectors. Changing it makes existing documents unsearchable until they are added again.',
  ],
} as const
const presets = [
  [
    'groq',
    'Groq, free plan',
    'Free, with about 100 answers a day from each model for the whole website. Needs a key from console.groq.com, saved as AI_COMPATIBLE_API_KEY. The free search model understands English only.',
  ],
  [
    'openai',
    'OpenAI, paid',
    'Paid by use, with much higher limits and a search model that understands Bengali and Hindi. Needs a key from platform.openai.com, saved as OPENAI_API_KEY.',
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

/** An update that changes nothing means the person was not allowed to make it. */
async function change(request: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const rows = await load<unknown[]>(request)
  if (!rows.length) throw new UserError('You do not have permission to do this.')
}

export function AiSettingsPage() {
  const settings = useQuery({
    queryKey: ['ai-settings'],
    queryFn: async () => {
      const [limits, models] = await Promise.all([
        load<Limits>(db().from('ai_limits').select('*').single()),
        load<Model[]>(db().from('ai_models').select('*')),
      ])
      return { limits, models }
    },
  })
  return (
    <Page
      title="AI settings and budget"
      intro="Limits are checked by the database before every AI request, so they cannot be skipped."
    >
      <Loaded query={settings}>
        {({ limits, models }) => (
          <>
            <Section title="Limits and budget">
              <LimitsForm limits={limits} />
            </Section>
            <Section title="AI service">
              <Presets />
            </Section>
            <Section title="Models">
              <Notice className="mb-4">
                Prices are US dollars per million tokens and are used to calculate spending. Check
                the provider’s official pricing page when you change a model. API keys are not kept
                here: they are stored as Supabase function secrets.
              </Notice>
              <div className="grid gap-4">
                {(Object.keys(slots) as Model['slot'][]).map((slot) => (
                  <ModelForm key={slot} model={models.find((m) => m.slot === slot)!} />
                ))}
              </div>
            </Section>
          </>
        )}
      </Loaded>
    </Page>
  )
}

function Presets() {
  const choose = useAction((preset: string) =>
    load(db().rpc('use_ai_preset', { p_preset: preset })),
  )
  return (
    <Card className="grid gap-5">
      <p>
        Choosing a service changes all the models below. The keys are saved in Supabase, under Edge
        Functions and Secrets, never on this page.
      </p>
      {presets.map(([id, title, note]) => (
        <div key={id} className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <h3 className="font-bold">{title}</h3>
            <p className="text-slate">{note}</p>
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
function TestButton({ slot }: { slot: Model['slot'] }) {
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
    change(
      db()
        .from('ai_limits')
        .update({
          is_enabled: form.get('is_enabled') === 'on',
          ...Object.fromEntries(
            ['per_minute', 'per_day', 'per_month', 'advanced_per_day', 'monthly_budget_usd'].map(
              (name) => [name, Number(form.get(name))],
            ),
          ),
        })
        .eq('id', true)
        .select('id'),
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
        <Choice name="is_enabled" defaultChecked={limits.is_enabled}>
          <span className="font-semibold text-navy">AI features are on</span>
          <span className="block text-sm text-slate">
            Untick this to stop all AI requests at once.
          </span>
        </Choice>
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

function ModelForm({ model }: { model: Model }) {
  const [title, note] = slots[model.slot]
  const save = useAction((form: FormData) =>
    change(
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
  const isText = model.slot !== 'embedding'
  return (
    <Card>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="text-slate">{note}</p>
      <p className="mt-2 flex flex-wrap items-center gap-2">
        <code className="rounded bg-mist px-1.5 py-0.5 text-sm">{model.model}</code>
        {!model.is_enabled && <Badge tone="outline">Switched off</Badge>}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <TestButton slot={model.slot} />
      </div>
      <details>
        <summary className="w-fit cursor-pointer py-2 font-semibold text-teal-deep">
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
                ...(isText ? [] : [['builtin', 'Built into Supabase (free)'] as const]),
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
              label="Input price"
              name="input_usd"
              type="number"
              min={0}
              step={0.0001}
              required
              defaultValue={model.input_usd}
            />
            <TextField
              label="Cached input price"
              name="cached_usd"
              type="number"
              min={0}
              step={0.0001}
              required
              defaultValue={model.cached_usd}
            />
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
            {isText ? (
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
            ) : (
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

type Report = {
  id: string
  excerpt: string
  reason: string
  status: string
  resolution: string
  created_at: string
  question_id: string | null
  exam_question_id: string | null
}
const SIZE = 20

export function ReportsPage() {
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(0)
  const reports = useQuery({
    queryKey: ['reports', status, page],
    queryFn: () =>
      loadPage<Report>(
        db()
          .from('content_reports')
          .select('*', { count: 'exact' })
          .eq('status', status)
          .order('created_at', { ascending: false })
          .range(page * SIZE, page * SIZE + SIZE - 1),
      ),
  })
  const resolve = useAction((input: { id: string; resolution: string }) =>
    load(db().rpc('resolve_report', { p_report: input.id, p_resolution: input.resolution })),
  )
  return (
    <Page
      title="Content reports"
      intro="Problems that people reported in AI answers and questions. You see only the reported text."
    >
      <Select
        label="Show"
        className="max-w-xs"
        value={status}
        onChange={(event) => {
          setStatus(event.target.value)
          setPage(0)
        }}
        options={[
          ['open', 'Open'],
          ['resolved', 'Resolved'],
        ]}
      />
      <ActionError error={resolve.error} />
      <Loaded query={reports}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <ul className="grid gap-4">
                {rows.map((report) => (
                  <li key={report.id}>
                    <Card>
                      <p className="flex flex-wrap items-center gap-2 text-sm text-slate">
                        <Badge tone="outline">
                          {report.exam_question_id
                            ? 'Important question'
                            : report.question_id
                              ? 'Question'
                              : 'Tutor answer'}
                        </Badge>
                        {formatDateTime(report.created_at)}
                        {report.exam_question_id && (
                          <Link
                            to={`/admin/important-questions?question=${report.exam_question_id}`}
                            className="font-semibold text-teal-deep underline underline-offset-4"
                          >
                            Open the question
                          </Link>
                        )}
                      </p>
                      <p className="mt-2 font-semibold break-words text-navy">{report.reason}</p>
                      <blockquote
                        className="mt-3 max-h-60 overflow-y-auto border-l-3 border-line pl-4 break-words whitespace-pre-wrap text-slate"
                        tabIndex={0}
                      >
                        {report.excerpt}
                      </blockquote>
                      {report.status === 'open' ? (
                        <form
                          className="mt-4 grid gap-3"
                          onSubmit={(event) => {
                            event.preventDefault()
                            resolve.mutate({
                              id: report.id,
                              resolution: new FormData(event.currentTarget).get(
                                'resolution',
                              ) as string,
                            })
                          }}
                        >
                          <TextArea
                            label="What was done"
                            name="resolution"
                            rows={2}
                            required
                            maxLength={1000}
                          />
                          <Button
                            type="submit"
                            size="small"
                            variant="secondary"
                            className="justify-self-start"
                            busy={resolve.isPending && resolve.variables.id === report.id}
                          >
                            Mark as resolved
                          </Button>
                        </form>
                      ) : (
                        <p className="mt-3">
                          <strong>Resolved:</strong> {report.resolution}
                        </p>
                      )}
                    </Card>
                  </li>
                ))}
              </ul>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title={status === 'open' ? 'No open reports' : 'Nothing resolved yet'} />
          )
        }
      </Loaded>
    </Page>
  )
}

type Log = {
  id: number
  actor_id: string | null
  action: string
  entity: string
  details: Record<string, unknown>
  created_at: string
}

export function LogsPage() {
  const [page, setPage] = useState(0)
  const logs = useQuery({
    queryKey: ['logs', page],
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const found = await loadPage<Log>(
        db()
          .from('activity_logs')
          .select('id, actor_id, action, entity, details, created_at', { count: 'exact' })
          .order('id', { ascending: false })
          .range(page * 50, page * 50 + 49),
      )
      const ids = [...new Set(found.rows.flatMap((row) => row.actor_id ?? []))]
      const people = ids.length
        ? await load<{ id: string; full_name: string }[]>(
            db().from('profiles').select('id, full_name').in('id', ids),
          )
        : []
      return { ...found, people }
    },
  })
  return (
    <Page
      title="Activity log"
      intro="Administrative changes, newest first. Entries cannot be edited or deleted here."
    >
      <Loaded query={logs}>
        {({ rows, total, people }) =>
          rows.length ? (
            <div>
              <div
                className="overflow-x-auto rounded-xl border border-line bg-white"
                role="region"
                aria-label="Activity log"
                tabIndex={0}
              >
                <table className="w-full min-w-150 text-left">
                  <thead className="border-b border-line text-sm text-slate">
                    <tr>
                      {['Time', 'Person', 'Action', 'Details'].map((heading) => (
                        <th key={heading} scope="col" className="px-4 py-3 font-semibold">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatDateTime(row.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          {people.find((p) => p.id === row.actor_id)?.full_name ||
                            'Deleted account'}
                        </td>
                        <td className="px-4 py-3">{row.action.replace(/[._]/g, ' ')}</td>
                        <td className="px-4 py-3 text-slate">
                          {Object.entries(row.details)
                            .map(([key, value]) => `${key}: ${String(value)}`)
                            .join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager page={page} size={50} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="Nothing recorded yet" />
          )
        }
      </Loaded>
    </Page>
  )
}

export function PlatformSettingsPage() {
  const settings = useQuery({
    queryKey: ['notice'],
    queryFn: () =>
      load<{ notice: string }>(db().from('platform_settings').select('notice').single()),
  })
  const save = useAction((notice: string) =>
    change(
      db().from('platform_settings').update({ notice: notice.trim() }).eq('id', true).select('id'),
    ),
  )
  return (
    <Page title="Platform settings">
      <Loaded query={settings}>
        {(data) => (
          <Card>
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault()
                save.mutate(new FormData(event.currentTarget).get('notice') as string)
              }}
            >
              <TextArea
                label="Notice for everyone"
                name="notice"
                rows={2}
                maxLength={300}
                defaultValue={data.notice}
                hint="Shown at the top of every signed-in page, for example before maintenance. Leave it empty to show nothing."
              />
              <ActionError error={save.error} />
              {save.isSuccess && <Notice tone="success">Saved.</Notice>}
              <Button type="submit" busy={save.isPending} className="justify-self-start">
                Save
              </Button>
            </form>
          </Card>
        )}
      </Loaded>
    </Page>
  )
}
