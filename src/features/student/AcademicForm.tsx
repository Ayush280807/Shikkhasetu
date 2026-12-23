import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Loading, Notice } from '@/components/ui/feedback'
import { Choice, ChoiceGroup, Select, TextField } from '@/components/ui/fields'
import { Finder, type FinderOption } from '@/components/ui/Finder'
import { useMe } from '@/features/auth/auth'
import {
  courseName,
  type University,
  universityKinds,
  useCollegeCourses,
  useColleges,
  useCourses,
  useUniversities,
} from '@/features/universities/universities'
import { load, useAction } from '@/lib/data'
import { languages } from '@/lib/format'
import { useLanguages } from '@/lib/platform'
import { db } from '@/lib/supabase'
import {
  admissionYears,
  type Subject,
  useCourseVersions,
  useEnrolment,
  useMySubjects,
  useVersionSubjects,
  versionOf,
} from './academics'

/** Used for onboarding and for editing the profile later. */
export function AcademicForm() {
  const universities = useUniversities()
  const mine = useMySubjects()
  const enrolment = useEnrolment()
  return (
    <Loaded query={universities}>
      {(all) => (
        <Loaded query={mine}>
          {(chosen) => (
            <Loaded query={enrolment}>
              {(current) => (
                <Form universities={all} chosen={chosen.map((s) => s.id)} current={current} />
              )}
            </Loaded>
          )}
        </Loaded>
      )}
    </Loaded>
  )
}

/** Two answers that are not records: studying at the university itself, and "not in the list". */
const CAMPUS = 'campus'
const OTHER = 'other'
const MOST_TERMS = 10
/** So that everyone finds their language, also without reading English. */
const ownNames: Record<string, string> = { bn: 'Bengali (বাংলা)', hi: 'Hindi (हिन्दी)' }

