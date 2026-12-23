import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextField } from '@/components/ui/fields'
import { Card, List, Page, Pager, RowLink, Section, TabLinks } from '@/components/ui/Page'
import { toCsv } from '@/lib/csv'
import { load, loadPage, useAction } from '@/lib/data'
import { saveFile } from '@/lib/files'
import { formatCount, formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { type ImportKind, importKinds, MOST_LINES, onlyToRead, readRecords } from './importFile'

type Import = {
  id: string
  kind: ImportKind
  file_name: string
  source_name: string
  source_url: string
  status: 'preview' | 'applied' | 'undone'
  counts: Partial<Record<Action, number>>
  created_at: string
  finished_at: string | null
}
type Action = 'add' | 'update' | 'same' | 'protected' | 'problem'
type Line = {
  line: number
  input: Record<string, string>
  action: Action
  problem: string
  record: Record<string, unknown> | null
  before: Record<string, unknown> | null
}
const actions: Record<Action, [preview: string, done: string, tone: BadgeTone]> = {
  add: ['Will be added', 'Added', 'teal'],
  update: ['Will be changed', 'Changed', 'sun'],
  protected: ['Checked record, stays', 'Checked record, kept', 'outline'],
  same: ['Already the same', 'Already the same', 'outline'],
  problem: ['Problem, left out', 'Problem, left out', 'danger'],
}
const statuses: Record<Import['status'], [string, BadgeTone]> = {
  preview: ['Not carried out', 'sun'],
  applied: ['Carried out', 'navy'],
  undone: ['Undone', 'outline'],
}
const columns =
  'id, kind, file_name, source_name, source_url, status, counts, created_at, finished_at'
const inWords = (counts: Import['counts']) =>
  (Object.keys(actions) as Action[])
    .filter((key) => counts[key])
    .map((key) => `${formatCount(counts[key]!)} ${words[key]}`)
    .join(', ')
const words: Record<Action, string> = {
  add: 'new',
  update: 'changed',
  protected: 'checked and kept',
  same: 'the same',
  problem: 'with a problem',
}

export function ImportsPage() {
  const imports = useQuery({
    queryKey: ['imports'],
    queryFn: () =>
      load<Import[]>(
        db().from('imports').select(columns).order('created_at', { ascending: false }).limit(50),
      ),
  })
  return (
    <Page
      title="Import and export"
      back={{ to: '/admin/academic', label: 'Academic structure' }}
      intro="Bring in universities, colleges, courses and syllabi from a file. You see every change before it is made, and you can undo it."
    >
      <Section title="New import">
        <Card className="sm:p-7">
          <NewImport />
        </Card>
      </Section>
      <Section title="Export">
        <Card className="sm:p-7">
          <Export />
        </Card>
      </Section>
      <Section title="Earlier imports">
        <Loaded query={imports}>
          {(list) =>
            list.length ? (
              <List>
                {list.map((item) => (
                  <li key={item.id}>
                    <RowLink
                      to={`/admin/imports/${item.id}`}
                      aside={
                        <Badge tone={statuses[item.status][1]}>{statuses[item.status][0]}</Badge>
                      }
                    >
                      <span className="block font-semibold text-heading">
                        {importKinds[item.kind].title}
                      </span>
                      <span className="block text-sm text-muted">
                        {[item.file_name, formatDateTime(item.created_at), inWords(item.counts)]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </RowLink>
                  </li>
                ))}
              </List>
            ) : (
              <Empty title="No imports yet" />
            )
          }
        </Loaded>
      </Section>
    </Page>
  )
}

const kindOptions = Object.entries(importKinds).map(([key, { title }]) => [key, title] as const)

function Export() {
  const [kind, setKind] = useState<ImportKind>('courses')
  const save = useAction(async () => {
    const rows: Record<string, string | number>[] = []
    for (let first = 0; first === rows.length; first += MOST_LINES)
      rows.push(
        ...(await load<typeof rows>(db().rpc('export_records', { p_kind: kind, p_first: first }))),
      )
    const { needed, more } = importKinds[kind]
    const columns = [
      ...needed,
      ...more,
      ...onlyToRead.filter((name) => rows.some((row) => name in row)),
    ]
    saveFile(
      `${kind}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv([columns, ...rows.map((row) => columns.map((name) => row[name] ?? ''))]),
      'text/csv',
    )
    return rows.length
  })
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end gap-4">
        <Select
          label="What to export"
          className="min-w-56 flex-1 sm:max-w-md"
          value={kind}
          onChange={(event) => {
            setKind(event.target.value as ImportKind)
            save.reset()
          }}
          options={kindOptions}
        />
        <Button variant="secondary" busy={save.isPending} onClick={() => save.mutate()}>
          Download as CSV
        </Button>
      </div>
      <p className="text-muted">
        The file has the columns of an import, so you can correct it and bring it in again, with up
        to {formatCount(MOST_LINES)} records at a time. The columns {onlyToRead.join(' and ')} are
        only for reading.
      </p>
      <ActionError error={save.error} />
      {save.isSuccess && (
        <Notice tone="success">
          {save.data ? `The file has ${plural(save.data, 'record')}.` : 'There are no records yet.'}
        </Notice>
      )}
    </div>
  )
}

function NewImport() {
  const navigate = useNavigate()
  const [kind, setKind] = useState<ImportKind>('courses')
  const { needed, more, hint } = importKinds[kind]
  const start = useAction(
    async (form: FormData) => {
      const file = form.get('file') as File
      return load<string>(
        db().rpc('start_import', {
          p_kind: kind,
          p_rows: readRecords(kind, await file.text()),
          p_file: file.name,
          p_source_name: form.get('source_name'),
          p_source_url: form.get('source_url'),
        }),
      )
    },
    (id) => void navigate(`/admin/imports/${id}`),
  )
  return (
    <form
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault()
        start.mutate(new FormData(event.currentTarget))
      }}
    >
      <Select
        label="What the file contains"
        className="sm:max-w-md"
        value={kind}
        onChange={(event) => setKind(event.target.value as ImportKind)}
        options={kindOptions}
      />
      <div className="text-muted">
        <p>
          Columns that every line needs: <strong>{needed.join(', ')}</strong>.
          {more.length > 0 && ` Others: ${more.join(', ')}.`} {hint} A file can have up to{' '}
          {formatCount(MOST_LINES)} records.
        </p>
        <button
          type="button"
          className="mt-1 cursor-pointer text-link"
          onClick={() =>
            saveFile(`${kind}-template.csv`, `${[...needed, ...more].join(',')}\n`, 'text/csv')
          }
        >
          Download the template
        </button>
      </div>
      <TextField
        label="CSV or JSON file"
        name="file"
        type="file"
        accept=".csv,.json,text/csv,application/json"
        required
        className="[&_input]:py-2.5"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Name of the source"
          name="source_name"
          required
          minLength={2}
          maxLength={200}
          placeholder="Such as Curriculum of B.Sc. Physics, 2024"
        />
        <TextField
          label="Official address of the source"
          name="source_url"
          type="url"
          required
          placeholder="https://"
        />
      </div>
      <ActionError error={start.error} />
      <Button type="submit" busy={start.isPending} className="justify-self-start">
        Check the file
      </Button>
    </form>
  )
}

const SIZE = 50

export function ImportPage() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const [changeChecked, setChangeChecked] = useState(false)
  const show = params.get('show') ?? ''
  const page = Number(params.get('page') ?? 0)
  const item = useQuery({
    queryKey: ['import', id],
    queryFn: () => load<Import>(db().from('imports').select(columns).eq('id', id!).single()),
  })
  const lines = useQuery({
    queryKey: ['import-lines', id, show, page],
    queryFn: () => {
      let query = db()
        .from('import_rows')
        .select('line, input, action, problem, record, before', { count: 'exact' })
        .eq('import_id', id!)
      if (show) query = query.eq('action', show)
      return loadPage<Line>(query.order('line').range(page * SIZE, page * SIZE + SIZE - 1))
    },
  })
  const apply = useAction(() =>
    load(db().rpc('apply_import', { p_import: id, p_change_checked: changeChecked })),
  )
  const undo = useAction(() => load(db().rpc('undo_import', { p_import: id })))
  const saveProblems = useAction(async () => {
    const found = await load<Line[]>(
      db()
        .from('import_rows')
        .select('line, input, problem')
        .eq('import_id', id!)
        .eq('action', 'problem')
        .order('line')
        .limit(MOST_LINES),
    )
    const names = [...new Set(found.flatMap((row) => Object.keys(row.input)))]
    saveFile(
      'problems.csv',
      toCsv([
        ['line', 'problem', ...names],
        ...found.map((row) => [row.line, row.problem, ...names.map((n) => row.input[n] ?? '')]),
      ]),
      'text/csv',
    )
  })
  return (
    <Loaded query={item}>
      {(data) => {
        const { counts, status } = data
        const changes = (counts.add ?? 0) + (counts.update ?? 0)
        const total = Object.values(counts).reduce((sum, n) => sum + n, 0)
        return (
          <Page
            title={importKinds[data.kind].title}
            back={{ to: '/admin/imports', label: 'Import and export' }}
            intro={
              <>
                {[data.file_name, formatDateTime(data.created_at)].filter(Boolean).join(', ')}.
                Source:{' '}
                <a
                  href={data.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-link"
                >
                  {data.source_name}
                </a>
              </>
            }
            actions={<Badge tone={statuses[status][1]}>{statuses[status][0]}</Badge>}
          >
            {status === 'preview' && (
              <Card className="grid gap-4">
                <p>
                  <strong>Nothing has been changed yet.</strong> This file has{' '}
                  {plural(total, 'record')}: {inWords(counts)}. Everything that comes in is marked
                  “Waiting for review”.
                </p>
                {counts.protected && (
                  <Choice
                    checked={changeChecked}
                    onChange={(event) => setChangeChecked(event.target.checked)}
                  >
                    Also change {plural(counts.protected, 'record')} that somebody has already
                    checked. They lose the mark and need a new review.
                  </Choice>
                )}
                <ActionError error={apply.error} />
                {changes > 0 || (changeChecked && counts.protected) ? (
                  <div>
                    <ConfirmButton
                      label="Carry out this import"
                      title="Carry out this import?"
                      confirm="Yes, carry it out"
                      variant="primary"
                      size="normal"
                      busy={apply.isPending}
                      onConfirm={() => apply.mutate()}
                    >
                      {plural(changes + (changeChecked ? (counts.protected ?? 0) : 0), 'record')}{' '}
                      will be added or changed. You can undo it as long as nothing else depends on
                      them.
                    </ConfirmButton>
                  </div>
                ) : (
                  <Notice>There is nothing to add or change.</Notice>
                )}
              </Card>
            )}
            {status === 'applied' && (
              <Card className="flex flex-wrap items-center justify-between gap-4">
                <p className="min-w-0 flex-1">
                  Carried out on {formatDateTime(data.finished_at!)}: {inWords(counts)}.
                </p>
                {changes > 0 && (
                  <ConfirmButton
                    label="Undo this import"
                    title="Undo this import?"
                    confirm="Undo it"
                    busy={undo.isPending}
                    onConfirm={() => undo.mutate()}
                  >
                    New records are deleted again, and changed ones get their former values back.
                    This stops if students or other records already use them.
                  </ConfirmButton>
                )}
                <ActionError error={undo.error} />
              </Card>
            )}
            {status === 'undone' && (
              <Notice>This import was undone on {formatDateTime(data.finished_at!)}.</Notice>
            )}

            <Section
              title="Records in the file"
              action={
                counts.problem ? (
                  <Button
                    variant="secondary"
                    size="small"
                    busy={saveProblems.isPending}
                    onClick={() => saveProblems.mutate()}
                  >
                    Download the problems
                  </Button>
                ) : undefined
              }
            >
              <div className="grid gap-4">
                <TabLinks
                  label="Records"
                  current={show}
                  tabs={[
                    { key: '', to: '?', label: `All (${formatCount(total)})` },
                    ...(Object.keys(actions) as Action[])
                      .filter((key) => counts[key])
                      .map((key) => ({
                        key,
                        to: `?show=${key}`,
                        label: `${actions[key][status === 'preview' ? 0 : 1]} (${formatCount(counts[key]!)})`,
                      })),
                  ]}
                />
                <Loaded query={lines}>
                  {({ rows, total }) => (
                    <div>
                      <List>
                        {rows.map((row) => (
                          <LineRow key={row.line} row={row} done={status !== 'preview'} />
                        ))}
                      </List>
                      <Pager
                        page={page}
                        size={SIZE}
                        total={total}
                        onChange={(next) =>
                          setParams({ ...(show && { show }), page: String(next) })
                        }
                      />
                    </div>
                  )}
                </Loaded>
              </div>
            </Section>
          </Page>
        )
      }}
    </Loaded>
  )
}

const HIDDEN = new Set([
  'source_name',
  'source_url',
  'source_checked_on',
  'verification',
  'verified_by',
  'verified_at',
])

function LineRow({ row, done }: { row: Line; done: boolean }) {
  const [before, after, tone] = actions[row.action]
  const changed = Object.entries(row.before ?? {}).filter(([key]) => !HIDDEN.has(key))
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 break-words">
          <span className="text-muted tabular-nums">{row.line}. </span>
          <span className="text-heading">{Object.values(row.input).join(' · ')}</span>
        </p>
        <Badge tone={tone}>{done ? after : before}</Badge>
      </div>
      {row.problem && <p className="mt-1 text-danger">{row.problem}</p>}
      {row.action === 'update' && changed.length > 0 && (
        <ul className="mt-1 text-sm text-muted">
          {changed.map(([key, old]) => (
            <li key={key}>
              {key.replaceAll('_', ' ')}: {old ? `“${String(old)}”` : 'empty'} becomes “
              {String(row.record?.[key] ?? '')}”
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
