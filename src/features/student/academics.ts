import { useQuery } from '@tanstack/react-query'
import { useMe } from '@/features/auth/auth'
import { load } from '@/lib/data'
import { db } from '@/lib/supabase'

export type Subject = {
  id: string
  name: string
  code: string
  semester: number
  notes: string
  syllabus_version_id: string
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
export type SyllabusVersion = {
  id: string
  programme_id: string
  label: string
  from_year: number
  to_year: number | null
  source_url: string
  source_status: string
  notes: string
  verification: 'verified' | 'unverified'
}
export type Enrolment = {
  syllabus_version_id: string
  institution_name: string
  semester: number
  admission_year: number
}

const subjectColumns = 'id, name, code, semester, notes, syllabus_version_id'

/** All active subjects. Teachers and admins choose from these. */
export const useSubjects = () =>
  useQuery({
    queryKey: ['subjects'],
    queryFn: () =>
      load<Subject[]>(
        db()
          .from('subjects')
          .select(subjectColumns)
          .eq('is_active', true)
          .order('semester')
          .order('code'),
      ),
  })

/** The subjects the signed-in student chose. */
export function useMySubjects() {
  const { id } = useMe()
  return useQuery({
    queryKey: ['my-subjects'],
    queryFn: async () => {
      const chosen = await load<{ subject_id: string }[]>(
        db().from('student_subjects').select('subject_id').eq('user_id', id),
      )
      if (!chosen.length) return []
      return load<Subject[]>(
        db()
          .from('subjects')
          .select(subjectColumns)
          .in(
            'id',
            chosen.map((row) => row.subject_id),
          )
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
          .select('syllabus_version_id, institution_name, semester, admission_year')
          .eq('user_id', id),
      )
      if (!row) return null
      const version = await load<SyllabusVersion>(
        db().from('syllabus_versions').select('*').eq('id', row.syllabus_version_id).single(),
      )
      return { ...row, version }
    },
  })
}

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
