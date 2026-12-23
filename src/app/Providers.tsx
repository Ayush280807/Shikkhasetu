import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { UserError } from '@/lib/data'

export const createQueries = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A refused request will be refused again. Only connection problems are worth retrying.
        retry: (count, error) => count < 1 && (error as UserError).code === 'offline',
      },
    },
  })

export function Providers({ children, data }: { children: ReactNode; data?: QueryClient }) {
  const [queries] = useState(() => data ?? createQueries())
  return (
    <QueryClientProvider client={queries}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}
