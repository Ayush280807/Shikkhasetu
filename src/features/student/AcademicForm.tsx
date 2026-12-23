import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { streamOptions } from '@/components/SubjectPicker'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Select, TextField } from '@/components/ui/fields'
import { useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { db } from '@/lib/supabase'
import {
  type Stream,
  type Subject,
  useEnrolment,
  useMySubjects,
  useStreams,
  useVersionSubjects,
  versionFor,
} from './academics'

type Structure = {
  universities: { id: string; name: string; short_name: string }[]
  institutions: { name: string; university_id: string }[]
}

const useStructure = () =>
  useQuery({
    queryKey: ['structure'],
    queryFn: async (): Promise<Structure> => {
      const [universities, institutions] = await Promise.all([
        load<Structure['universities']>(
          db()
            .from('universities')
            .select('id, name, short_name')
            .eq('is_active', true)
            .order('name'),
        ),
        load<Structure['institutions']>(
          db().from('institutions').select('name, university_id').order('name').limit(500),
        ),
      ])
      return { universities, institutions }
    },
  })

/** Used for onboarding and for editing the profile later. */
export function AcademicForm() {
  const structure = useStructure()
  const streams = useStreams()
  const mine = useMySubjects()
  const enrolment = useEnrolment()
  return (
    <Loaded query={structure}>
      {(tree) => (
        <Loaded query={streams}>
          {(all) => (
            <Loaded query={mine}>
              {(chosen) => (
                <Loaded query={enrolment}>
                  {(current) => (
                    <Form
                      tree={tree}
                      streams={all}
                      chosen={chosen.map((s) => s.id)}
                      current={current}
                    />
                  )}
                </Loaded>
              )}
            </Loaded>
          )}
        </Loaded>
      )}
    </Loaded>
  )
}

function Form({
  tree,
  streams,
  chosen,
  current,
}: {
  tree: Structure
  streams: Stream[]
  chosen: string[]
  current: ReturnType<typeof useEnrolment>['data']
}) {
  const me = useMe()
  const saved = streams.find((s) => s.id === current?.version.programme_id)
  const thisYear = new Date().getFullYear()
  const [university, setUniversity] = useState(
    saved?.university_id ?? tree.universities[0]?.id ?? '',
  )
  const [streamId, setStream] = useState(saved?.id ?? '')
  const [year, setYear] = useState(String(current?.admission_year ?? thisYear - 1))
  const [semester, setSemester] = useState(String(current?.semester ?? 1))
  // Null until the student changes something: then the usual papers of the semester are ticked.
  const [picked, setPicked] = useState<string[] | null>(chosen.length ? chosen : null)

  const offeredStreams = streams.filter((s) => s.university_id === university)
  const stream = streams.find((s) => s.id === streamId)
  const version = versionFor(stream, Number(year))
  const subjects = useVersionSubjects(version?.id)
  const offered = subjects.data ?? []
  const now = offered.filter((s) => s.semester === Number(semester))
  const others = offered.filter((s) => s.semester !== Number(semester))
  const selected =
    picked === null
      ? now.filter((s) => !s.elective_group).map((s) => s.id)
      : picked.filter((id) => offered.some((s) => s.id === id))

  const save = useAction((form: Record<string, string>) =>
    load(
      db().rpc('save_academic_profile', {
        p_full_name: form.name,
        p_programme: streamId,
        p_institution: form.institution,
        p_admission_year: Number(year),
        p_semester: Number(semester),
        p_subjects: selected,
        p_language: form.language || null,
        p_level: form.level,
        p_confirmed: form.confirmed === 'on',
        p_memory: form.memory === 'on',
      }),
    ),
  )
  const choices = (list: Subject[]) => (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {list.map((subject) => (
        <Choice
          key={subject.id}
          checked={selected.includes(subject.id)}
          onChange={(event) =>
            setPicked(
              event.target.checked
                ? [...selected, subject.id]
                : selected.filter((id) => id !== subject.id),
            )
          }
        >
          <span className="font-semibold text-navy">{subject.name}</span>
          <span className="block text-sm text-slate">
            {subject.code}, semester {subject.semester}
            {subject.elective_group && ', elective'}
          </span>
        </Choice>
      ))}
    </div>
  )

  if (!streams.length)
    return (
      <Notice tone="warning">No programmes have been added yet. Please check back later.</Notice>
    )
  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Name"
          name="name"
          defaultValue={me.name}
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
        />
        <TextField
          label="College"
          name="institution"
          defaultValue={current?.institution_name}
          list="colleges"
          required
          minLength={2}
          maxLength={160}
        />
        <datalist id="colleges">
          {tree.institutions
            .filter((i) => i.university_id === university)
            .map((i) => (
              <option key={i.name} value={i.name} />
            ))}
        </datalist>
        <Select
          label="University"
          value={university}
          onChange={(event) => {
            setUniversity(event.target.value)
            setStream('')
            setPicked(null)
          }}
          options={tree.universities.map((u) => [u.id, `${u.short_name}: ${u.name}`])}
        />
        <Select
          label="Programme and branch"
          value={streamId}
          required
          onChange={(event) => {
            setStream(event.target.value)
            setPicked(null)
          }}
          options={[['', 'Choose your branch'], ...streamOptions(offeredStreams)]}
        />
        <Select
          label="Admission year"
          value={year}
          onChange={(event) => {
            setYear(event.target.value)
            setPicked(null)
          }}
          options={Array.from({ length: 8 }, (_, i) => String(thisYear - i)).map((y) => [y, y])}
          hint="This decides which syllabus applies to you."
        />
        <Select
          label="Current semester"
          value={semester}
          onChange={(event) => {
            setSemester(event.target.value)
            setPicked(null)
          }}
          options={Array.from({ length: stream?.semesters ?? 8 }, (_, i) => String(i + 1)).map(
            (s) => [s, `Semester ${s}`],
          )}
        />
      </div>

      {stream && !version && (
        <Notice tone="warning">
          We do not have a syllabus for this programme and admission year yet, so we cannot set up
          your account for it. Please check that both are right.
        </Notice>
      )}
      {version && (
        <Loaded query={subjects}>
          {() => (
            <ChoiceGroup
              legend="Subjects"
              hint={`From the syllabus “${version.label}”. The compulsory papers of semester ${semester} are ticked for you. Add your electives, and any paper from another semester that you still have to pass.`}
            >
              {now.length ? (
                choices(now)
              ) : (
                <Notice>
                  The papers of semester {semester} have not been added for this syllabus. Choose at
                  least one from another semester below.
                </Notice>
              )}
              {others.length > 0 && (
                <details className="mt-3">
                  <summary className="w-fit cursor-pointer py-2 font-semibold text-teal-deep">
                    Papers of other semesters
                  </summary>
                  <div className="mt-2">{choices(others)}</div>
                </details>
              )}
            </ChoiceGroup>
          )}
        </Loaded>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Answers in"
          name="language"
          defaultValue={me.language ?? ''}
          options={[
            ['', 'The language I write in'],
            ['en', 'English'],
            ['bn', 'Bengali (বাংলা)'],
            ['hi', 'Hindi (हिन्दी)'],
          ]}
          hint="You can ask for another language in any message."
        />
        <Select
          label="Explanations"
          name="level"
          defaultValue={me.level}
          options={[
            ['simple', 'Simple, with everyday examples'],
            ['standard', 'Standard, like a class'],
            ['advanced', 'Advanced and concise'],
          ]}
        />
      </div>

      <Choice name="memory" defaultChecked={me.memory}>
        <span className="font-semibold text-navy">
          Let the tutor remember my learning (optional)
        </span>
        <span className="block text-sm text-slate">
          It uses your weak topics and short notes from earlier conversations to adjust its
          teaching. You can view, delete or switch this off in Settings.
        </span>
      </Choice>
      {!me.onboarded && <Consent />}
      <ActionError error={save.error} />
      {save.isSuccess && <Notice tone="success">Your profile has been saved.</Notice>}
      <Button
        type="submit"
        busy={save.isPending}
        disabled={!version || !selected.length}
        className="justify-self-start"
      >
        {me.onboarded ? 'Save changes' : 'Start learning'}
      </Button>
    </form>
  )
}

/** Asked once, when someone sets up their profile. */
export function Consent() {
  return (
    <Choice name="confirmed" required>
      I am 18 or over, and I accept the{' '}
      <Link
        to="/terms"
        target="_blank"
        className="font-semibold text-teal-deep underline underline-offset-4"
      >
        terms
      </Link>{' '}
      and{' '}
      <Link
        to="/privacy"
        target="_blank"
        className="font-semibold text-teal-deep underline underline-offset-4"
      >
        privacy policy
      </Link>
      .
    </Choice>
  )
}
