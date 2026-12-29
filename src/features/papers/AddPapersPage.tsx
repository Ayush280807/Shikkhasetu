import { FileText, FileUp, Image, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded } from '@/components/ui/feedback'
import { Segmented, Select, TextField } from '@/components/ui/fields'
import { Finder } from '@/components/ui/Finder'
import { Card, Page } from '@/components/ui/Page'
import { isStaff, useMe } from '@/features/auth/auth'
import {
  type Enrolment,
  usePaperNote,
  type Subject,
  useEnrolment,
  useMySubjects,
} from '@/features/student/academics'
import { courseName, useCourses, useUniversities } from '@/features/universities/universities'
import { useAction, UserError } from '@/lib/data'
import { formatCount, plural } from '@/lib/format'
import { useAnimatedList } from '@/lib/motion'
import { usePlatform } from '@/lib/platform'
import { useGroups } from './papers'
import { accepted, addPaper, type Chosen, type Details, MOST_PAGES, openFile } from './upload'

export function AddPapersPage() {
  const enrolment = useEnrolment()
  const subjects = useMySubjects()
  return (
    <Page
      title="Add question papers"
      back={{ to: '/app/papers', label: 'PYQ analysis' }}
      intro="Add PDFs, scans or photos of previous question papers. Several years at once make the analysis better."
    >
      <AiNotice feature="paper" />
      <Loaded query={enrolment}>
        {(study) => (
          <Loaded query={subjects}>
            {(list) => <Form study={study} subjects={study ? list : []} />}
          </Loaded>
        )}
      </Loaded>
    </Page>
  )
}

const OTHER = 'other'

