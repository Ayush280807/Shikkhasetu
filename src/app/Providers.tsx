import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { UserError } from '@/lib/data'

export function createQueries() {
  // When something is refused, the owner may just have closed the website or a part of it.
  const onError = (error: Error) => {
    if (['maintenance', '42501'].includes((error as UserError).code))
      void queries.invalidateQueries({ queryKey: ['platform'] })
  }
  const queries: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // A refused request will be refused again. Only connection problems are worth retrying.
        retry: (count, error) => count < 1 && (error as UserError).code === 'offline',
      },
    },
  })
  return queries
}

export function Providers({ children, data }: { children: ReactNode; data?: QueryClient }) {
  const [queries] = useState(() => data ?? createQueries())
  return (
    <QueryClientProvider client={queries}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}
