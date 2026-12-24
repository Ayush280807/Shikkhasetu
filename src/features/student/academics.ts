import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMe } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { openDb } from '@/lib/openDb'
import { db } from '@/lib/supabase'

export type Subject = {
  id: string
  name: string
  code: string
  semester: number
  /** Papers of one syllabus with the same group are alternatives. Empty for compulsory papers. */
  elective_group: string
  /** Null for a subject that the student added, because its syllabus is not here yet. */
  syllabus_version_id: string | null
}
export type Topic = { id: string; name: string; unit_id: string }
export type Unit = {
  id: string
  number: number
  title: string
  content: string
  hours: number | null
  topics: Topic[]
}
/** How far a record has been checked. The database explains each value in the same words. */
export type Verification = 'verified' | 'approved' | 'imported' | 'unverified' | 'archived'
export type SyllabusVersion = {
  id: string
  programme_id: string
  /** Only for the own syllabus of an autonomous college. */
  institution_id: string | null
  label: string
  official_code: string
  from_year: number
  to_year: number | null
  source_url: string
  source_status: string
  notes: string
  verification: Verification
}
/** Most courses count in semesters, some in years. */
export type TermKind = 'semester' | 'year'
export const termName = (kind: TermKind | undefined, number: number) =>
  `${kind === 'year' ? 'Year' : 'Semester'} ${number}`
/** The code of a paper and when it is taught. */
export function usePaperNote() {
  const streams = useStreams().data
  return (subject: Pick<Subject, 'code' | 'semester' | 'syllabus_version_id'>) => {
    const kind = streams?.find((stream) =>
      stream.versions.some((version) => version.id === subject.syllabus_version_id),
    )?.term_kind
    const term = termName(kind, subject.semester)
    return subject.code ? `${subject.code}, ${term.toLowerCase()}` : term
  }
}
export const isChecked = (record: { verification: Verification }) =>
  record.verification === 'verified' || record.verification === 'approved'

export type UniversityName = { name: string; short_name: string; slug: string | null }

/** A programme and branch, such as B.Tech in Civil Engineering, with all its syllabus versions. */
export type Stream = {
  id: string
  university_id: string
  degree: string
  branch: string
  semesters: number
  term_kind: TermKind
  /** Used in web addresses. A stream without one has no public pages. */
  slug: string | null
  short_name: string
  area: string
  universities: UniversityName
  versions: SyllabusVersion[]
}
/** How written examinations are built. The database accepts no other shape. */
export type ExamPattern = {
  marks: number
  /** Missing when the official document does not say it. */
  minutes?: number
  groups: { name: string; marks: number; ask: number; answer: number }[]
  source_url: string
}
export type Enrolment = {
  university_id: string
  /** Null when the college or the course is not in the list. Then only its name is known. */
  institution_id: string | null
  institution_name: string
  programme_id: string | null
  programme_name: string
  /** Null while ShikkhaSetu has no syllabus for the course. */
  syllabus_version_id: string | null
  semester: number
  admission_year: number
  lateral_entry: boolean
}

// Everything here is public, so visitors use the same requests. Only these columns are open to them.
const subjectColumns = 'id, name, code, semester, elective_group, syllabus_version_id'
const versionColumns =
  'id, programme_id, institution_id, label, official_code, from_year, to_year, source_url, source_status, notes, verification'
export const RARELY_CHANGES = 10 * 60_000

/** Every stream that has a syllabus, with its versions, oldest version first. */
export const streamsQuery = queryOptions({
  queryKey: ['streams'],
  staleTime: RARELY_CHANGES,
  queryFn: async () => {
    const [streams, versions] = await Promise.all([
      load<Omit<Stream, 'versions'>[]>(
        openDb()
          .from('programmes')
          .select(
            'id, university_id, degree, branch, semesters, term_kind, slug, short_name, area, universities (name, short_name, slug)',
          )
          .eq('is_active', true)
          .eq('has_syllabus', true)
          .order('area')
          .order('branch')
          .order('slug'),
      ),
      load<SyllabusVersion[]>(
        openDb()
          .from('syllabus_versions')
          .select(versionColumns)
          .is('institution_id', null)
          .neq('verification', 'archived')
          .order('from_year'),
      ),
    ])
    return streams.map((stream): Stream => ({
      ...stream,
      versions: versions.filter((version) => version.programme_id === stream.id),
    }))
  },
})
export const useStreams = () => useQuery(streamsQuery)

