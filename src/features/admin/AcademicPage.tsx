import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { findIn } from '@/components/ui/Finder'
import { Card, List, Page, Pager, Section } from '@/components/ui/Page'
import { StateBadge } from '@/components/StateBadge'
import { type ExamPattern, isChecked, type Verification } from '@/features/student/academics'
import { collegeKinds, managements, universityKinds } from '@/features/universities/universities'
import { load, loadChange, useAction } from '@/lib/data'
import { formatCount } from '@/lib/format'
import { db } from '@/lib/supabase'
import { PatternField } from './PatternField'

type Row = Record<string, string | number | boolean | null> & { id: string }
/** The one value that is not a text or a number. */
const patternIn = (row?: Row) =>
  (row as unknown as { exam_pattern?: ExamPattern | null } | undefined)?.exam_pattern ?? null
type Field = {
  name: string
  label: string
  type?: 'text' | 'number' | 'long' | 'url' | 'check' | 'date' | 'choice' | 'pattern'
  options?: (readonly [value: string, text: string])[]
  optional?: boolean
  hint?: string
  pattern?: string
  step?: number
}
type Level = {
  table: string
  title: string
  one: string
  parent?: string
  order: string
  fields: Field[]
  name: (row: Row) => string
  note?: (row: Row) => string
  opens?: boolean
  /** The record has a state such as "Verified", which only the review action changes. */
  reviewed?: boolean
  /** What to read, if it is not everything. */
  columns?: string
}

const choices = (texts: Record<string, string>) => Object.entries(texts)
/** Where a record comes from. A review compares the record with this source. */
const source: Field[] = [
  { name: 'source_name', label: 'Name of the source', optional: true },
  { name: 'source_url', label: 'Official source', type: 'url', optional: true },
  { name: 'source_checked_on', label: 'Source last checked on', type: 'date', optional: true },
]
const slug: Field = {
  name: 'slug',
  label: 'Web address',
  optional: true,
  pattern: '[a-z0-9]+(-[a-z0-9]+)*',
  hint: 'Small letters, numbers and hyphens.',
}