function Form({ study, subjects }: { study: Enrolment | null; subjects: Subject[] }) {
  const me = useMe()
  const limits = usePlatform()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const wanted = params.get('subject')
  const [subject, setSubject] = useState(
    subjects.some((s) => s.id === wanted) ? wanted! : (subjects[0]?.id ?? OTHER),
  )
  const [files, setFiles] = useState<Chosen[]>([])
  const [mode, setMode] = useState<'each' | 'one'>('each')
  const [progress, setProgress] = useState('')
  const list = useAnimatedList<HTMLUListElement>()
  const [opening, setOpening] = useState('')
  const [other, setOther] = useState({ university: study?.university_id ?? '', course: '' })
  const universities = useUniversities()
  const courses = useCourses(subject === OTHER ? other.university || undefined : undefined)
  const groups = useGroups()
  const paperNote = usePaperNote()
  const known = groups.data?.find((g) => g.subject_id === subject)?.years ?? []
  const isOne = files.length > 1 && mode === 'one'

  const change = (key: string, more: Partial<Chosen>) =>
    setFiles((all) => all.map((file) => (file.key === key ? { ...file, ...more } : file)))

  const choose = useAction(async (chosen: File[]) => {
    const opened: Chosen[] = []
    // Each file is shown as soon as it is open, because a long PDF takes a while on a slow phone.
    try {
      for (const [i, file] of chosen.entries()) {
        setOpening(`Opening file ${i + 1} of ${chosen.length}`)
        const next = await openFile(file)
        opened.push(next)
        setFiles((all) => [...all, next])
      }
    } finally {
      // Several photos are nearly always the pages of one paper.
      if (opened.length > 1 && opened.every((file) => !file.pdf)) setMode('one')
    }
  })

  const add = useAction(
    async (form: FormData) => {
      const text = (name: string) => String(form.get(name) ?? '').trim()
      const own = subjects.find((s) => s.id === subject)
      const course = courses.data?.find((c) => c.id === other.course)
      const details: Omit<Details, 'exam_year' | 'exam_session'> = own
        ? {
            university_id: study!.university_id,
            institution_id: study!.institution_id,
            programme_id: study!.programme_id,
            course: study!.programme_name,
            term: own.semester,
            subject_id: own.id,
            subject_name: own.name,
            subject_code: own.code,
          }
        : {
            university_id: other.university,
            institution_id: null,
            programme_id: course?.id ?? null,
            course: course ? courseName(course) : text('course'),
            term: Number(text('term')),
            subject_id: null,
            subject_name: text('name'),
            subject_code: text('code'),
          }
      const papers = isOne ? [files] : files.map((file) => [file])
      let id = ''
      for (const [i, paper] of papers.entries()) {
        const { year, session } = paper[0]!
        if (!year) throw new UserError('Write the year of each examination.')
        const before = papers.length > 1 ? `Paper ${i + 1} of ${papers.length}. ` : ''
        id = await addPaper(
          { ...details, exam_year: Number(year), exam_session: session.trim() },
          paper,
          (now) => setProgress(before + now),
        )
        // What has arrived is not sent again when a later paper fails.
        setFiles((all) => all.filter((file) => !paper.includes(file)))
      }
      return papers.length > 1 ? '' : id
    },
    (id) => navigate(`/app/papers${id && `/${id}`}`),
  )

  return (
    <form
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        add.mutate(new FormData(event.currentTarget))
      }}
    >
      <Card>
        <DropArea
          busy={choose.isPending ? opening : ''}
          onFiles={(chosen) => choose.mutate(chosen)}
        />
        <div className="mt-5 grid gap-5 empty:hidden">
          <ActionError error={choose.error} />
          {files.length > 1 && (
            <Segmented
              legend="These files are"
              value={mode}
              onChange={setMode}
              options={[
                ['each', 'One paper each'],
                ['one', 'Pages of one paper'],
              ]}
            />
          )}
          {files.length > 0 && (
            <ul ref={list} className="grid gap-4">
              {files.map((file, i) => (
                <FileRow
                  key={file.key}
                  file={file}
                  asksDate={!isOne || i === 0}
                  onChange={(more) => change(file.key, more)}
                  onRemove={() => setFiles((all) => all.filter((other) => other !== file))}
                  onRepeat={() =>
                    setFiles((all) => [
                      ...all.slice(0, i + 1),
                      {
                        ...file,
                        key: crypto.randomUUID(),
                        from: Math.min(file.to + 1, file.pages),
                        to: Math.min(file.to + MOST_PAGES, file.pages),
                        year: '',
                      },
                      ...all.slice(i + 1),
                    ])
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card className="grid gap-5">
        <h2 className="text-xl font-bold">Which subject is it?</h2>
        {subjects.length > 0 && (
          <Select
            label="Subject"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            options={[
              ...subjects.map((s) => [s.id, `${s.name} (${paperNote(s)})`] as const),
              [OTHER, 'Another subject, course or university'],
            ]}
            hint={known.length ? `Already in your analysis: ${known.join(', ')}.` : undefined}
          />
        )}
        {subject === OTHER && (
          <div className="grid items-start gap-x-4 gap-y-5 sm:grid-cols-2">
            <Finder
              label="University"
              required
              value={other.university}
              onChange={(university) => setOther({ university, course: '' })}
              options={(universities.data ?? []).map((u) => ({
                id: u.id,
                name: u.name,
                note: u.short_name !== u.name ? u.short_name : undefined,
              }))}
              hint="Papers of different universities are never compared."
            />
            <div className="grid gap-4">
              <Finder
                key={other.university}
                label="Course"
                required
                disabled={!other.university || courses.isPending}
                value={other.course}
                onChange={(course) => setOther({ ...other, course })}
                options={[
                  ...(courses.data ?? []).map((c) => ({ id: c.id, name: courseName(c) })),
                  { id: OTHER, name: 'The course is not in the list', always: true },
                ]}
              />
              {other.course === OTHER && (
                <TextField
                  label="Name of the course"
                  name="course"
                  required
                  minLength={2}
                  maxLength={200}
                />
              )}
            </div>
            <TextField
              label="Name of the subject"
              name="name"
              required
              minLength={2}
              maxLength={200}
            />
            <div className="grid grid-cols-2 gap-4">
              <TextField
                label="Paper code"
                name="code"
                maxLength={40}
                placeholder="If it has one"
              />
              <Select
                label="Semester or year"
                name="term"
                options={Array.from({ length: 12 }, (_, i) => [String(i + 1), String(i + 1)])}
              />
            </div>
          </div>
        )}
      </Card>

      <p className="text-sm text-muted">
        Add only papers that you are allowed to use. Pages that hold no text are sent to our AI
        service to be read, so avoid names and roll numbers in photos. A paper stays private unless
        you ask to share it.
        {limits.data &&
          !me.roles.includes('teacher') &&
          !isStaff(me.roles) &&
          ` You can add ${plural(limits.data.papers_per_day, 'paper')} a day and keep ${formatCount(limits.data.papers_kept)}.`}
      </p>
      <ActionError error={add.error} />
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" busy={add.isPending} disabled={!files.length || choose.isPending}>
          {files.length > 1 && !isOne ? `Add ${plural(files.length, 'paper')}` : 'Add the paper'}
        </Button>
        <p role="status" className="text-muted">
          {add.isPending && progress}
        </p>
      </div>
    </form>
  )
}

function DropArea({
  busy,
  onFiles,
}: {
  /** What is being opened right now. Empty while nothing is. */
  busy: string
  onFiles: (files: File[]) => void
}) {
  const [isOver, setIsOver] = useState(false)
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const pasted = [...(event.clipboardData?.files ?? [])]
      if (pasted.length) onFiles(pasted)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  })
  return (
    <label
      onDragOver={(event) => {
        event.preventDefault()
        setIsOver(true)
      }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setIsOver(false)
        onFiles([...event.dataTransfer.files])
      }}
      className={`flex min-h-44 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors hover:border-accent hover:bg-raised has-focus-visible:border-accent ${isOver ? 'border-sun-ink bg-sun-soft' : 'border-edge bg-well'}`}
    >
      <FileUp aria-hidden="true" className="mb-1 size-9 text-accent" />
      <span className="font-display text-xl font-bold text-heading">
        {busy || 'Choose files or take photos'}
      </span>
      <span className="text-muted">You can choose several, drop them here or paste a picture.</span>
      <span className="text-sm text-muted">
        PDF, JPEG, PNG or WebP, up to {MOST_PAGES} pages for each paper
      </span>
      <input
        type="file"
        multiple
        accept={accepted}
        className="sr-only"
        onChange={(event) => {
          const chosen = [...(event.target.files ?? [])]
          if (chosen.length) onFiles(chosen)
          event.target.value = ''
        }}
      />
    </label>
  )
}

function FileRow({
  file,
  asksDate,
  onChange,
  onRemove,
  onRepeat,
}: {
  file: Chosen
  /** The pages of one paper share the year of the first file. */
  asksDate: boolean
  onChange: (more: Partial<Chosen>) => void
  onRemove: () => void
  onRepeat: () => void
}) {
  const Icon = file.pdf ? FileText : Image
  const page = (value: string) => Math.min(Math.max(Math.round(Number(value)) || 1, 1), file.pages)
  return (
    <li className="grid gap-4 rounded-xl border border-line bg-well p-4">
      <div className="flex items-center gap-3">
        <Icon aria-hidden="true" className="size-5 shrink-0 text-accent" />
        <span className="min-w-0 flex-1 font-semibold break-words text-heading">
          {file.file.name}
        </span>
        <Button
          type="button"
          variant="quiet"
          size="small"
          aria-label={`Remove ${file.file.name}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </div>
      {(asksDate || file.pages > 1) && (
        <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
          {asksDate && (
            <>
              <TextField
                label="Year"
                type="number"
                min={1980}
                max={new Date().getFullYear() + 1}
                required
                value={file.year}
                onChange={(event) => onChange({ year: event.target.value })}
              />
              <TextField
                label="Session"
                maxLength={60}
                placeholder="Such as Winter"
                value={file.session}
                onChange={(event) => onChange({ session: event.target.value })}
              />
            </>
          )}
          {file.pages > 1 && (
            <>
              <TextField
                label="First page"
                type="number"
                min={1}
                max={file.to}
                value={file.from}
                onChange={(event) => onChange({ from: page(event.target.value) })}
              />
              <TextField
                label={`Last page of ${file.pages}`}
                type="number"
                min={file.from}
                max={Math.min(file.pages, file.from + MOST_PAGES - 1)}
                value={file.to}
                onChange={(event) => onChange({ to: page(event.target.value) })}
              />
            </>
          )}
        </div>
      )}
      {file.pages > 1 && asksDate && (
        <Button
          type="button"
          variant="secondary"
          size="small"
          className="justify-self-start"
          onClick={onRepeat}
        >
          This file has another paper too
        </Button>
      )}
    </li>
  )
}