/** The full name of a university, or the short one where the full one does not fit. */
export const universityName = (university: Pick<UniversityName, 'name' | 'short_name'>) =>
  university.name.length > 40 ? university.short_name : university.name

/** Such as "CSE: Computer Science & Engineering", "History (B.A. Honours)" or "B.Com. Honours". */
export function streamName({
  short_name,
  degree,
  branch,
}: Pick<Stream, 'short_name' | 'degree' | 'branch'>) {
  if (!short_name) return [degree, branch].filter(Boolean).join(' in ')
  if (degree === 'B.Tech') return `${short_name}: ${branch}`
  const plain = degree.replace(/[()]/g, '')
  return short_name === plain ? plain : `${short_name} (${plain})`
}

/**
 * The syllabus of a batch: the last one that had started when the batch did. The database decides
 * in the same way when a profile is saved (private.version_for).
 */
export const versionOf = (versions: SyllabusVersion[], batch: number, college?: string | null) =>
  versions
    .filter(
      (v) =>
        v.verification !== 'archived' &&
        (!v.institution_id || v.institution_id === college) &&
        batch >= v.from_year &&
        (v.to_year === null || batch <= v.to_year),
    )
    .sort(
      (a, b) =>
        Number(!a.institution_id) - Number(!b.institution_id) ||
        Number(a.verification === 'imported') - Number(b.verification === 'imported') ||
        b.from_year - a.from_year ||
        a.label.localeCompare(b.label),
    )
    .at(0)
export const versionFor = (stream: Stream | undefined, year: number) =>
  stream && versionOf(stream.versions, year)

/** The year in which the current first-year students were admitted. Classes start in July. */
export const academicYear = (date = new Date()) =>
  date.getMonth() < 6 ? date.getFullYear() - 1 : date.getFullYear()

/** The syllabus to show first: most readers are in their second year or later. */
export const usualVersion = (stream: Stream) =>
  versionFor(stream, academicYear() - 1) ?? stream.versions.at(-1)

export const admissionYears = ({
  from_year,
  to_year,
}: Pick<SyllabusVersion, 'from_year' | 'to_year'>) =>
  to_year === null ? `from ${from_year}` : `${from_year} to ${to_year}`

/** The subjects of one syllabus version. There are too many subjects to load all of them. */
export const versionSubjectsQuery = (version: string | undefined) =>
  queryOptions({
    queryKey: ['version-subjects', version],
    enabled: Boolean(version),
    staleTime: RARELY_CHANGES,
    queryFn: () =>
      load<Subject[]>(
        openDb()
          .from('subjects')
          .select(subjectColumns)
          .eq('syllabus_version_id', version!)
          .eq('is_active', true)
          .order('semester')
          .order('code'),
      ),
  })
/** All versions for one course, also the own ones of autonomous colleges. */
export const useCourseVersions = (course: string | undefined) =>
  useQuery({
    queryKey: ['course-versions', course],
    enabled: Boolean(course),
    staleTime: RARELY_CHANGES,
    queryFn: () =>
      load<SyllabusVersion[]>(
        openDb().from('syllabus_versions').select(versionColumns).eq('programme_id', course!),
      ),
  })
export const useVersionSubjects = (version: string | undefined) =>
  useQuery(versionSubjectsQuery(version))

export const useSubject = (id: string | null | undefined) =>
  useQuery({
    queryKey: ['subject-name', id],
    enabled: Boolean(id),
    staleTime: RARELY_CHANGES,
    queryFn: () =>
      load<Subject | null>(
        db().from('subjects').select(subjectColumns).eq('id', id!).maybeSingle(),
      ),
  })

