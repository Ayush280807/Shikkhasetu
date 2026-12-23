import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, KeyRound } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { aiFeatures } from '@/components/AiNotice'
import { type Point, RankedBars, TimeChart } from '@/components/ui/Charts'
import { groupsFor } from '@/components/layout/areas'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Segmented } from '@/components/ui/fields'
import { Card, List, Meter, Page, RowLink, Section, Stat, Stats } from '@/components/ui/Page'
import { Table } from '@/components/ui/Table'
import { useMe } from '@/features/auth/auth'
import { useStaff } from '@/features/auth/staff'
import { load } from '@/lib/data'
import {
  formatAgo,
  formatBytes,
  formatCount,
  formatDate,
  formatUsd,
  percent,
  plural,
} from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { AccountSwitches, AiSwitch, MaintenanceControl, useAiKeys, useAiSettings } from './controls'
import { timerState, useFigures, useWork } from './figures'

type Counts = Record<
  | 'pending_teachers'
  | 'documents_waiting'
  | 'unverified_syllabi'
  | 'unchecked_sets'
  | 'open_reports'
  | 'papers_waiting'
  | 'news_waiting'
  | 'sources_failing'
  | 'jobs_failed'
  | 'spent_usd'
  | 'budget_usd',
  number
>
type System = Record<
  | 'database_bytes'
  | 'file_bytes'
  | 'files'
  | 'accounts'
  | 'unconfirmed'
  | 'suspended'
  | 'administrators'
  | 'administrators_ready'
  | 'answers_24h'
  | 'failures_24h'
  | 'documents_processing'
  | 'documents_failed',
  number
> & { last_answer_at: string | null; last_failure: string | null }
type Activity = {
  active_people: number
  by_day: { day: string; joined: number; active: number; asked: number }[]
  streams: { name: string; students: number }[]
  features: { name: string; requests: number }[]
}
const services: Record<string, string> = { openai: 'OpenAI', compatible: 'Groq' }

/** AI services that a model uses although no key was saved for them. */
function useMissingKeys() {
  const settings = useAiSettings().data
  const keys = useAiKeys().data
  if (!settings || !keys) return []
  const used = settings.models.filter((m) => m.is_enabled && m.provider !== 'builtin')
  return [...new Set(used.map((m) => m.provider as keyof typeof keys))].filter((p) => !keys[p])
}

export function AdminHomePage() {
  const { roles } = useMe()
  return roles.includes('admin') ? <Overview /> : <ReviewerHome />
}

/** Reviewers see only what they can work on. */
function ReviewerHome() {
  const { roles } = useMe()
  const pages = groupsFor('admin', roles).flatMap(({ items }) => items.filter((item) => !item.end))
  return (
    <Page title="Review" intro="Thank you for checking what students learn from.">
      <List>
        {pages.map(({ to, label }) => (
          <li key={to}>
            <RowLink to={to}>
              <span className="font-semibold text-heading">{label}</span>
            </RowLink>
          </li>
        ))}
      </List>
    </Page>
  )
}

/** Without an owner nobody can change the most sensitive settings. */
function OwnerNotice() {
  const staff = useStaff().data
  if (!staff || staff.has_owner) return null
  return (
    <Notice tone="warning">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound aria-hidden="true" className="size-5" />
        This platform has no owner yet
      </p>
      <p className="mt-1">
        {staff.owner_is_named
          ? 'The address in OWNER_ADMIN_EMAIL has no active account with a confirmed email address. Register with it, or correct the address.'
          : 'Save the address of the owner’s account as OWNER_ADMIN_EMAIL in Supabase, under Edge Functions and Secrets. Then open this page with that account.'}{' '}
        Until then nobody can change the AI settings, the platform settings or administrators.
      </p>
    </Notice>
  )
}

