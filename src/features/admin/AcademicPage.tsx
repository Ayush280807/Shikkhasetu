import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Choice, TextArea, TextField } from '@/components/ui/fields'
import { Card, List, Page, Section } from '@/components/ui/Page'
import type { SyllabusVersion } from '@/features/student/academics'
import { load, loadChange, useAction } from '@/lib/data'
import { db } from '@/lib/supabase'

type Row = Record<string, string | number | boolean | null> & { id: string }
type Field = {
  name: string
  label: string
  type?: 'text' | 'number' | 'long' | 'url' | 'check'
  optional?: boolean
  hint?: string
  pattern?: string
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
    note: (r) => String(r.short_name),
    fields: [
      { name: 'name', label: 'Name' },
      { name: 'short_name', label: 'Short name' },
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
    note: (r) => `Code ${r.code || 'not set'}, ${r.semesters} semesters`,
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
        name: 'slug',
        label: 'Web address',
        optional: true,
        pattern: '[a-z0-9]+(-[a-z0-9]+)*',
        hint: 'Small letters, numbers and hyphens. Without it, the stream has no page with important questions.',
      },
      { name: 'semesters', label: 'Semesters', type: 'number' },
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
    note: (r) => `Admission years ${r.from_year} to ${r.to_year ?? 'now'}`,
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
      { name: 'source_url', label: 'Official source', type: 'url' },
      { name: 'source_status', label: 'Status on the source', optional: true },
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
      { name: 'semester', label: 'Semester', type: 'number' },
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
  fields: [{ name: 'name', label: 'Name' }],
}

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
  const rows = useQuery({
    queryKey: ['structure', level.table, parent?.id],
    queryFn: () => {
      const query = db().from(level.table).select('*')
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
        <Loaded query={rows}>
          {(list) =>
            list.length ? (
              <List>
                {list.map((row) => (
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
                        {level.table === 'syllabus_versions' && (
                          <Verify version={row as unknown as SyllabusVersion} />
                        )}
                        <Button variant="secondary" size="small" onClick={() => setEditing(row.id)}>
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
                          and student progress that belong to it. This cannot be undone. A syllabus
                          that students are enrolled in cannot be deleted.
                        </ConfirmButton>
                      </div>
                    )}
                  </li>
                ))}
              </List>
            ) : (
              <Empty title="Nothing added yet" />
            )
          }
        </Loaded>
      </div>
    </Section>
  )
}

function Verify({ version }: { version: SyllabusVersion }) {
  const verified = version.verification === 'verified'
  const change = useAction((next: boolean) =>
    load(db().rpc('verify_syllabus', { p_version: version.id, p_verified: next })),
  )
  let action: ReactNode
  if (verified) {
    action = (
      <Button
        variant="secondary"
        size="small"
        busy={change.isPending}
        onClick={() => change.mutate(false)}
      >
        Withdraw
      </Button>
    )
  } else {
    action = (
      <ConfirmButton
        label="Mark as verified"
        variant="primary"
        title="Have you checked it?"
        confirm="Yes, mark as verified"
        busy={change.isPending}
        onConfirm={() => change.mutate(true)}
      >
        <p>
          Open the{' '}
          <a
            href={version.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-accent underline"
          >
            official source
          </a>{' '}
          and compare the admission years, subject codes, units and topics. Read the notes about
          differences first.
        </p>
        {version.notes && <p className="mt-2">{version.notes}</p>}
      </ConfirmButton>
    )
  }
  return (
    <>
      <Badge tone={verified ? 'navy' : 'sun'}>{verified ? 'Verified' : 'Not verified'}</Badge>
      {action}
      <ActionError error={change.error} />
    </>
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
        // Web addresses are unique, and only "nothing" may repeat.
        return [name, name === 'slug' && !value ? null : value]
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
      {level.fields.map(({ name, label, type = 'text', optional, hint, pattern }) => {
        const value = row?.[name]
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
        return type === 'long' ? (
          <TextArea key={name} {...common} rows={5} />
        ) : (
          <TextField key={name} {...common} type={type} pattern={pattern} />
        )
      })}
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