/** The subjects the student chose, and one more if a link or an old conversation needs it. */
export function useMySubjects(extra?: string | null) {
  const { id } = useMe()
  return useQuery({
    queryKey: ['my-subjects', extra || null],
    queryFn: async () => {
      const chosen = await load<{ subject_id: string }[]>(
        db().from('student_subjects').select('subject_id').eq('user_id', id),
      )
      const wanted = new Set(chosen.map((row) => row.subject_id))
      if (extra) wanted.add(extra)
      if (!wanted.size) return []
      return load<Subject[]>(
        db()
          .from('subjects')
          .select(subjectColumns)
          .in('id', [...wanted])
          .order('semester')
          .order('code'),
      )
    },
  })
}

export function useEnrolment() {
  const { id } = useMe()
  return useQuery({
    queryKey: ['enrolment'],
    queryFn: async () => {
      const [row] = await load<Enrolment[]>(
        db()
          .from('student_enrolments')
          .select(
            'university_id, institution_id, institution_name, programme_id, programme_name, syllabus_version_id, semester, admission_year, lateral_entry',
          )
          .eq('user_id', id),
      )
      if (!row) return null
      const version = row.syllabus_version_id
        ? await load<SyllabusVersion>(
            db()
              .from('syllabus_versions')
              .select(versionColumns)
              .eq('id', row.syllabus_version_id)
              .single(),
          )
        : null
      return { ...row, version }
    },
  })
}

type Rule = {
  id: string
  kind: 'move' | 'backlog' | 'bridge'
  rule: string
  source_name: string
  source_url: string
  published_on: string | null
  to_label: string | null
  /** The student's batch has reached the semester from which this rule applies. */
  applies_now: boolean
}
/** Which syllabus applies to the student, and what decided it. */
export type Curriculum = {
  university: { name: string; short_name: string; slug: string | null; website: string }
  college: string
  exam_authority: string
  course: string
  term_kind: TermKind
  semester: number
  admission_year: number
  lateral_entry: boolean
  batch_year: number
  version:
    | (Omit<SyllabusVersion, 'programme_id' | 'institution_id'> & {
        source_name: string
        source_checked_on: string | null
      })
    | null
  own_college: boolean
  later: Pick<SyllabusVersion, 'label' | 'from_year' | 'source_url' | 'verification'> | null
  rules: Rule[]
}
export const useCurriculum = () =>
  useQuery({
    queryKey: ['curriculum'],
    queryFn: () => load<Curriculum | null>(db().rpc('my_curriculum')),
  })

export const useUnits = (subjectId: string | null | undefined) =>
  useQuery({
    queryKey: ['units', subjectId],
    enabled: Boolean(subjectId),
    queryFn: async () => {
      const units = await load<Omit<Unit, 'topics'>[]>(
        db()
          .from('units')
          .select('id, number, title, content, hours')
          .eq('subject_id', subjectId!)
          .order('number'),
      )
      if (!units.length) return []
      const topics = await load<Topic[]>(
        db()
          .from('topics')
          .select('id, name, unit_id')
          .in(
            'unit_id',
            units.map((unit) => unit.id),
          )
          .order('position'),
      )
      return units.map((unit): Unit => ({
        ...unit,
        topics: topics.filter((topic) => topic.unit_id === unit.id),
      }))
    },
  })

export type Dashboard = {
  sessions: {
    id: string
    title: string
    mode: 'explain' | 'practice' | 'test' | 'revise'
    updated_at: string
    subject: string | null
  }[]
  subjects: {
    id: string
    name: string
    code: string
    topics: number
    practised: number
    quizzes: number
    percent: number | null
  }[]
  weak_topics: {
    id: string
    name: string
    subject_id: string
    percent: number
    last_practised_at: string
  }[]
  assignments: { id: string; title: string; due_at: string | null; class_name: string }[]
  totals: { conversations: number; quizzes: number; questions: number }
}
export const useDashboard = () =>
  useQuery({
    queryKey: ['dashboard'],
    queryFn: () => load<Dashboard>(db().rpc('student_dashboard')),
  })

/** Links that open the tutor or practice page with a topic already chosen. */
export const reviseLink = (subject: string, topic: string) =>
  `/app/tutor?${new URLSearchParams({ subject, mode: 'revise', ask: `Help me revise ${topic}.` })}`
export const practiceLink = (subject: string, topic?: string) =>
  `/app/practice?${new URLSearchParams({ subject, ...(topic && { topic }) })}`