function Overview() {
  const isOwner = useMe().roles.includes('owner')
  const overview = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => load<Counts>(db().rpc('admin_overview')),
  })
  const system = useQuery({
    queryKey: ['admin-system'],
    queryFn: () => load<System>(db().rpc('admin_system')),
  })
  return (
    <Page title="Administration" wide>
      <OwnerNotice />
      <div
        className={`grid grid-cols-1 items-start gap-9 xl:gap-8 ${isOwner ? 'xl:grid-cols-[minmax(0,1fr)_24rem]' : ''}`}
      >
        <Section title="Needs your attention">
          <Loaded query={overview}>
            {(data) => <Tasks overview={data} system={system.data} isOwner={isOwner} />}
          </Loaded>
        </Section>
        {isOwner && (
          <Section title="Quick controls">
            <Controls />
          </Section>
        )}
      </div>
      <Platform />
      <Activity />
      <Section title="System">
        <div className="grid grid-cols-1 gap-5">
          <Loaded query={system}>{(data) => <SystemStatus system={data} />}</Loaded>
          {overview.data && (
            <Card>
              <Meter
                label="AI budget used this month"
                value={
                  overview.data.budget_usd > 0
                    ? percent(overview.data.spent_usd, overview.data.budget_usd)
                    : 100
                }
                note={`${formatUsd(overview.data.spent_usd)} of ${formatUsd(overview.data.budget_usd)}, calculated from token prices`}
              />
            </Card>
          )}
        </div>
      </Section>
    </Page>
  )
}

/** What is on the platform and how much it is used. */
function Platform() {
  const figures = useFigures()
  return (
    <Loaded query={figures}>
      {(f) => (
        <>
          <Section title="On the platform">
            <Stats>
              <Stat
                label="Students"
                value={formatCount(f.students)}
                note={`${formatCount(f.study_profiles)} with a study profile`}
              />
              <Stat label="Teachers" value={formatCount(f.teachers)} />
              <Stat
                label="Administrators"
                value={formatCount(f.administrators)}
                note={plural(f.reviewers, 'reviewer')}
              />
              <Stat
                label="Universities"
                value={formatCount(f.universities)}
                note={plural(f.colleges, 'college')}
              />
              <Stat
                label="Courses"
                value={formatCount(f.courses)}
                note={`${formatCount(f.courses_with_syllabus)} with a syllabus`}
              />
              <Stat
                label="Question papers"
                value={formatCount(f.papers)}
                note={`${formatCount(f.papers_shared)} shared, ${formatCount(f.papers_sorted)} analysed by the AI`}
              />
              <Stat
                label="Questions"
                value={formatCount(f.bank_questions)}
                note={`in the bank, ${formatCount(f.paper_questions)} from papers`}
              />
              <Stat
                label="Mock tests"
                value={formatCount(f.mock_tests)}
                note={plural(f.practice_sets, 'practice set')}
              />
            </Stats>
          </Section>
          <Section title="How much it is used">
            <Table
              isNarrow
              label="How much the platform is used"
              headings={['', ...f.use.map((u) => (u.days === 1 ? '24 hours' : `${u.days} days`))]}
              rows={(
                [
                  ['New accounts', 'joined'],
                  ['Active people', 'active'],
                  ['Practice and tests begun', 'tests'],
                  ['Question papers added', 'papers'],
                  ['AI answers', 'answers'],
                  ['Failed AI requests', 'failures'],
                  ['Estimated AI cost', 'usd'],
                ] as const
              ).map(([label, key]) => [
                label,
                ...f.use.map((u) => (key === 'usd' ? formatUsd(u.usd) : formatCount(u[key]))),
              ])}
            />
          </Section>
        </>
      )}
    </Loaded>
  )
}

type TasksProps = { overview: Counts; system?: System; isOwner: boolean }

