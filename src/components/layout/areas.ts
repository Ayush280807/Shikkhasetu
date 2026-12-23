import {
  Activity,
  BookOpen,
  Bot,
  Camera,
  ChartNoAxesColumn,
  ClipboardList,
  Coins,
  FileInput,
  FileSearch,
  FileText,
  Flag,
  GraduationCap,
  History,
  House,
  Library,
  ListChecks,
  type LucideIcon,
  Newspaper,
  PencilLine,
  School,
  Settings,
  SlidersHorizontal,
  UserCheck,
  Users,
} from 'lucide-react'
import { covers, isStaff, type Role } from '@/features/auth/auth'

export type Item = {
  to: string
  label: string
  icon: LucideIcon
  /** Only this exact address counts as open, not the pages below it. */
  end?: boolean
  /** The role that this page of the administration needs. Without one, every administrator. */
  needs?: Role
  /** A shorter name for the bar at the bottom of a phone. Items without one are in the menu. */
  short?: string
}
export type Area = 'app' | 'teach' | 'admin'

/** Every page of the signed-in website, by area and group. */
export const areas: Record<Area, { group: string; items: Item[] }[]> = {
  app: [
    {
      group: '',
      items: [
        { to: '/app', label: 'Dashboard', icon: House, end: true, short: 'Home' },
        { to: '/app/tutor', label: 'AI tutor', icon: Bot, short: 'Tutor' },
        { to: '/app/snap', label: 'Snap & Learn', icon: Camera, short: 'Snap' },
        { to: '/app/news', label: 'University news', icon: Newspaper },
      ],
    },
    {
      group: 'Exams',
      items: [
        {
          to: '/app/important-questions',
          label: 'Important questions',
          icon: ListChecks,
          short: 'Exams',
        },
        { to: '/app/papers', label: 'PYQ analysis', icon: FileSearch },
        { to: '/app/practice', label: 'Practice', icon: PencilLine, short: 'Practice' },
        { to: '/app/quizzes', label: 'Quizzes and results', icon: ClipboardList },
      ],
    },
    {
      group: 'Your studies',
      items: [
        { to: '/app/classes', label: 'My classes', icon: Users },
        { to: '/app/subjects', label: 'Subjects', icon: BookOpen },
        { to: '/app/progress', label: 'Progress', icon: ChartNoAxesColumn },
        { to: '/app/history', label: 'History', icon: History },
      ],
    },
  ],
  teach: [
    {
      group: '',
      items: [
        { to: '/teach', label: 'Overview', icon: House, end: true, short: 'Home' },
        { to: '/teach/classes', label: 'Classes', icon: Users, short: 'Classes' },
        { to: '/teach/questions', label: 'Questions', icon: PencilLine, short: 'Questions' },
        {
          to: '/teach/quizzes',
          label: 'Quizzes and worksheets',
          icon: ClipboardList,
          short: 'Quizzes',
        },
        { to: '/teach/profile', label: 'Teacher profile', icon: GraduationCap, short: 'Profile' },
      ],
    },
  ],
  admin: [
    {
      group: '',
      items: [
        {
          to: '/admin',
          label: 'Overview',
          icon: House,
          end: true,
          short: 'Home',
          needs: 'reviewer',
        },
      ],
    },
    {
      group: 'People',
      items: [
        { to: '/admin/users', label: 'Users and roles', icon: Users, short: 'Users' },
        { to: '/admin/teachers', label: 'Teacher applications', icon: UserCheck },
        { to: '/admin/classes', label: 'All classes', icon: School },
      ],
    },
    {
      group: 'Content',
      items: [
        { to: '/admin/academic', label: 'Academic structure', icon: BookOpen },
        { to: '/admin/imports', label: 'Imports', icon: FileInput },
        { to: '/admin/documents', label: 'Documents', icon: FileText },
        { to: '/admin/questions', label: 'Question bank', icon: Library },
        {
          to: '/admin/news',
          label: 'University news',
          icon: Newspaper,
          needs: 'reviewer',
        },
        {
          to: '/admin/papers',
          label: 'Question papers',
          icon: FileSearch,
          needs: 'reviewer',
        },
        {
          to: '/admin/important-questions',
          label: 'Important questions',
          icon: ListChecks,
          needs: 'reviewer',
        },
        {
          to: '/admin/reports',
          label: 'Content reports',
          icon: Flag,
          short: 'Reports',
          needs: 'reviewer',
        },
      ],
    },
    {
      group: 'AI',
      items: [
        {
          to: '/admin/ai',
          label: 'AI settings and budget',
          icon: SlidersHorizontal,
          short: 'AI',
          needs: 'owner',
        },
        { to: '/admin/usage', label: 'AI usage', icon: Coins },
      ],
    },
    {
      group: 'Website',
      items: [
        {
          to: '/admin/settings',
          label: 'Platform settings',
          icon: Settings,
          short: 'Settings',
          needs: 'owner',
        },
        { to: '/admin/logs', label: 'Activity log', icon: Activity, needs: 'reviewer' },
      ],
    },
  ],
}
export const areaNames = { app: 'Learn', teach: 'Teach', admin: 'Admin' } as const

export const areaOf = (pathname: string): Area =>
  pathname.startsWith('/teach') ? 'teach' : pathname.startsWith('/admin') ? 'admin' : 'app'

export const areasFor = (roles: Role[]) =>
  (['app', 'teach', 'admin'] as const).filter(
    (area) => area === 'app' || (area === 'teach' ? roles.includes('teacher') : isStaff(roles)),
  )
/** The pages of an area that someone with these roles can use. */
export const groupsFor = (area: Area, roles: Role[]) =>
  areas[area]
    .map(({ group, items }) => ({
      group,
      items: items.filter((item) => area !== 'admin' || covers(roles, item.needs ?? 'admin')),
    }))
    .filter(({ items }) => items.length)