/** Each level of the structure. The same screen shows all of them. */
const levels: Level[] = [
  {
    table: 'universities',
    title: 'Universities',
    one: 'university',
    order: 'name',
    opens: true,
    name: (r) => String(r.name),
    note: (r) =>
      [r.short_name, universityKinds[r.kind as keyof typeof universityKinds], r.district]
        .filter(Boolean)
        .join(', '),
    reviewed: true,
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'short_name', label: 'Short name' },
      { name: 'kind', label: 'Kind', type: 'choice', options: choices(universityKinds) },
      { name: 'district', label: 'District', optional: true },
      { name: 'website', label: 'Official website', type: 'url', optional: true },
      { name: 'directory_code', label: 'Code in the national directory (AISHE)', optional: true },
      { ...slug, hint: `${slug.hint} Without it, the university has no public page.` },
      ...source,
      { name: 'notes', label: 'Notes', type: 'long', optional: true },
      { name: 'is_active', label: 'Students can choose it', type: 'check' },
    ],
  },
  {
    table: 'programmes',
    title: 'Programmes and branches',
    one: 'programme',
    parent: 'university_id',
    order: 'degree',
    opens: true,
    name: (r) => [r.degree, r.branch].filter(Boolean).join(', '),
    note: (r) =>
      [
        r.semesters ? `${r.semesters} ${r.term_kind}s` : 'length not confirmed',
        r.has_syllabus ? 'with a syllabus' : 'no syllabus yet',
      ].join(', '),
    reviewed: true,
    fields: [
      { name: 'degree', label: 'Degree' },
      { name: 'branch', label: 'Branch', optional: true },
      { name: 'code', label: 'Official code', optional: true },
      { name: 'short_name', label: 'Short name', optional: true, hint: 'Such as CSE or EE.' },
      {
        name: 'area',
        label: 'Heading in lists',
        optional: true,
        hint: 'Streams with the same heading are shown together, such as Computing.',
      },
      {
        ...slug,
        hint: `${slug.hint} Without it, the course has no page with important questions.`,
      },
      {
        name: 'level',
        label: 'Level',
        type: 'choice',
        options: [
          ['undergraduate', 'Undergraduate'],
          ['integrated', 'Integrated'],
          ['postgraduate', 'Postgraduate'],
          ['doctoral', 'Doctoral'],
          ['diploma', 'Diploma'],
          ['certificate', 'Certificate'],
        ],
      },
      {
        name: 'term_kind',
        label: 'Divided into',
        type: 'choice',
        options: [
          ['semester', 'Semesters'],
          ['year', 'Years'],
        ],
      },
      {
        name: 'semesters',
        label: 'Number of semesters or years',
        type: 'number',
        optional: true,
        hint: 'Leave empty until an official document confirms it.',
      },
      { name: 'regulator', label: 'Council that also sets rules', optional: true },
      ...source,
      { name: 'notes', label: 'Notes', type: 'long', optional: true },
      { name: 'is_active', label: 'Students can choose it', type: 'check' },
    ],
  },
  {
    table: 'syllabus_versions',
    title: 'Syllabus versions',
    one: 'syllabus version',
    parent: 'programme_id',
    order: 'from_year',
    opens: true,
    name: (r) => String(r.label),
    note: (r) =>
      `Admission years ${r.from_year} to ${r.to_year ?? 'now'}${patternIn(r) ? ', with an examination pattern' : ''}`,
    reviewed: true,
    fields: [
      { name: 'label', label: 'Label' },
      { name: 'official_code', label: 'Official programme code', optional: true },
      { name: 'from_year', label: 'First admission year', type: 'number' },
      {
        name: 'to_year',
        label: 'Last admission year',
        type: 'number',
        optional: true,
        hint: 'Leave empty if it is still used.',
      },
      {
        name: 'regulation',
        label: 'Regulation',
        optional: true,
        hint: 'Such as CBCS or NEP 2020.',
      },
      { name: 'source_name', label: 'Name of the source', optional: true },
      { name: 'source_url', label: 'Official source', type: 'url' },
      { name: 'source_checked_on', label: 'Source last checked on', type: 'date', optional: true },
      { name: 'published_on', label: 'Published on', type: 'date', optional: true },
      { name: 'source_status', label: 'Status on the source', optional: true },
      { name: 'exam_pattern', label: 'Examination pattern', type: 'pattern', optional: true },
      { name: 'notes', label: 'Notes for students and reviewers', type: 'long', optional: true },
    ],
  },
  {
    table: 'subjects',
    title: 'Subjects',
    one: 'subject',
    parent: 'syllabus_version_id',
    order: 'semester',
    opens: true,
    name: (r) => String(r.name),
    note: (r) => `${r.code}, semester ${r.semester}`,
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'code', label: 'Subject code' },
      { name: 'semester', label: 'Semester or year', type: 'number' },
      { name: 'credits', label: 'Credits', type: 'number', optional: true, step: 0.5 },
      {
        name: 'elective_group',
        label: 'Elective group',
        optional: true,
        hint: 'Papers with the same text here are alternatives. Leave it empty for a compulsory paper.',
      },
      { name: 'notes', label: 'Source and code notes', type: 'long', optional: true },
      { name: 'is_active', label: 'Students can choose it', type: 'check' },
    ],
  },
  {
    table: 'units',
    title: 'Units',
    one: 'unit',
    parent: 'subject_id',
    order: 'number',
    opens: true,
    name: (r) => `Unit ${r.number}: ${r.title}`,
    note: (r) => String(r.content),
    fields: [
      { name: 'number', label: 'Number', type: 'number' },
      { name: 'title', label: 'Title' },
      {
        name: 'content',
        label: 'Content, as printed in the syllabus',
        type: 'long',
        optional: true,
      },
      { name: 'hours', label: 'Hours', type: 'number', optional: true },
    ],
  },
  {
    table: 'topics',
    title: 'Topics',
    one: 'topic',
    parent: 'unit_id',
    order: 'position',
    name: (r) => String(r.name),
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'position', label: 'Order', type: 'number' },
    ],
  },
]
const colleges: Level = {
  table: 'institutions',
  title: 'Colleges',
  one: 'college',
  parent: 'university_id',
  order: 'name',
  name: (r) => String(r.name),
  note: (r) =>
    [collegeKinds[r.kind as keyof typeof collegeKinds], r.district, r.directory_code]
      .filter(Boolean)
      .join(', '),
  reviewed: true,
  fields: [
    { name: 'name', label: 'Name' },
    { name: 'kind', label: 'Kind', type: 'choice', options: choices(collegeKinds) },
    {
      name: 'management',
      label: 'Management',
      type: 'choice',
      options: [['', 'Not known'], ...choices(managements)],
    },
    { name: 'district', label: 'District', optional: true },
    { name: 'website', label: 'Website', type: 'url', optional: true },
    { name: 'directory_code', label: 'Code in the national directory (AISHE)', optional: true },
    {
      name: 'exam_authority',
      label: 'Examinations held by',
      optional: true,
      hint: 'Only if it is not the university.',
    },
    ...source,
    { name: 'notes', label: 'Notes', type: 'long', optional: true },
    { name: 'is_active', label: 'Students can choose it', type: 'check' },
  ],
}
/** Official rules for batches whose syllabus changes while they study. */
const rules: Level = {
  table: 'curriculum_transitions',
  columns:
    'id, from_version, to_version, kind, from_year, to_year, from_semester, rule, source_name, source_url, published_on, verification',
  title: 'Rules for a change of syllabus',
  one: 'rule',
  parent: 'from_version',
  order: 'from_year',
  name: (r) => String(r.rule),
  note: (r) => `Batches ${r.from_year} to ${r.to_year}`,
  reviewed: true,
  fields: [
    {
      name: 'kind',
      label: 'Kind of rule',
      type: 'choice',
      options: [
        ['move', 'A batch continues with another syllabus'],
        ['backlog', 'How old papers can still be passed'],
        ['bridge', 'An extra course that a batch has to take'],
      ],
    },
    { name: 'to_version', label: 'The other syllabus', type: 'choice', optional: true },
    { name: 'from_year', label: 'First batch', type: 'number' },
    { name: 'to_year', label: 'Last batch', type: 'number' },
    { name: 'from_semester', label: 'From semester or year', type: 'number', optional: true },
    { name: 'rule', label: 'The rule, in short words', type: 'long' },
    { name: 'source_name', label: 'Name of the source', optional: true },
    { name: 'source_url', label: 'Official source', type: 'url' },
    { name: 'published_on', label: 'Published on', type: 'date', optional: true },
  ],
}

