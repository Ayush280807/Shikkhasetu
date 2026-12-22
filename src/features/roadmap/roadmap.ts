export type PhaseStatus = 'done' | 'current' | 'planned'
export type Phase = { number: number; title: string; summary: string; status: PhaseStatus }

/** The public roadmap. Update `status` here and in docs/PROJECT_STATUS.md together. */
export const phases: Phase[] = [
  {
    number: 1,
    title: 'Foundation',
    summary: 'Project setup, design system, landing page and tests.',
    status: 'current',
  },
  {
    number: 2,
    title: 'Accounts',
    summary: 'Google sign-in, student and teacher roles, secure sessions.',
    status: 'planned',
  },
  {
    number: 3,
    title: 'Dashboards',
    summary: 'Home screens for students and teachers.',
    status: 'planned',
  },
  {
    number: 4,
    title: 'AI tutor',
    summary: 'Step-by-step help in three languages, with usage limits and cost controls.',
    status: 'planned',
  },
  {
    number: 5,
    title: 'Academic library',
    summary: 'Reviewed syllabus material that answers can refer to.',
    status: 'planned',
  },
  {
    number: 6,
    title: 'Learning memory',
    summary: 'Optional memory of weak topics that students can view and delete.',
    status: 'planned',
  },
  {
    number: 7,
    title: 'Snap & Learn',
    summary: 'Help with questions from photos and PDFs.',
    status: 'planned',
  },
  {
    number: 8,
    title: 'Practice and quizzes',
    summary: 'Topic practice, answer checking and revision suggestions.',
    status: 'planned',
  },
  {
    number: 9,
    title: 'Teacher tools',
    summary: 'Classes, worksheets, assignments and class progress.',
    status: 'planned',
  },
  {
    number: 10,
    title: 'Administration',
    summary: 'User management, content review and AI cost monitoring.',
    status: 'planned',
  },
  {
    number: 11,
    title: 'Security and load testing',
    summary: 'Permission checks and measured performance under load.',
    status: 'planned',
  },
  {
    number: 12,
    title: 'Launch',
    summary: 'Final checks, deployment and full documentation.',
    status: 'planned',
  },
]
