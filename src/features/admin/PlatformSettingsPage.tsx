import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Loaded, Notice } from '@/components/ui/feedback'
import { Segmented, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, Page, Section } from '@/components/ui/Page'
import { Switch } from '@/components/ui/Switch'
import { load, useAction } from '@/lib/data'
import { formatCount, languages, plural } from '@/lib/format'
import { type Part, parts, type Platform, usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { AccountSwitches, MaintenanceControl, savePlatform } from './controls'
import { useFigures } from './figures'

export function PlatformSettingsPage() {
  const settings = usePlatform()
  return (
    <Page
      title="Platform settings"
      wide
      intro={
        <>
          Only you can change these settings. Every change is written to the{' '}
          <Link to="/admin/logs?kind=settings" className="text-link">
            activity log
          </Link>
          .
        </>
      }
    >
      <Loaded query={settings}>
        {(saved) => (
          <div className="grid grid-cols-1 gap-9 xl:grid-cols-2 xl:gap-x-8">
            <div className="grid min-w-0 content-start gap-9">
              <Section title="Access">
                <Card className="grid gap-4">
                  <AccountSwitches />
                  <MaintenanceControl />
                </Card>
              </Section>
              <Section title="Parts of the website">
                <Parts saved={saved} />
              </Section>
              <Section title="Limits for one student">
                <Limits saved={saved} />
              </Section>
              <Section title="Academic coverage">
                <Coverage />
              </Section>
            </div>
            <div className="grid min-w-0 content-start gap-9">
              <Section title="Notice for everyone">
                <NoticeForm saved={saved} />
              </Section>
              <Section title="Languages of the AI">
                <Languages saved={saved} />
              </Section>
              <Section title="Notifications">
                <Notifications saved={saved} />
              </Section>
              <Section title="Publishing university news">
                <Publishers saved={saved} />
              </Section>
              <Section title="Security">
                <SignOutEverybody />
              </Section>
            </div>
          </div>
        )}
      </Loaded>
    </Page>
  )
}

const more = 'border-t border-line pt-4 text-sm text-muted'

const partNotes: Record<Part, ReactNode> = {
  papers: 'Adding question papers, their analysis and mock papers.',
  practice: 'Off means that no new practice or test begins. One that has begun can be finished.',
  classes: 'Classes, assignments and all pages for teachers.',
  news: 'Official notices for students and visitors. Off also stops reading the official pages.',
}

function Parts({ saved }: { saved: Platform }) {
  const save = useAction(savePlatform)
  return (
    <Card className="grid gap-4">
      {(Object.keys(parts) as Part[]).map((part) => (
        <Switch
          key={part}
          label={parts[part]}
          note={partNotes[part]}
          checked={!saved.closed.includes(part)}
          busy={save.isPending}
          onChange={(isOpen) =>
            save.mutate({
              closed: isOpen
                ? saved.closed.filter((other) => other !== part)
                : [...saved.closed, part],
            })
          }
        />
      ))}
      <ActionError error={save.error} />
      <p className={more}>
        A closed part stays open for the team, and nothing in it is lost. The AI and each of its
        features are switched in{' '}
        <Link to="/admin/ai" className="text-link">
          AI settings and budget
        </Link>
        . Important questions are public pages, so they stay open.
      </p>
    </Card>
  )
}

const limits = [
  ['papers_per_day', 'Question papers added a day', 100],
  ['paper_pages_per_day', 'Pages read by the AI a day', 400],
  ['papers_kept', 'Question papers kept', 500],
  ['pictures_kept', 'Pictures kept in Snap & Learn', 500],
] as const

function Limits({ saved }: { saved: Platform }) {
  const save = useAction((form: FormData) =>
    savePlatform(Object.fromEntries(limits.map(([name]) => [name, Number(form.get(name))]))),
  )
  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate(new FormData(event.currentTarget))
        }}
      >
        <div className="grid items-end gap-4 sm:grid-cols-2">
          {limits.map(([name, label, most]) => (
            <TextField
              key={name}
              label={label}
              name={name}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={most}
              defaultValue={saved[name]}
              hint={`1 to ${most}`}
            />
          ))}
        </div>
        <ActionError error={save.error} />
        {save.isSuccess && <Notice tone="success">Saved.</Notice>}
        <Button type="submit" busy={save.isPending} className="justify-self-start">
          Save limits
        </Button>
      </form>
      <p className={`mt-5 ${more}`}>
        Teachers and the team can add 100 papers with 400 pages a day. How often somebody can ask
        the AI is set in{' '}
        <Link to="/admin/ai" className="text-link">
          AI settings and budget
        </Link>
        , or for one person on the page of the account.
      </p>
    </Card>
  )
}

/** What students can choose is decided for each record, so this only shows the way. */
function Coverage() {
  const figures = useFigures()
  return (
    <Card>
      <Loaded query={figures}>
        {(f) => (
          <p>
            Students can choose from {plural(f.universities, 'university', 'universities')},{' '}
            {plural(f.colleges, 'college')} and {plural(f.courses, 'course')}.{' '}
            {formatCount(f.courses_with_syllabus)} of the courses have a syllabus.
          </p>
        )}
      </Loaded>
      <p className="mt-3">
        Open a record in the{' '}
        <Link to="/admin/academic" className="text-link">
          academic structure
        </Link>{' '}
        to decide whether students can choose it, or bring in more records with an{' '}
        <Link to="/admin/imports" className="text-link">
          import
        </Link>
        .
      </p>
    </Card>
  )
}

