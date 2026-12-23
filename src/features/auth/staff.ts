import { useQuery } from '@tanstack/react-query'
import { backend } from '@/lib/data'

type Staff = { is_owner: boolean; has_owner: boolean; owner_is_named: boolean }

/**
 * Tells the server that someone opened the administration. It writes the visit to the activity
 * log, and gives the owner's role to the account whose address is in the server's settings.
 */
export const useStaff = (enabled = true) =>
  useQuery({
    queryKey: ['staff'],
    enabled,
    staleTime: Infinity,
    retry: false,
    queryFn: () => backend<Staff>('account', { action: 'enter' }),
  })
