import type { ComponentType } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { RequireUser } from '@/features/auth/RequireUser'
import { LandingPage } from '@/features/landing/LandingPage'
import { connect, isConfigured } from '@/lib/supabase'
import { NotFoundPage } from './NotFoundPage'
import { PageLoading } from './PageLoading'
import { RootLayout } from './RootLayout'
import { RouteError } from './RouteError'

/** Downloads a page's code only when someone opens it. */
function openPage<Name extends string>(
  path: string,
  load: () => Promise<Record<Name, ComponentType>>,
  name: Name,
): RouteObject {
  return { path, lazy: async () => ({ Component: (await load())[name] }) }
}
/** The same for a page that works with accounts, so the database client comes with it. */
const page: typeof openPage = (path, load, name) => {
  const withDatabase = async () => {
    const [module] = await Promise.all([load(), isConfigured && connect()])
    return module
  }
  return openPage(path, withDatabase, name)
}
const appLayout = async () => ({
  Component: (await import('@/components/layout/AppLayout')).AppLayout,
})

const authPages = () => import('@/features/auth/AuthPages')
const publicPages = () => import('@/features/public/PublicPages')
const legalPages = () => import('@/features/public/LegalPages')
const examPages = () => import('@/features/exam/ExamPages')
const universityPages = () => import('@/features/universities/UniversityPages')
const subjectPages = () => import('@/features/student/SubjectPages')
const classPages = () => import('@/features/student/ClassPages')
const teacherPages = () => import('@/features/teacher/ClassesPages')
const quizPages = () => import('@/features/teacher/QuizPages')
const people = () => import('@/features/admin/PeoplePages')
const documents = () => import('@/features/admin/DocumentPages')
const imports = () => import('@/features/admin/ImportPages')
const paperPage = () => import('@/features/papers/PaperPage')
const examSets = () => import('@/features/admin/QuestionSetPages')
const newsPages = () => import('@/features/news/NewsPages')
const newsReview = () => import('@/features/news/ReviewNews')

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        element: <RootLayout />,
        children: [
          { path: '/', element: <LandingPage /> },
          openPage('/about', publicPages, 'AboutPage'),
          openPage('/features', publicPages, 'FeaturesPage'),
          openPage('/contact', publicPages, 'ContactPage'),
          openPage('/privacy', legalPages, 'PrivacyPage'),
          openPage('/terms', legalPages, 'TermsPage'),
          openPage('/important-questions', examPages, 'StreamsPage'),
          openPage('/important-questions/:stream', examPages, 'StreamPage'),
          openPage('/important-questions/:stream/:year/:code', examPages, 'PaperPage'),
          openPage('/universities', universityPages, 'UniversitiesPage'),
          openPage('/universities/:slug', universityPages, 'UniversityPage'),
          page('/login', authPages, 'LoginPage'),
          page('/register', authPages, 'RegisterPage'),
          page('/forgot-password', authPages, 'ForgotPasswordPage'),
          page('/reset-password', authPages, 'ResetPasswordPage'),
          { path: '/roadmap', element: <Navigate to="/features" replace /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireUser onboarding />,
        children: [
          page('/onboarding', () => import('@/features/student/OnboardingPage'), 'OnboardingPage'),
        ],
      },
      {
        element: <RequireUser />,
        children: [
          {
            lazy: appLayout,
            children: [
              page('/app', () => import('@/features/student/DashboardPage'), 'DashboardPage'),
              page('/app/tutor/:id?', () => import('@/features/student/TutorPage'), 'TutorPage'),
              page('/app/snap', () => import('@/features/student/SnapPage'), 'SnapPage'),
              page(
                '/app/practice',
                () => import('@/features/student/PracticePage'),
                'PracticePage',
              ),
              page('/app/papers', () => import('@/features/papers/PapersPage'), 'PapersPage'),
              page(
                '/app/papers/add',
                () => import('@/features/papers/AddPapersPage'),
                'AddPapersPage',
              ),
              page(
                '/app/papers/report',
                () => import('@/features/papers/ReportPage'),
                'ReportPage',
              ),
              page('/app/papers/:id', paperPage, 'PaperPage'),
              page('/app/news', newsPages, 'NewsPage'),
              page('/app/news/:id', newsPages, 'NewsItemPage'),
              page(
                '/app/notifications',
                () => import('@/features/news/NotificationsPage'),
                'NotificationsPage',
              ),
              page('/app/quizzes', () => import('@/features/student/QuizzesPage'), 'QuizzesPage'),
              page(
                '/app/attempt/:id',
                () => import('@/features/student/AttemptPage'),
                'AttemptPage',
              ),
              page('/app/history', () => import('@/features/student/HistoryPage'), 'HistoryPage'),
              page(
                '/app/progress',
                () => import('@/features/student/ProgressPage'),
                'ProgressPage',
              ),
              page('/app/important-questions', examPages, 'StreamsPage'),
              page('/app/important-questions/:stream', examPages, 'StreamPage'),
              page('/app/important-questions/:stream/:year/:code', examPages, 'PaperPage'),
              page('/app/subjects', subjectPages, 'SubjectsPage'),
              page('/app/subjects/:id', subjectPages, 'SubjectPage'),
              page('/app/classes', classPages, 'ClassesPage'),
              page('/app/classes/:id', classPages, 'ClassPage'),
              page('/app/assignments/:id', classPages, 'AssignmentPage'),
              page('/app/profile', () => import('@/features/student/ProfilePage'), 'ProfilePage'),
              page(
                '/app/settings',
                () => import('@/features/student/SettingsPage'),
                'SettingsPage',
              ),
              {
                element: <RequireUser role="teacher" />,
                children: [
                  page('/teach', teacherPages, 'TeacherHomePage'),
                  page('/teach/classes', teacherPages, 'TeacherClassesPage'),
                  page('/teach/classes/:id/:tab?', teacherPages, 'TeacherClassPage'),
                  page('/teach/assignments/:id', teacherPages, 'TeacherAssignmentPage'),
                  page('/teach/profile', teacherPages, 'TeacherProfilePage'),
                  page(
                    '/teach/questions',
                    () => import('@/features/teacher/QuestionsPage'),
                    'QuestionsPage',
                  ),
                  page('/teach/quizzes', quizPages, 'TeacherQuizzesPage'),
                  page('/teach/quizzes/new', quizPages, 'QuizEditorPage'),
                  page('/teach/quizzes/:id', quizPages, 'QuizEditorPage'),
                  page('/teach/quizzes/:id/print', quizPages, 'QuizPrintPage'),
                ],
              },
              {
                element: <RequireUser role="reviewer" />,
                children: [
                  page('/admin', () => import('@/features/admin/HomePage'), 'AdminHomePage'),
                  page(
                    '/admin/papers',
                    () => import('@/features/papers/PapersToReview'),
                    'PapersToReview',
                  ),
                  page('/admin/papers/:id', paperPage, 'PaperPage'),
                  page('/admin/news', newsReview, 'ReviewNewsPage'),
                  page('/admin/news/:id', newsReview, 'ReviewNewsItemPage'),
                  page('/admin/important-questions', examSets, 'QuestionSetsPage'),
                  page('/admin/important-questions/:id', examSets, 'QuestionSetPage'),
                  page(
                    '/admin/reports',
                    () => import('@/features/admin/ReportsPage'),
                    'ReportsPage',
                  ),
                  page('/admin/logs', () => import('@/features/admin/LogsPage'), 'LogsPage'),
                ],
              },
              {
                element: <RequireUser role="admin" />,
                children: [
                  page('/admin/users', people, 'UsersPage'),
                  page('/admin/users/:id', () => import('@/features/admin/UserPage'), 'UserPage'),
                  page('/admin/teachers', people, 'TeacherApplicationsPage'),
                  page('/admin/news/new', newsReview, 'NewNewsItemPage'),
                  page(
                    '/admin/news/sources',
                    () => import('@/features/news/SourcesPage'),
                    'SourcesPage',
                  ),
                  page('/admin/classes', people, 'AllClassesPage'),
                  page(
                    '/admin/academic',
                    () => import('@/features/admin/AcademicPage'),
                    'AcademicPage',
                  ),
                  page('/admin/imports', imports, 'ImportsPage'),
                  page('/admin/imports/:id', imports, 'ImportPage'),
                  page('/admin/documents', documents, 'DocumentsPage'),
                  page('/admin/documents/:id', documents, 'DocumentPage'),
                  page(
                    '/admin/questions',
                    () => import('@/features/admin/QuestionBankPage'),
                    'QuestionBankPage',
                  ),
                  page('/admin/usage', () => import('@/features/admin/UsagePage'), 'UsagePage'),
                  page('/admin/work', () => import('@/features/admin/WorkPage'), 'WorkPage'),
                ],
              },
              {
                element: <RequireUser role="owner" />,
                children: [
                  page(
                    '/admin/ai',
                    () => import('@/features/admin/AiSettingsPage'),
                    'AiSettingsPage',
                  ),
                  page(
                    '/admin/settings',
                    () => import('@/features/admin/PlatformSettingsPage'),
                    'PlatformSettingsPage',
                  ),
                  page(
                    '/admin/security',
                    () => import('@/features/admin/SecurityPage'),
                    'SecurityPage',
                  ),
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]