function NoticeForm({ saved }: { saved: Platform }) {
  const [notice, setNotice] = useState(saved.notice)
  const [tone, setTone] = useState(saved.notice_tone)
  const save = useAction(() => savePlatform({ notice: notice.trim(), notice_tone: tone }))
  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <TextArea
          label="Notice"
          name="notice"
          rows={2}
          maxLength={300}
          value={notice}
          onChange={(event) => setNotice(event.target.value)}
          hint="Shown at the top of every signed-in page, for example before maintenance. Leave it empty to show nothing."
        />
        <Segmented
          legend="Kind of notice"
          className="max-w-sm"
          value={tone}
          onChange={setTone}
          options={[
            ['info', 'Information'],
            ['warning', 'Warning'],
          ]}
        />
        {notice.trim() && (
          <div>
            <p className="mb-1.5 text-sm text-muted">This is how it looks:</p>
            <Notice tone={tone}>{notice}</Notice>
          </div>
        )}
        <ActionError error={save.error} />
        {save.isSuccess && <Notice tone="success">Saved.</Notice>}
        <Button type="submit" busy={save.isPending} className="justify-self-start">
          Save notice
        </Button>
      </form>
    </Card>
  )
}

function Languages({ saved }: { saved: Platform }) {
  const save = useAction(savePlatform)
  return (
    <Card className="grid gap-4">
      <p>The AI always answers in English. These are the other languages it offers.</p>
      {(['bn', 'hi'] as const).map((language) => (
        <Switch
          key={language}
          label={languages[language]}
          note="Off means that questions in this language are answered in English."
          checked={saved.languages.includes(language)}
          busy={save.isPending}
          onChange={(isOffered) =>
            save.mutate({
              languages: isOffered
                ? [...saved.languages, language]
                : saved.languages.filter((other) => other !== language),
            })
          }
        />
      ))}
      <ActionError error={save.error} />
    </Card>
  )
}

const topics = {
  news: ['University news', 'When an official notice is published.'],
  papers: ['Question papers', 'When a paper was read, needs help or was reviewed.'],
  syllabus: ['Changes of a syllabus', 'When an official rule moves a batch to another syllabus.'],
} as const

function Notifications({ saved }: { saved: Platform }) {
  const save = useAction(savePlatform)
  return (
    <Card className="grid gap-4">
      {(Object.keys(topics) as (keyof typeof topics)[]).map((topic) => (
        <Switch
          key={topic}
          label={topics[topic][0]}
          note={topics[topic][1]}
          checked={saved.notify_about.includes(topic)}
          busy={save.isPending}
          onChange={(isOn) =>
            save.mutate({
              notify_about: isOn
                ? [...saved.notify_about, topic]
                : saved.notify_about.filter((other) => other !== topic),
            })
          }
        />
      ))}
      <ActionError error={save.error} />
      <p className={more}>
        Notifications appear on the website. Everyone also chooses for themselves what they are told
        about.
      </p>
    </Card>
  )
}

const publishers = {
  reviewer: 'Reviewers and administrators can mark a notice as verified.',
  admin: 'Reviewers can still sort out notices, but only administrators publish them.',
  owner: 'Only you publish notices, and only you change the official pages they come from.',
}

function Publishers({ saved }: { saved: Platform }) {
  const save = useAction(savePlatform)
  return (
    <Card className="grid gap-3">
      <Select
        label="Who can publish"
        value={saved.news_publishers}
        disabled={save.isPending}
        onChange={(event) =>
          save.mutate({ news_publishers: event.target.value as Platform['news_publishers'] })
        }
        options={[
          ['reviewer', 'Reviewers and administrators'],
          ['admin', 'Only administrators'],
          ['owner', 'Only you'],
        ]}
      />
      <p className="text-muted">{publishers[saved.news_publishers]}</p>
      <ActionError error={save.error} />
    </Card>
  )
}

/** For the moment when a password or a device was stolen. */
function SignOutEverybody() {
  const end = useAction(() => load<number>(db().rpc('end_all_sessions')))
  return (
    <Card className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-48 flex-1">
          <p className="font-semibold text-heading">Log everyone out</p>
          <p className="text-sm text-muted">
            Ends every login except yours, for example after a password was stolen.
          </p>
        </div>
        <ConfirmButton
          label="Log everyone out"
          title="Log everyone out?"
          confirm="Log everyone out"
          busy={end.isPending}
          onConfirm={() => end.mutate()}
        >
          Every student, teacher and member of the team has to log in again. Your own logins stay.
          Pages that are open now stop working at once. Nothing they saved is lost.
        </ConfirmButton>
      </div>
      <ActionError error={end.error} />
      {end.isSuccess && (
        <Notice tone="success">
          {end.data ? `${plural(end.data, 'login')} ended.` : 'Nobody else was logged in.'}
        </Notice>
      )}
      <p className={more}>
        The state of all protections is on the page{' '}
        <Link to="/admin/security" className="text-link">
          Security
        </Link>
        .
      </p>
    </Card>
  )
}