const SIZE = 30
const pathKey = (ids: string[]) => ['structure-path', ids.join('.')]

/** The open university, programme and so on are in the address, so "back" goes one level up. */
export function AcademicPage() {
  const queries = useQueryClient()
  const [params] = useSearchParams()
  const ids = (params.get('in') ?? '')
    .split('.')
    .filter(Boolean)
    .slice(0, levels.length - 1)
  const path = useQuery({
    queryKey: pathKey(ids),
    queryFn: () =>
      Promise.all(
        ids.map((id, i) =>
          load<Row>(db().from(levels[i]!.table).select('*').eq('id', id).single()),
        ),
      ),
  })
  const rows = path.data ?? []
  return (
    <Page
      title="Academic structure"
      intro="Open an item to see what is inside it. Copy syllabus text only from the official document."
      actions={
        <ButtonLink to="/admin/imports" variant="secondary">
          Import or export
        </ButtonLink>
      }
    >
      {ids.length > 0 && (
        <nav aria-label="Location">
          <ol className="flex flex-wrap gap-x-2 gap-y-1">
            <li>
              <Link to="/admin/academic" className="text-link">
                Universities
              </Link>
            </li>
            {rows.map((row, i) => (
              <li key={row.id} className="min-w-0">
                <span aria-hidden="true">/ </span>
                {i === rows.length - 1 ? (
                  <span aria-current="location">{levels[i]!.name(row)}</span>
                ) : (
                  <Link to={`?in=${ids.slice(0, i + 1).join('.')}`} className="text-link">
                    {levels[i]!.name(row)}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <Loaded query={path}>
        {(rows) => {
          const level = levels[rows.length]!
          const parent = rows.at(-1)
          return (
            <>
              <Records
                key={`${level.table}${parent?.id}`}
                level={level}
                parent={parent}
                link={(row) => ({
                  to: `?in=${[...ids, row.id].join('.')}`,
                  // The next page already knows this row, so it opens without waiting.
                  onClick: () => queries.setQueryData(pathKey([...ids, row.id]), [...rows, row]),
                })}
              />
              {rows.length === 1 && (
                <Records key={`colleges${parent!.id}`} level={colleges} parent={parent} />
              )}
              {rows.length === 3 && (
                <Records key={`rules${parent!.id}`} level={rules} parent={parent} />
              )}
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

function Records({
  level,
  parent,
  link,
}: {
  level: Level
  parent?: Row
  link?: (row: Row) => { to: string; onClick: () => void }
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [page, setPage] = useState(0)
  const rows = useQuery({
    queryKey: ['structure', level.table, parent?.id],
    queryFn: () => {
      const query = db()
        .from(level.table)
        .select<string, Row>(level.columns ?? '*')
      return load<Row[]>(
        (level.parent ? query.eq(level.parent, parent!.id) : query).order(level.order),
      )
    },
  })
  const remove = useAction((id: string) =>
    loadChange(db().from(level.table).delete().eq('id', id).select('id')),
  )
  return (
    <Section
      title={level.title}
      action={
        <Button size="small" onClick={() => setEditing(editing === 'new' ? null : 'new')}>
          Add {level.one}
        </Button>
      }
    >
      <div className="grid gap-4">
        {editing === 'new' && (
          <Card>
            <RecordForm level={level} parent={parent} onClose={() => setEditing(null)} />
          </Card>
        )}
        <ActionError error={remove.error} />
        {(rows.data?.length ?? 0) > SIZE && (
          <TextField
            label={`Find one of ${formatCount(rows.data!.length)}`}
            type="search"
            className="sm:max-w-md"
            maxLength={100}
            value={typed}
            onChange={(event) => {
              setTyped(event.target.value)
              setPage(0)
            }}
          />
        )}
        <Loaded query={rows}>
          {(all) => {
            const list = findIn(
              all.map((row) => ({ row, name: level.name(row), note: level.note?.(row) })),
              typed,
            ).map(({ row }) => row)
            return list.length ? (
              <div>
                <List>
                  {list.slice(page * SIZE, (page + 1) * SIZE).map((row) => (
                    <li key={row.id} className="px-5 py-4">
                      {editing === row.id ? (
                        <RecordForm
                          level={level}
                          parent={parent}
                          row={row}
                          onClose={() => setEditing(null)}
                        />
                      ) : (
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="min-w-56 flex-1">
                            {level.opens && link ? (
                              <Link
                                {...link(row)}
                                className="inline-block py-1 font-semibold text-heading underline decoration-edge underline-offset-4 transition-colors hover:decoration-accent"
                              >
                                {level.name(row)}
                              </Link>
                            ) : (
                              <span className="font-semibold text-heading">{level.name(row)}</span>
                            )}
                            {row.is_active === false && (
                              <>
                                {' '}
                                <Badge tone="outline">Hidden</Badge>
                              </>
                            )}
                            {level.note && (
                              <p className="line-clamp-2 text-sm text-muted">{level.note(row)}</p>
                            )}
                          </div>
                          {level.reviewed && <Review table={level.table} row={row} />}
                          <Button
                            variant="secondary"
                            size="small"
                            onClick={() => setEditing(row.id)}
                          >
                            Edit
                          </Button>
                          <ConfirmButton
                            label="Delete"
                            title={`Delete “${level.name(row)}”?`}
                            confirm="Delete"
                            busy={remove.isPending && remove.variables === row.id}
                            onConfirm={() => remove.mutate(row.id)}
                          >
                            Everything inside it will be removed too, including documents, questions
                            and student progress that belong to it. This cannot be undone. A
                            syllabus that students are enrolled in cannot be deleted.
                          </ConfirmButton>
                        </div>
                      )}
                    </li>
                  ))}
                </List>
                <Pager page={page} size={SIZE} total={list.length} onChange={setPage} />
              </div>
            ) : (
              <Empty title={typed ? 'Nothing matches' : 'Nothing added yet'} />
            )
          }}
        </Loaded>
      </div>
    </Section>
  )
}

/** Shows how far a record has been checked, and records a new decision about it. */
function Review({ table, row }: { table: string; row: Row }) {
  const state = row.verification as Verification
  const source = row.source_url as string
  const change = useAction((next: Verification) =>
    load(db().rpc('review_record', { p_table: table, p_id: row.id, p_state: next })),
  )
  let action: ReactNode
  if (isChecked({ verification: state }) || state === 'archived') {
    action = (
      <Button
        variant="secondary"
        size="small"
        busy={change.isPending}
        onClick={() => change.mutate('unverified')}
      >
        Withdraw
      </Button>
    )
  } else if (source) {
    action = (
      <ConfirmButton
        label="Mark as verified"
        variant="primary"
        title="Have you checked it?"
        confirm="Yes, mark as verified"
        busy={change.isPending}
        onConfirm={() => change.mutate('verified')}
      >
        <p>
          Open the{' '}
          <a
            href={source}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent underline"
          >
            official source
          </a>{' '}
          and compare every detail of this record with it
          {table === 'syllabus_versions' &&
            `: the admission years, subject codes, units and topics${patternIn(row) ? ', and the examination pattern' : ''}. Read the notes about differences first`}
          .
        </p>
        {row.notes && <p className="mt-2">{row.notes}</p>}
      </ConfirmButton>
    )
  }
  return (
    <>
      <StateBadge state={state} />
      {action}
      {table === 'syllabus_versions' && state !== 'archived' && (
        <ConfirmButton
          label="Archive"
          variant="secondary"
          title={`Archive “${String(row.label)}”?`}
          confirm="Archive it"
          busy={change.isPending}
          onConfirm={() => change.mutate('archived')}
        >
          New students no longer get this syllabus. Students who already follow it keep it.
        </ConfirmButton>
      )}
      <ActionError error={change.error} />
    </>
  )
}

const EMPTY_IS_NOTHING = new Set(['slug', 'directory_code', 'to_version'])

/** The syllabus with which a batch continues: another one of the same course. */
function OtherVersion({
  course,
  not,
  ...field
}: {
  course: unknown
  not: string
  name: string
  label: string
  defaultValue: string
}) {
  const versions = useQuery({
    queryKey: ['structure', 'syllabus_versions', course],
    queryFn: () =>
      load<Row[]>(
        db()
          .from('syllabus_versions')
          .select('*')
          .eq('programme_id', course as string),
      ),
  })
  return (
    <Select
      key={String(versions.isSuccess)}
      {...field}
      hint="Needed when a batch continues with another syllabus."
      options={[
        ['', 'None'],
        ...(versions.data ?? [])
          .filter((v) => v.id !== not)
          .map((v) => [v.id, String(v.label)] as const),
      ]}
    />
  )
}

function RecordForm({
  level,
  parent,
  row,
  onClose,
}: {
  level: Level
  parent?: Row
  row?: Row
  onClose: () => void
}) {
  const save = useAction((form: FormData) => {
    const values = Object.fromEntries(
      level.fields.map(({ name, type }) => {
        const value = String(form.get(name) ?? '').trim()
        if (type === 'check') return [name, form.get(name) === 'on']
        if (type === 'number') return [name, value === '' ? null : Number(value)]
        if (type === 'pattern') return [name, value ? (JSON.parse(value) as ExamPattern) : null]
        // These are dates, links or unique values, where an empty text is not allowed.
        return [name, !value && (type === 'date' || EMPTY_IS_NOTHING.has(name)) ? null : value]
      }),
    )
    const table = db().from(level.table)
    return loadChange(
      row
        ? table.update(values).eq('id', row.id).select('id')
        : table
            .insert({ ...values, ...(level.parent && { [level.parent]: parent!.id }) })
            .select('id'),
    )
  }, onClose)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(new FormData(event.currentTarget))
      }}
    >
      {level.fields.map(
        ({ name, label, type = 'text', optional, hint, pattern, step, options }) => {
          const value = row?.[name]
          if (type === 'pattern')
            return <PatternField key={name} name={name} start={patternIn(row)} />
          if (type === 'check') {
            return (
              <Choice key={name} name={name} defaultChecked={row ? value === true : true}>
                {label}
              </Choice>
            )
          }
          const common = {
            name,
            label: optional ? `${label} (optional)` : label,
            hint,
            required: !optional,
            defaultValue: String(value ?? ''),
          }
          if (name === 'to_version')
            return (
              <OtherVersion key={name} {...common} course={parent!.programme_id} not={parent!.id} />
            )
          if (type === 'choice')
            return <Select key={name} {...common} required={false} options={options!} />
          return type === 'long' ? (
            <TextArea key={name} {...common} rows={5} />
          ) : (
            <TextField key={name} {...common} type={type} pattern={pattern} step={step} />
          )
        },
      )}
      <ActionError error={save.error} />
      <div className="flex gap-3">
        <Button type="submit" busy={save.isPending}>
          Save
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
