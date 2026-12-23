import { useQuery } from '@tanstack/react-query'
import { load } from './data'
import { type Language, languages } from './format'
import { db, isConfigured } from './supabase'

/** Parts of the website that the owner can close for everyone except the team. */
export const parts = {
  papers: 'PYQ analysis',
  practice: 'Practice and tests',
  classes: 'Classes and teacher tools',
  news: 'University news',
} as const
export type Part = keyof typeof parts

export type Platform = {
  notice: string
  notice_tone: 'info' | 'warning'
  signups_open: boolean
  teacher_applications_open: boolean
  maintenance: boolean
  maintenance_note: string
  closed: Part[]
  languages: Language[]
  notify_about: ('news' | 'papers' | 'syllabus')[]
  news_publishers: 'reviewer' | 'admin' | 'owner'
  papers_per_day: number
  paper_pages_per_day: number
  papers_kept: number
  pictures_kept: number
}

/** The switches that the owner sets for the whole site. The server enforces them too. */
export const usePlatform = () =>
  useQuery({
    queryKey: ['platform'],
    enabled: isConfigured,
    // So that a switch reaches the pages that are already open.
    refetchInterval: 120_000,
    queryFn: () =>
      load<Platform>(
        db()
          .from('platform_settings')
          .select(
            `notice, notice_tone, signups_open, teacher_applications_open, maintenance, maintenance_note, closed, languages,
             notify_about, news_publishers, papers_per_day, paper_pages_per_day, papers_kept, pictures_kept`,
          )
          .single(),
      ),
  })

const addresses: [RegExp, Part][] = [
  [/^\/app\/papers(\/|$)/, 'papers'],
  [/^\/app\/practice(\/|$)/, 'practice'],
  [/^\/(teach|app\/(classes|assignments))(\/|$)/, 'classes'],
  [/^\/app\/news(\/|$)/, 'news'],
]
/** The part of the website that a page belongs to. Most pages belong to none and never close. */
export const partOf = (pathname: string) =>
  addresses.find(([address]) => address.test(pathname))?.[1] ?? null

/** The languages in which the AI answers, with their names. */
export function useLanguages() {
  const offered = usePlatform().data?.languages
  return (Object.entries(languages) as [Language, string][]).filter(
    ([key]) => !offered || offered.includes(key),
  )
}
