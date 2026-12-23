import { useQuery } from '@tanstack/react-query'
import type { BadgeTone } from '@/components/ui/Badge'
import { load, type Paged } from '@/lib/data'
import { formatAgo } from '@/lib/format'
import { openDb } from '@/lib/openDb'
import { db } from '@/lib/supabase'

export const categories = {
  exam_notice: 'Exam notice',
  exam_schedule: 'Exam schedule',
  form_fill_up: 'Form fill-up',
  admit_card: 'Admit card',
  result: 'Results',
  revaluation: 'Review and re-evaluation',
  backlog: 'Backlog exams',
  registration: 'Registration',
  calendar: 'Academic calendar',
  admission: 'Admission',
  counselling: 'Counselling',
  scholarship: 'Scholarships',
  holiday: 'Holidays',
  syllabus: 'Syllabus and rules',
  circular: 'Other circulars',
}
export type Category = keyof typeof categories
export const categoryOptions = Object.entries(categories)

export type NewsStatus = 'collected' | 'verified' | 'approved' | 'rejected' | 'archived'
export const newsStates: Record<NewsStatus, [text: string, tone: BadgeTone, meaning: string]> = {
  collected: [
    'Awaiting verification',
    'sun',
    'Collected automatically from the official website. Nobody has compared it with the original yet.',
  ],
  verified: [
    'Verified official source',
    'navy',
    'A reviewer compared it with the notice on the official website.',
  ],
  approved: ['Admin approved', 'navy', 'Written or accepted by the team of ShikkhaSetu.'],
  rejected: ['Rejected', 'danger', 'It is not shown to students.'],
  archived: ['Outdated', 'outline', 'It is out of date and only kept for its history.'],
}

type Notice = {
  id: string
  title: string
  description: string
  url: string | null
  document_url: string | null
  category: Category
  published_on: string | null
  retrieved_at: string
  status: NewsStatus
  summary: string
  summary_by_ai: boolean
  from_year: number | null
  to_year: number | null
}
/** One line of the list of a student. */
export type NewsRow = Notice & {
  university: string
  college: string | null
  course: string | null
  is_saved: boolean
  is_read: boolean
}
/** Everything about one notice. */
export type NewsItem = Notice & {
  university_id: string
  institution_id: string | null
  programme_id: string | null
  source_id: string | null
  universities: { name: string; short_name: string; slug: string | null }
  institutions: { name: string } | null
  programmes: { degree: string; branch: string } | null
}
export type Filter = { view: 'mine' | 'saved'; category: string; query: string; page: number }
export const NEWS_SIZE = 20

export const useNews = ({ view, category, query, page }: Filter, size = NEWS_SIZE) =>
  useQuery({
    queryKey: ['news', view, category, query, page, size],
    placeholderData: (before) => before,
    queryFn: () =>
      load<Paged<NewsRow>>(
        db().rpc('my_news', {
          p_view: view,
          p_category: category,
          p_query: query,
          p_from: page * size,
          p_size: size,
        }),
      ),
  })

export const newsColumns =
  'id, university_id, institution_id, programme_id, source_id, title, description, url, document_url, category, published_on, retrieved_at, status, summary, summary_by_ai, from_year, to_year, universities (name, short_name, slug), institutions (name), programmes (degree, branch)'
export const useNewsItem = (id: string | undefined) =>
  useQuery({
    queryKey: ['news', id],
    enabled: Boolean(id),
    queryFn: () =>
      load<NewsItem>(
        db()
          .from('news_items')
          .select(newsColumns)
          .eq('id', id ?? '')
          .single(),
      ),
  })

/** The newest notices of one university, also for visitors without an account. */
export const useLatestNews = (university: string) =>
  useQuery({
    queryKey: ['news', 'latest', university],
    queryFn: () =>
      load<Notice[]>(
        openDb()
          .from('news_items')
          .select(
            'id, title, description, url, document_url, category, published_on, retrieved_at, status, summary, summary_by_ai, from_year, to_year',
          )
          .eq('university_id', university)
          .in('status', ['collected', 'verified', 'approved'])
          .order('retrieved_at', { ascending: false })
          .limit(5),
      ),
  })

/** A page that is read for news. "link" means that only a person can open it. */
export type NewsSource = {
  id: string
  university_id: string
  name: string
  url: string
  way: 'page' | 'feed' | 'link'
  every_hours: number
  is_enabled: boolean
  checked_at: string | null
  succeeded_at: string | null
}
export const useNewsSources = (universities: string[]) =>
  useQuery({
    queryKey: ['news-sources', universities],
    enabled: universities.length > 0,
    queryFn: () =>
      load<NewsSource[]>(
        openDb()
          .from('news_sources')
          .select(
            'id, university_id, name, url, way, every_hours, is_enabled, checked_at, succeeded_at',
          )
          .in('university_id', universities)
          .order('name'),
      ),
  })

export const everyText = (hours: number) =>
  hours === 24 ? 'once a day' : hours < 24 ? `every ${hours} hours` : `every ${hours / 24} days`

const HOUR = 3_600_000
/** Says only what the server has really done. */
export function lastCheck(source: Omit<NewsSource, 'id' | 'university_id' | 'name' | 'url'>) {
  if (source.way === 'link' || !source.is_enabled)
    return 'This page is not checked automatically. Open it yourself from time to time.'
  if (!source.succeeded_at)
    return source.checked_at
      ? 'This page could not be read so far. Open it yourself until then.'
      : 'This page has not been read yet.'
  const ago = `Last read ${formatAgo(source.succeeded_at)}`
  const isLate =
    Date.now() - new Date(source.succeeded_at).getTime() > (2 * source.every_hours + 2) * HOUR
  return isLate
    ? `${ago}, which is longer ago than planned. Also look at the page yourself.`
    : `${ago}. It is read ${everyText(source.every_hours)}.`
}

/** Universities that this person follows besides the own one. */
export const useFollows = () =>
  useQuery({
    queryKey: ['follows'],
    queryFn: async () => {
      const rows = await load<{ university_id: string }[]>(
        db().from('university_follows').select('university_id'),
      )
      return rows.map((row) => row.university_id)
    },
  })

/** Who a notice is meant for, or an empty text when it is for everyone at the university. */
export function audience(item: {
  college?: string | null
  course?: string | null
  from_year: number | null
  to_year: number | null
}) {
  const { from_year: from, to_year: to } = item
  const batches =
    from && to
      ? from === to
        ? `students admitted in ${from}`
        : `students admitted from ${from} to ${to}`
      : from
        ? `students admitted in ${from} or later`
        : to
          ? `students admitted until ${to}`
          : ''
  return [item.course, item.college, batches].filter(Boolean).join(', ')
}

export const markNews = (id: string, marks: { p_saved?: boolean; p_read?: boolean }) =>
  load(db().rpc('mark_news', { p_item: id, ...marks }))

// Notifications ----------------------------------------------------------------------

export type Notification = {
  id: number
  kind: 'news' | 'digest' | 'paper' | 'syllabus' | 'source'
  title: string
  body: string
  link: string
  amount: number
  is_read: boolean
  created_at: string
}
/** Nobody needs a larger number than this. */
export const MOST_UNREAD = 100
export const useUnread = () =>
  useQuery({
    queryKey: ['notifications', 'unread'],
    refetchInterval: 5 * 60_000,
    queryFn: async () => {
      const rows = await load<{ id: number }[]>(
        db().from('notifications').select('id').eq('is_read', false).limit(MOST_UNREAD),
      )
      return rows.length
    },
  })
