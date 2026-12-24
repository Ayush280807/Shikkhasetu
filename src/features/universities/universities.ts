import { queryOptions, useQuery } from '@tanstack/react-query'
import type { HeadProps } from '@/components/Head'
import { RARELY_CHANGES, type Verification } from '@/features/student/academics'
import { load } from '@/lib/data'
import { openDb } from '@/lib/openDb'

type Source = {
  verification: Verification
  source_name: string
  source_url: string
  source_checked_on: string | null
  notes: string
}
export type University = Source & {
  id: string
  name: string
  short_name: string
  slug: string | null
  kind: keyof typeof universityKinds
  district: string
  website: string
}
export type College = {
  id: string
  name: string
  district: string
  kind: keyof typeof collegeKinds
  management: string
  website: string
}
export type Course = {
  id: string
  degree: string
  branch: string
  short_name: string
  slug: string | null
  level: string
  /** Null means that the length has not been confirmed yet. */
  semesters: number | null
  term_kind: 'semester' | 'year'
  regulator: string
  has_syllabus: boolean
}
export type Coverage = {
  university_id: string
  /** The furthest step, from 1 to 7. */
  stage: number
  /** Which of the steps are done. One can be missing before a later one. */
  steps: boolean[]
  colleges: number
  courses: number
  courses_with_syllabus: number
  papers: number
  checked_syllabi: number
  question_papers: number
}

export const universityKinds = {
  state: 'State university',
  state_open: 'State open university',
  state_private: 'Private university',
  central: 'Central university',
  deemed: 'Deemed university',
  national: 'Institute of national importance',
}
export const collegeKinds = {
  campus: 'Campus of the university',
  constituent: 'Constituent college',
  affiliated: 'Affiliated college',
  autonomous: 'Autonomous college',
  recognised: 'Recognised centre',
  centre: 'Off-campus centre',
}
export const managements: Record<string, string> = {
  central: 'central government',
  state: 'state government',
  aided: 'government-aided',
  local: 'local body',
  university: 'run by the university',
  private: 'private',
}
/** The steps from a name to a fully supported university. The database works out the current one. */
export const stages = [
  'Identified',
  'Officially verified',
  'Colleges added',
  'Courses added',
  'Syllabus available',
  'Syllabus checked',
  'Fully supported',
]

const columns =
  'id, name, short_name, slug, kind, district, website, verification, source_name, source_url, source_checked_on, notes'
export const universitiesQuery = queryOptions({
  queryKey: ['universities'],
  staleTime: RARELY_CHANGES,
  queryFn: () =>
    load<University[]>(
      openDb().from('universities').select(columns).eq('is_active', true).order('name'),
    ),
})
export const coverageQuery = queryOptions({
  queryKey: ['coverage'],
  staleTime: RARELY_CHANGES,
  queryFn: () => load<Coverage[]>(openDb().rpc('academic_coverage')),
})
export const useUniversities = () => useQuery(universitiesQuery)
export const useCoverage = () => useQuery(coverageQuery)
export const useColleges = (university: string | undefined) =>
  useQuery({
    queryKey: ['colleges', university],
    enabled: Boolean(university),
    staleTime: RARELY_CHANGES,
    queryFn: () =>
      load<College[]>(
        openDb()
          .from('institutions')
          .select('id, name, district, kind, management, website')
          .eq('university_id', university!)
          .eq('is_active', true)
          .order('name'),
      ),
  })
export const useCourses = (university: string | undefined) =>
  useQuery({
    queryKey: ['courses', university],
    enabled: Boolean(university),
    staleTime: RARELY_CHANGES,
    queryFn: () =>
      load<Course[]>(
        openDb()
          .from('programmes')
          .select(
            'id, degree, branch, short_name, slug, level, semesters, term_kind, regulator, has_syllabus',
          )
          .eq('university_id', university!)
          .eq('is_active', true)
          .order('degree')
          .order('branch'),
      ),
  })
/** The ids of the courses that a college is known to offer. */
export const useCollegeCourses = (college: string | undefined) =>
  useQuery({
    queryKey: ['college-courses', college],
    enabled: Boolean(college),
    staleTime: RARELY_CHANGES,
    queryFn: async () =>
      (
        await load<{ programme_id: string }[]>(
          openDb()
            .from('institution_programmes')
            .select('programme_id')
            .eq('institution_id', college!),
        )
      ).map((row) => row.programme_id),
  })

/** The title and description of a university's page, also used for link previews. */
export const universityHead = (u: University): HeadProps => ({
  title: u.name.length > 55 ? u.name : `${u.name}: courses and colleges`,
  description: `${u.name}: ${universityKinds[u.kind]}${u.district ? ` in ${u.district}` : ''}, West Bengal. Courses, colleges and the syllabi that ShikkhaSetu covers for each admission year.`,
})

/** The short name follows only where it says something new, such as "(CSE)". */
export const courseName = ({
  degree,
  branch,
  short_name: short,
}: Pick<Course, 'degree' | 'branch' | 'short_name'>) =>
  [
    degree,
    branch && `in ${branch}`,
    short && short !== branch && short !== degree.replace(/[()]/g, '') && `(${short})`,
  ]
    .filter(Boolean)
    .join(' ')
