import { useState } from 'react'
import { browserStore } from '@/lib/browserStore'
import { Notice } from '@/components/ui/feedback'
import { type OptionGroup, Select } from '@/components/ui/fields'
import {
  admissionYears,
  type Stream,
  streamName,
  type TermKind,
  termName,
  universityName,
  type Subject,
  useStreams,
  useSubject,
  useVersionSubjects,
  versionFor,
} from '@/features/student/academics'

const LAST = 'last-subject'

/** The subject this person worked with last, so the next page can start with it. */
export function useLastSubject() {
  const [subject, setSubject] = useState(() => browserStore.get(LAST) ?? '')
  return [
    subject,
    (id: string) => {
      setSubject(id)
      if (id) browserStore.set(LAST, id)
    },
  ] as const
}

/** Puts items with the same heading into one group of a drop-down list. */
function grouped<T>(
  items: T[],
  heading: (item: T) => string,
  option: (item: T) => [string, string],
) {
  const groups = new Map<string, [string, string][]>()
  for (const item of items) {
    const name = heading(item)
    groups.set(name, [...(groups.get(name) ?? []), option(item)])
  }
  return [...groups].map(([group, options]): OptionGroup => ({ group, options }))
}
export const streamOptions = (streams: Stream[]) =>
  grouped(
    streams,
    (stream) => [universityName(stream.universities), stream.area].filter(Boolean).join(': '),
    (stream) => [stream.id, streamName(stream)],
  )
const subjectOptions = (subjects: Subject[], kind: TermKind) =>
  grouped(
    subjects,
    (subject) => termName(kind, subject.semester),
    (subject) => [subject.id, `${subject.name} (${subject.code})`],
  )

/** Finds one subject among all streams: first the stream, then its syllabus, then the subject. */
export function SubjectPicker({
  value,
  onChange,
  optional = false,
  className = '',
}: {
  /** The id of the chosen subject, or an empty string. */
  value: string
  onChange: (subject: string) => void
  /** Lets people continue without a subject. */
  optional?: boolean
  className?: string
}) {
  const streams = useStreams()
  const current = useSubject(value)
  const [opened, setOpened] = useState('')
  const version = current.data?.syllabus_version_id ?? opened
  const subjects = useVersionSubjects(version || undefined)
  const stream = streams.data?.find((s) => s.versions.some((v) => v.id === version))

  function open(next: string | undefined) {
    setOpened(next ?? '')
    onChange('')
  }
  if (streams.error) return <Notice tone="error">{streams.error.message}</Notice>
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${className}`}>
      <Select
        label="Stream"
        value={stream?.id ?? ''}
        required={!optional}
        onChange={(event) => {
          const next = streams.data?.find((s) => s.id === event.target.value)
          // Most classes are in their second year or later, so start with their syllabus.
          open((versionFor(next, new Date().getFullYear() - 1) ?? next?.versions.at(-1))?.id)
        }}
        options={[
          ['', optional ? 'No subject' : 'Choose a stream'],
          ...streamOptions((streams.data ?? []).filter((s) => s.versions.length)),
        ]}
      />
      {stream && stream.versions.length > 1 && (
        <Select
          label="Syllabus"
          value={version}
          onChange={(event) => open(event.target.value)}
          options={stream.versions.map((v) => [v.id, `Admitted ${admissionYears(v)}`])}
        />
      )}
      {stream && (
        <Select
          label="Subject"
          value={value}
          required
          onChange={(event) => onChange(event.target.value)}
          options={[
            ['', subjects.isPending ? 'Loading' : 'Choose a subject'],
            ...subjectOptions(subjects.data ?? [], stream.term_kind),
          ]}
        />
      )}
    </div>
  )
}
