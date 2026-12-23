import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Choice, TextArea, TextField } from '@/components/ui/fields'
import { Card, List, Page, Section } from '@/components/ui/Page'
import type { SyllabusVersion } from '@/features/student/academics'
import { load, useAction } from '@/lib/data'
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

export function AcademicPage() {
  const [path, setPath] = useState<Row[]>([])
  const level = levels[path.length]!
  const parent = path.at(-1)
  const crumb = 'cursor-pointer font-semibold text-teal-deep underline underline-offset-4'
  return (
    <Page
      title="Academic structure"
      intro="Open an item to see what is inside it. Copy syllabus text only from the official document."
    >
      {path.length > 0 && (
        <nav aria-label="Location">
          <ol className="flex flex-wrap gap-x-2 gap-y-1">
            <li>
              <button type="button" className={crumb} onClick={() => setPath([])}>
                Universities
              </button>
            </li>
            {path.map((row, i) => (
              <li key={row.id} className="min-w-0">
                <span aria-hidden="true">/ </span>
                {i === path.length - 1 ? (
                  <span aria-current="location">{levels[i]!.name(row)}</span>
                ) : (
                  <button
                    type="button"
                    className={`${crumb} text-left`}
                    onClick={() => setPath(path.slice(0, i + 1))}
                  >
                    {levels[i]!.name(row)}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <Records
        key={`${level.table}${parent?.id}`}
        level={level}
        parent={parent}
        onOpen={(row) => setPath([...path, row])}
      />
      {path.length === 1 && (
        <Records key={`colleges${parent!.id}`} level={colleges} parent={parent} />
      )}
    </Page>
  )
}

function Records({
  level,
  parent,
  onOpen,
}: {
  level: Level
  parent?: Row
  onOpen?: (row: Row) => void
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
  const remove = useAction((id: string) => load(db().from(level.table).delete().eq('id', id)))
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
                          {level.opens ? (
                            <button
                              type="button"
                              onClick={() => onOpen?.(row)}
                              className="cursor-pointer py-1 text-left font-semibold text-navy underline underline-offset-4"
                            >
                              {level.name(row)}
                            </button>
                          ) : (
                            <span className="font-semibold text-navy">{level.name(row)}</span>
                          )}
                          {row.is_active === false && <Badge tone="outline">Hidden</Badge>}
                          {level.note && (
                            <p className="line-clamp-2 text-sm text-slate">{level.note(row)}</p>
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
            className="font-semibold text-teal-deep underline"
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
    return load(
      row
        ? db().from(level.table).update(values).eq('id', row.id)
        : db()
            .from(level.table)
            .insert({ ...values, ...(level.parent && { [level.parent]: parent!.id }) }),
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