function Tasks({ overview: o, system, isOwner }: TasksProps) {
  const missing = useMissingKeys()
  const tasks: { label: string; to: string; count?: number; note?: string }[] = [
    ...(isOwner ? missing : []).map((service) => ({
      label: `Save a key for ${services[service]}`,
      to: '/admin/ai',
      note: 'The AI tutor cannot answer before that.',
    })),
    ...[
      { count: o.pending_teachers, label: 'Teacher applications to review', to: '/admin/teachers' },
      { count: o.open_reports, label: 'Reports to answer', to: '/admin/reports' },
      { count: o.papers_waiting, label: 'Question papers to review', to: '/admin/papers' },
      { count: o.news_waiting, label: 'Official notices to review', to: '/admin/news' },
      {
        count: o.sources_failing,
        label: 'Official pages that cannot be read',
        to: '/admin/news/sources',
      },
      { count: o.jobs_failed, label: 'Background work that failed', to: '/admin/work' },
      {
        count: system?.documents_failed ?? 0,
        label: 'Documents that could not be processed',
        to: '/admin/documents?status=failed',
      },
      {
        count: o.documents_waiting,
        label: 'Documents to review',
        to: '/admin/documents?status=review',
      },
      {
        count: o.unverified_syllabi,
        label: 'Syllabus versions to verify',
        to: '/admin/academic',
      },
      {
        count: o.unchecked_sets,
        label: 'Sets of important questions to check',
        to: '/admin/important-questions?show=unverified',
      },
    ].filter((task) => task.count > 0),
  ]
  if (!tasks.length) return <Empty title="Everything is up to date" />
  return (
    <List>
      {tasks.map((task) => (
        <li key={task.label}>
          <RowLink
            to={task.to}
            aside={
              task.count !== undefined && (
                <span className="font-semibold text-heading tabular-nums">
                  {formatCount(task.count)}
                </span>
              )
            }
          >
            <span className="font-semibold text-heading">{task.label}</span>
            {task.note && <span className="block text-sm text-muted">{task.note}</span>}
          </RowLink>
        </li>
      ))}
    </List>
  )
}

function Controls() {
  const settings = useAiSettings()
  const platform = usePlatform()
  return (
    <Card className="grid gap-4">
      <Loaded query={settings}>{({ limits }) => <AiSwitch limits={limits} />}</Loaded>
      <AccountSwitches />
      <MaintenanceControl />
      <p className="border-t border-line pt-4 text-muted">
        {platform.data?.notice
          ? `Everyone sees this notice: “${platform.data.notice}” `
          : 'No notice is shown on the website. '}
        <Link to="/admin/settings" className="text-link">
          {platform.data?.notice ? 'Change the notice' : 'Write a notice'}
        </Link>
      </p>
    </Card>
  )
}

const periods = [
  ['7', '7 days'],
  ['30', '30 days'],
  ['90', '90 days'],
] as const

function Activity() {
  const [days, setDays] = useState<(typeof periods)[number][0]>('30')
  const figures = useQuery({
    queryKey: ['admin-dashboard', days],
    placeholderData: (previous) => previous,
    queryFn: () => load<Activity>(db().rpc('admin_dashboard', { p_days: Number(days) })),
  })
  return (
    <Section
      title="Activity"
      action={
        <Segmented
          legend="Period"
          options={periods}
          value={days}
          onChange={setDays}
          className="w-full sm:w-auto [&_legend]:sr-only"
        />
      }
    >
      <Loaded query={figures}>
        {(data) => {
          const points = (key: 'joined' | 'active' | 'asked'): Point[] =>
            data.by_day.map((row) => ({ label: formatDate(row.day), value: row[key] }))
          const sum = (key: 'joined' | 'asked') =>
            data.by_day.reduce((total, row) => total + row[key], 0)
          return (
            <div className="grid grid-cols-1 gap-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <Figure title="New accounts" value={sum('joined')}>
                  <TimeChart name="New accounts per day" points={points('joined')} />
                </Figure>
                <Figure title="Active people" value={data.active_people}>
                  <TimeChart name="Active people per day" points={points('active')} />
                </Figure>
                <Figure title="AI requests" value={sum('asked')}>
                  <TimeChart name="AI requests per day" points={points('asked')} />
                </Figure>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <Card>
                  <h3 className="mb-4 text-lg font-bold">Students in each stream</h3>
                  {data.streams.length ? (
                    <RankedBars
                      rows={data.streams.map((row) => ({ label: row.name, value: row.students }))}
                    />
                  ) : (
                    <p className="text-muted">Nobody has chosen a stream yet.</p>
                  )}
                </Card>
                <Card>
                  <h3 className="mb-4 text-lg font-bold">What the AI is used for</h3>
                  {data.features.length ? (
                    <RankedBars
                      rows={data.features.map((row) => ({
                        label: aiFeatures[row.name as keyof typeof aiFeatures] ?? row.name,
                        value: row.requests,
                      }))}
                    />
                  ) : (
                    <p className="text-muted">Nobody asked the AI in this period.</p>
                  )}
                </Card>
              </div>
            </div>
          )
        }}
      </Loaded>
    </Section>
  )
}