function Form({
  universities,
  chosen,
  current,
}: {
  universities: University[]
  chosen: string[]
  current: ReturnType<typeof useEnrolment>['data']
}) {
  const me = useMe()
  const answerLanguages = useLanguages()
  const thisYear = new Date().getFullYear()
  const [university, setUniversity] = useState(current?.university_id ?? '')
  const [college, setCollege] = useState(() => {
    if (!current) return ''
    if (current.institution_id) return current.institution_id
    const own = universities.find((u) => u.id === current.university_id)
    return own?.name === current.institution_name ? CAMPUS : OTHER
  })
  const [course, setCourse] = useState(current ? (current.programme_id ?? OTHER) : '')
  const [year, setYear] = useState(current?.admission_year ?? thisYear - 1)
  const [lateral, setLateral] = useState(current?.lateral_entry ?? false)
  const [term, setTerm] = useState(current?.semester ?? 1)
  // Null until the student changes something: then the usual papers of the semester are ticked.
  const [picked, setPicked] = useState<string[] | null>(chosen.length ? chosen : null)

  const colleges = useColleges(university || undefined)
  const courses = useCourses(university || undefined)
  const listedCollege = [CAMPUS, OTHER, ''].includes(college) ? undefined : college
  const offeredThere = useCollegeCourses(listedCollege)
  const programme = courses.data?.find((c) => c.id === course)
  const versions = useCourseVersions(programme?.has_syllabus ? programme.id : undefined)
  const batch = year - Number(lateral)
  // The syllabus stays as it is until something changes that decides it. The database agrees.
  const unchanged =
    current?.version &&
    current.programme_id === course &&
    current.institution_id === (listedCollege ?? null) &&
    current.admission_year - Number(current.lateral_entry) === batch
  const version = unchanged
    ? current.version!
    : versionOf(versions.data ?? [], batch, listedCollege)
  const subjects = useVersionSubjects(version?.id)
  const offered = subjects.data ?? []
  const now = offered.filter((s) => s.semester === term)
  const others = offered.filter((s) => s.semester !== term)
  const selected =
    picked === null
      ? now.filter((s) => !s.elective_group).map((s) => s.id)
      : picked.filter((id) => offered.some((s) => s.id === id))
  const word = programme?.term_kind === 'year' ? 'Year' : 'Semester'
  const own = universities.find((u) => u.id === university)

  const save = useAction((form: Record<string, string>) =>
    load(
      db().rpc('save_study_profile', {
        p_full_name: form.name,
        p_university: university,
        p_programme: programme?.id ?? null,
        p_programme_name: form.course ?? '',
        p_institution: listedCollege ?? null,
        p_institution_name: college === CAMPUS ? own!.name : (form.college ?? ''),
        p_admission_year: year,
        p_lateral: lateral,
        p_semester: term,
        p_subjects: selected,
        p_language: form.language || null,
        p_level: form.level,
        p_confirmed: form.confirmed === 'on',
        p_memory: form.memory === 'on',
      }),
    ),
  )

  const collegeOptions: FinderOption[] = [
    { id: CAMPUS, name: 'The university itself', note: 'I study on its own campus', always: true },
    ...(colleges.data ?? []).map((c) => ({ id: c.id, name: c.name, note: c.district })),
    { id: OTHER, name: 'My college is not in the list', always: true },
  ]
  const known = new Set(offeredThere.data)
  const courseOptions: FinderOption[] = [
    ...(courses.data ?? [])
      .map((c) => ({
        id: c.id,
        name: courseName(c),
        note: c.has_syllabus ? 'Syllabus available' : undefined,
        group: known.has(c.id) ? 'Listed for your college' : c.degree,
      }))
      .sort((a, b) => Number(known.has(b.id)) - Number(known.has(a.id))),
    { id: OTHER, name: 'My course is not in the list', always: true },
  ]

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
          <span className="font-semibold text-heading">{subject.name}</span>
          <span className="block text-sm text-muted">
            {subject.code}, {word.toLowerCase()} {subject.semester}
            {subject.elective_group && ', elective'}
          </span>
        </Choice>
      ))}
    </div>
  )

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>)
      }}
    >
      <TextField
        label="Name"
        name="name"
        defaultValue={me.name}
        autoComplete="name"
        required
        minLength={2}
        maxLength={100}
      />
      <Finder
        label="University"
        required
        value={university}
        onChange={(id) => {
          setUniversity(id)
          setCollege('')
          setCourse('')
          setPicked(null)
        }}
        placeholder="Type its name, such as MAKAUT or Calcutta"
        options={universities.map((u) => ({
          id: u.id,
          name: u.name,
          note: [u.short_name !== u.name && u.short_name, universityKinds[u.kind], u.district]
            .filter(Boolean)
            .join(', '),
        }))}
        hint="The university that holds your examinations and gives your degree."
      />
      {university && (
        <div className="grid items-start gap-x-4 gap-y-6 sm:grid-cols-2">
          <div className="grid gap-4">
            <Finder
              key={`college-${university}`}
              label="College"
              required
              disabled={colleges.isPending}
              placeholder={colleges.isPending ? 'Loading' : 'Type its name or district'}
              value={college}
              onChange={(id) => {
                setCollege(id)
                setPicked(null)
              }}
              options={collegeOptions}
            />
            {college === OTHER && (
              <TextField
                label="Name of your college"
                name="college"
                defaultValue={current?.institution_id ? '' : current?.institution_name}
                required
                minLength={2}
                maxLength={160}
              />
            )}
          </div>
          <div className="grid gap-4">
            <Finder
              key={`course-${university}`}
              label="Course"
              required
              disabled={courses.isPending}
              placeholder={courses.isPending ? 'Loading' : 'Type the degree or subject'}
              value={course}
              onChange={(id) => {
                setCourse(id)
                setPicked(null)
              }}
              options={courseOptions}
            />
            {course === OTHER && (
              <TextField
                label="Name of your course"
                name="course"
                defaultValue={current?.programme_name}
                placeholder="Such as B.A. in Bengali"
                required
                minLength={2}
                maxLength={200}
              />
            )}
          </div>
          <div className="grid gap-3">
            <Select
              label="Admission year"
              value={year}
              onChange={(event) => {
                setYear(Number(event.target.value))
                setPicked(null)
              }}
              options={Array.from({ length: 8 }, (_, i) => String(thisYear - i)).map((y) => [y, y])}
              hint="This decides which syllabus applies to you."
            />
            <Choice
              checked={lateral}
              onChange={(event) => {
                setLateral(event.target.checked)
                setPicked(null)
              }}
            >
              I joined directly in the second year (lateral entry)
            </Choice>
          </div>
          <Select
            label={`Current ${word.toLowerCase()}`}
            value={term}
            onChange={(event) => {
              setTerm(Number(event.target.value))
              setPicked(null)
            }}
            options={Array.from({ length: programme?.semesters ?? MOST_TERMS }, (_, i) =>
              String(i + 1),
            ).map((n) => [n, `${word} ${n}`])}
          />
        </div>
      )}

      {versions.isLoading && <Loading label="Finding your syllabus" />}
      {course && !versions.isLoading && !version && (
        <Notice>
          <p>
            <strong>The official syllabus of this course is not in ShikkhaSetu yet.</strong> You can
            still use the tutor, photos and practice, for the subjects that you add yourself.
            Answers are then general knowledge of the subject, and they say so. When the syllabus of
            your batch is added, it appears in your profile.
          </p>
        </Notice>
      )}
      {version && (
        <Loaded query={subjects}>
          {() => (
            <ChoiceGroup
              legend="Subjects"
              hint={`Your batch follows “${version.label}”, for students admitted ${admissionYears(version)}. The compulsory papers of ${word.toLowerCase()} ${term} are ticked for you. Add your electives, and any paper from another ${word.toLowerCase()} that you still have to pass.`}
            >
              {now.length ? (
                choices(now)
              ) : (
                <Notice>
                  The papers of {word.toLowerCase()} {term} have not been added for this syllabus.
                  {others.length > 0 && ' Choose from another one below, or leave this empty.'}
                </Notice>
              )}
              {others.length > 0 && (
                <details className="mt-3">
                  <summary className="w-fit cursor-pointer py-2 font-semibold text-accent">
                    Papers of other {word.toLowerCase()}s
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
            ...answerLanguages.map(([key, name]) => [key, ownNames[key] ?? name] as const),
            // A choice that is not offered at the moment stays, so that saving does not lose it.
            ...(me.language && !answerLanguages.some(([key]) => key === me.language)
              ? [[me.language, `${languages[me.language]} (not offered now)`] as const]
              : []),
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
        <span className="font-semibold text-heading">
          Let the tutor remember my learning (optional)
        </span>
        <span className="block text-sm text-muted">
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
        disabled={versions.isLoading || (Boolean(version) && subjects.isPending)}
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
      <Link to="/terms" target="_blank" className="text-link">
        terms
      </Link>{' '}
      and{' '}
      <Link to="/privacy" target="_blank" className="text-link">
        privacy policy
      </Link>
      .
    </Choice>
  )
}
