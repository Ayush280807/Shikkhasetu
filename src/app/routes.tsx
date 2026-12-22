import type { RouteObject } from 'react-router'
import { LandingPage } from '@/features/landing/LandingPage'
import { NotFoundPage } from './NotFoundPage'
import { PageLoading } from './PageLoading'
import { RootLayout } from './RootLayout'
import { RouteError } from './RouteError'

/**
 * Every page in the app. Pages other than the landing page use `lazy`, so their code is
 * downloaded only when someone visits them.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      { path: '/', element: <LandingPage /> },
      {
        path: '/roadmap',
        lazy: async () => {
          const { RoadmapPage } = await import('@/features/roadmap/RoadmapPage')
          return { Component: RoadmapPage }
        },
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
