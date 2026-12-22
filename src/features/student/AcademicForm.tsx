import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Select, TextField } from '@/components/ui/fields'
import { useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { db } from '@/lib/supabase'
import {
  type Subject,
  type SyllabusVersion,
  useEnrolment,
  useMySubjects,
  useSubjects,
} from './academics'

type Programme = {
  id: string
  university_id: string
  degree: string
  branch: string
  semesters: number
}
type Structure = {
  universities: { id: string; name: string; short_name: string }[]
  programmes: Programme[]
  versions: SyllabusVersion[]
  institutions: { name: string; university_id: string }[]
}

const useStructure = () =>
  useQuery({
    queryKey: ['structure'],
    queryFn: async (): Promise<Structure> => {
      const [universities, programmes, versions, institutions] = await Promise.all([
        load<Structure['universities']>(
          db()
            .from('universities')
            .select('id, name, short_name')
            .eq('is_active', true)
            .order('name'),
        ),
        load<Programme[]>(
          db()
            .from('programmes')
            .select('id, university_id, degree, branch, semesters')
            .eq('is_active', true)
            .order('degree'),
        ),
        load<SyllabusVersion[]>(db().from('syllabus_versions').select('*')),
        load<Structure['institutions']>(
          db().from('institutions').select('name, university_id').order('name').limit(500),
        ),
      ])
      return { universities, programmes, versions, institutions }
    },
  })

/** Used for onboarding and for editing the profile later. */
export function AcademicForm() {
  const structure = useStructure()
  const subjects = useSubjects()
  const mine = useMySubjects()
  const enrolment = useEnrolment()
  return (
    <Loaded query={structure}>
      {(tree) => (
        <Loaded query={subjects}>
          {(all) => (
            <Loaded query={mine}>
              {(chosen) => (
                <Loaded query={enrolment}>
                  {(current) => (
                    <Form
                      tree={tree}
                      subjects={all}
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
  subjects,
  chosen,
  current,
}: {
  tree: Structure
  subjects: Subject[]
  chosen: string[]
  current: ReturnType<typeof useEnrolment>['data']
}) {
  const me = useMe()
  const first =
    tree.programmes.find((p) => p.id === current?.version.programme_id) ?? tree.programmes[0]
  const thisYear = new Date().getFullYear()
  const [university, setUniversity] = useState(first?.university_id ?? '')
  const [programmeId, setProgramme] = useState(first?.id ?? '')
  const [year, setYear] = useState(String(current?.admission_year ?? thisYear - 1))
  const [picked, setPicked] = useState(chosen)

  const programme = tree.programmes.find((p) => p.id === programmeId)
  const version = tree.versions
    .filter(
      (v) =>
        v.programme_id === programmeId &&
        Number(year) >= v.from_year &&
        (v.to_year === null || Number(year) <= v.to_year),
    )
    .sort((a, b) => b.from_year - a.from_year)[0]
  const offered = subjects.filter((s) => s.syllabus_version_id === version?.id)
  const selected = picked.filter((id) => offered.some((s) => s.id === id))

  const save = useAction((form: Record<string, string>) =>
    load(
      db().rpc('save_academic_profile', {
        p_full_name: form.name,
        p_programme: programmeId,
        p_institution: form.institution,
        p_admission_year: Number(year),
        p_semester: Number(form.semester),
        p_subjects: selected,
        p_language: form.language || null,
        p_level: form.level,
        p_confirmed: form.confirmed === 'on',
        p_memory: form.memory === 'on',
      }),
    ),
  )

  if (!first)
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
            setProgramme(
              tree.programmes.find((p) => p.university_id === event.target.value)?.id ?? '',
            )
          }}
          options={tree.universities.map((u) => [u.id, `${u.short_name}: ${u.name}`])}
        />
        <Select
          label="Programme and branch"
          value={programmeId}
          onChange={(event) => setProgramme(event.target.value)}
          options={tree.programmes
            .filter((p) => p.university_id === university)
            .map((p) => [p.id, p.branch ? `${p.degree}, ${p.branch}` : p.degree])}
        />
        <Select
          label="Admission year"
          value={year}
          onChange={(event) => setYear(event.target.value)}
          options={Array.from({ length: 8 }, (_, i) => String(thisYear - i)).map((y) => [y, y])}
          hint="This decides which syllabus applies to you."
        />
        <Select
          label="Current semester"
          name="semester"
          defaultValue={String(current?.semester ?? 1)}
          options={Array.from({ length: programme?.semesters ?? 8 }, (_, i) => String(i + 1)).map(
            (s) => [s, `Semester ${s}`],
          )}
        />
      </div>

      {version ? (
        <ChoiceGroup
          legend="Subjects"
          hint={`From the syllabus “${version.label}”. Choose at least one.`}
        >
          <div className="grid gap-2.5 sm:grid-cols-2">
            {offered.map((subject) => (
              <Choice
                key={subject.id}
                checked={selected.includes(subject.id)}
                onChange={(event) =>
                  setPicked(
                    event.target.checked
                      ? [...picked, subject.id]
                      : picked.filter((id) => id !== subject.id),
                  )
                }
              >
                <span className="font-semibold text-navy">{subject.name}</span>
                <span className="block text-sm text-slate">
                  {subject.code}, semester {subject.semester}
                </span>
              </Choice>
            ))}
          </div>
        </ChoiceGroup>
      ) : (
        <Notice tone="warning">
          We do not have a syllabus for this programme and admission year yet, so we cannot set up
          your account for it. Please check that both are right.
        </Notice>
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