function Figure({ title, value, children }: { title: string; value: number; children: ReactNode }) {
  return (
    <Card>
      <h3 className="text-muted">{title}</h3>
      <p className="mt-0.5 mb-5 text-3xl font-semibold tracking-tight text-heading">
        {formatCount(value)}
      </p>
      {children}
    </Card>
  )
}

function SystemStatus({ system: s }: { system: System }) {
  const settings = useAiSettings()
  const keys = useAiKeys()
  const missing = useMissingKeys()
  const work = useWork()
  const timer = work.data && timerState(work.data)
  const waiting = work.data?.kinds.reduce((sum, kind) => sum + kind.waiting, 0) ?? 0
  const people = (count: number, words: string, state: string) =>
    count > 0 && (
      <Link key={state} to={`/admin/users?state=${state}`} className="text-link">
        {formatCount(count)} {words}
      </Link>
    )
  const accounts = [
    people(s.unconfirmed, 'without a confirmed email', 'unconfirmed'),
    people(s.suspended, 'suspended', 'suspended'),
  ].filter(Boolean)
  return (
    <dl className="grid grid-cols-1 overflow-hidden panel sm:grid-cols-2 lg:grid-cols-3">
      <Status title="Backend" ok={!keys.error}>
        {keys.isPending
          ? 'Checking'
          : keys.error
            ? `The functions did not answer: ${keys.error.message}`
            : 'The functions answer'}
      </Status>
      <Status
        title="AI service"
        ok={Boolean(settings.data?.limits.is_enabled) && !missing.length && !s.failures_24h}
      >
        {settings.data && !settings.data.limits.is_enabled
          ? 'Switched off'
          : missing.length
            ? `No key for ${missing.map((name) => services[name]).join(' and ')}`
            : s.failures_24h
              ? `${plural(s.failures_24h, 'request')} failed in 24 hours, last: ${s.last_failure ?? 'unknown'}`
              : `${plural(s.answers_24h, 'answer')} in 24 hours`}
        {s.last_answer_at && (
          <span className="block">Last answer {formatAgo(s.last_answer_at)}</span>
        )}
      </Status>
      <Status title="Administrators" ok={s.administrators_ready === s.administrators}>
        Two-step verification is on for {s.administrators_ready} of {s.administrators}
      </Status>
      <Status title="Accounts" ok={!s.unconfirmed}>
        {accounts.length
          ? accounts.map((link, i) => (
              <span key={i} className="block">
                {link}
              </span>
            ))
          : 'Every email address is confirmed'}
      </Status>
      <Status title="Documents" ok={!s.documents_failed}>
        {s.documents_processing || s.documents_failed
          ? `${formatCount(s.documents_processing)} processing, ${formatCount(s.documents_failed)} failed`
          : 'Nothing is waiting to be processed'}
      </Status>
      <Status title="Background work" ok={timer?.[0] ?? true}>
        {timer ? timer[1] : 'Checking'}
        <span className="block">
          <Link to="/admin/work" className="text-link">
            {plural(waiting, 'piece')} of work waiting
          </Link>
        </span>
      </Status>
      <Status title="Storage" ok>
        {formatBytes(s.database_bytes)} in the database, {formatBytes(s.file_bytes)} in{' '}
        {plural(s.files, 'file')}
      </Status>
    </dl>
  )
}

/** One part of the system. The words carry the meaning, the icon only repeats it. */
function Status({ title, ok, children }: { title: string; ok: boolean; children: ReactNode }) {
  const Icon = ok ? CircleCheck : CircleAlert
  return (
    <div className="relative -mr-px -mb-px min-w-0 border-r border-b border-line p-5 pl-13">
      <dt className="font-semibold text-heading">
        <Icon
          aria-hidden="true"
          className={`absolute top-5.5 left-5 size-5 ${ok ? 'text-accent' : 'text-sun-ink'}`}
        />
        {title}
      </dt>
      <dd className="break-words text-muted">{children}</dd>
    </div>
  )
}
