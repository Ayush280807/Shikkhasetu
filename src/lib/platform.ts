import { useQuery } from '@tanstack/react-query'
import { load } from './data'
import { db, isConfigured } from './supabase'

export type Platform = {
  notice: string
  notice_tone: 'info' | 'warning'
  signups_open: boolean
  teacher_applications_open: boolean
}

/** The switches that administrators set for the whole site. The server enforces them too. */
export const usePlatform = () =>
  useQuery({
    queryKey: ['platform'],
    enabled: isConfigured,
    queryFn: () =>
      load<Platform>(
        db()
          .from('platform_settings')
          .select('notice, notice_tone, signups_open, teacher_applications_open')
          .single(),
      ),
  })
