import { useQuery } from '@tanstack/react-query'
import { Check, PencilLine } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import {
  ActionError,
  ConfirmButton,
  Empty,
  Loaded,
  Loading,
  Notice,
} from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, Disclosure, List, Page, Section } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { covers, useMe } from '@/features/auth/auth'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { load, loadChange, useAction, UserError } from '@/lib/data'
import { difficulties, plural } from '@/lib/format'
import { db } from '@/lib/supabase'
import { examName } from './analyse'
import {
  isOpen,
  type Kind,
  kinds,
  type OpenPaper,
  type PaperPage as PageOfPaper,
  type PastQuestion,
  reportPath,
  useGroup,
  usePaper,
  useQuestions,
  useWork,
} from './papers'
import { SharingBadge } from './PapersPage'

/** One question paper. Reviewers see the same page inside the administration. */
export function PaperPage() {
  const { id } = useParams()
  const paper = usePaper(id!)
  return (
    <Loaded query={paper}>
      {(data) =>
        data ? (
          <Paper paper={data} />
        ) : (
          <Page title="Paper not found" back={{ to: '/app/papers', label: 'PYQ analysis' }}>
            <Empty title="This paper was deleted, or it is not shared with you." />
          </Page>
        )
      }
    </Loaded>
  )
}

function Paper({ paper }: { paper: OpenPaper }) {
  const me = useMe()
  const navigate = useNavigate()
  const questions = useQuestions([paper.id])
  const isOwn = paper.user_id === me.id
  const isReviewer = covers(me.roles, 'reviewer')
  const canEdit = ['private', 'rejected'].includes(paper.sharing) ? isOwn : isReviewer
  const isInAdmin = location.pathname.startsWith('/admin/')
  const back = isInAdmin
    ? { to: '/admin/papers', label: 'Question papers' }
    : { to: '/app/papers', label: 'PYQ analysis' }
  useWork(isOwn && isOpen(paper))

  const remove = useAction(
    async () => {
      const names = paper.pages.filter((p) => p.has_picture).map((p) => `${paper.id}/${p.page}.jpg`)
      if (names.length) {
        const { error } = await db().storage.from('papers').remove(names)
        if (error) throw new UserError('The pages could not be deleted. Please try again.')
      }
      await loadChange(db().from('past_papers').delete().eq('id', paper.id).select('id'))
    },
    () => navigate(back.to),
  )
  const canDelete =
    (isOwn && paper.sharing !== 'requested') ||
    (paper.sharing === 'approved' && covers(me.roles, 'admin'))

  return (
    <Page
      title={`${paper.subject_name}, ${examName(paper)}`}
      back={back}
      intro={[
        paper.subject_code,
        paper.course,
        paper.universities.short_name,
        paper.full_marks && `${paper.full_marks} marks`,
        paper.minutes && `${paper.minutes} minutes`,
      ]
        .filter(Boolean)
        .join(', ')}
      actions={
        paper.status === 'ready' && (
          <ButtonLink
            to={reportPath({ university_id: paper.university_id, key: paper.subject_key })}
          >
            See the analysis
          </ButtonLink>
        )
      }
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <SharingBadge sharing={paper.sharing} />
        </div>
        {isOpen(paper) && <Progress paper={paper} />}
        {paper.problem && <Notice tone="warning">{paper.problem}</Notice>}
        {paper.sharing === 'rejected' && paper.review_note && (
          <Notice tone="warning">
            <strong>A reviewer did not share this paper:</strong> {paper.review_note}
          </Notice>
        )}
      </div>
      {isReviewer && paper.sharing === 'requested' && <Review paper={paper} />}
      <Loaded query={questions}>
        {(list) => <Questions paper={paper} questions={list} canEdit={canEdit} />}
      </Loaded>
      {paper.unused && (
        <Section title="Text that belongs to no question">
          <Card>
            <p className="text-muted">
              These lines of the paper were left out. If a question is missing, add it above.
            </p>
            <p className="mt-3 break-words whitespace-pre-wrap">{paper.unused}</p>
          </Card>
        </Section>
      )}
      {paper.pages.length > 0 && (
        <Section title="Pages">
          <List>
            {paper.pages.map((page) => (
              <li key={page.page}>
                <PageRow paper={paper} page={page} canEdit={canEdit} />
              </li>
            ))}
          </List>
        </Section>
      )}
      {canEdit && <Details paper={paper} />}
      {isOwn && paper.status === 'ready' && <Share paper={paper} />}
      {canDelete && (
        <Section title="Delete">
          <Card className="grid justify-items-start gap-3">
            <p>
              {paper.sharing === 'approved'
                ? 'This removes the paper for every student.'
                : 'This removes the paper with its pages and questions. Finished practice stays.'}
            </p>
            <ConfirmButton
              label="Delete this paper"
              title="Delete this paper?"
              confirm="Delete"
              busy={remove.isPending}
              onConfirm={() => remove.mutate()}
            >
              Its pages, its questions and what you saved in it will be gone. This cannot be undone.
            </ConfirmButton>
            <ActionError error={remove.error} />
          </Card>
        </Section>
      )}
    </Page>
  )
}

function Progress({ paper }: { paper: OpenPaper }) {
  const read = paper.pages.filter((page) => page.status !== 'waiting').length
  return (
    <div role="status" className="rounded-xl border border-line bg-surface p-5">
      <p className="font-semibold text-heading">
        {paper.status === 'reading'
          ? `Reading the pages: ${read} of ${paper.pages.length} finished`
          : paper.status === 'sorting'
            ? 'Finding the questions and their topics'
            : 'The questions are here. Their topics are still being added.'}
      </p>
      <div aria-hidden="true" className="mt-3 h-2 shimmer rounded-full" />
      <p className="mt-3 text-muted">
        This can take a few minutes, and longer while many students use the AI. You can leave this
        page. The work goes on, and everything is saved.
      </p>
    </div>
  )
}

// Questions ---------------------------------------------------------------------------

function Questions({
  paper,
  questions,
  canEdit,
}: {
  paper: OpenPaper
  questions: PastQuestion[]
  canEdit: boolean
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const topics = [...new Set(questions.map((q) => q.topic).filter(Boolean))]
  const unsure = questions.filter((q) => q.is_unsure).length
  const again = useAction((onlyTopics: boolean) =>
    load(db().rpc('read_paper_again', { p_paper: paper.id, p_topics: onlyTopics })),
  )
  const confirmAll = useAction(() =>
    load(
      db()
        .from('past_questions')
        .update({ is_unsure: false })
        .eq('paper_id', paper.id)
        .eq('is_unsure', true),
    ),
  )
  if (!questions.length && isOpen(paper)) return null
  return (
    <Section
      title={questions.length ? plural(questions.length, 'question') : 'Questions'}
      action={
        canEdit && (
          <Button variant="secondary" size="small" onClick={() => setEditing('new')}>
            Add a question
          </Button>
        )
      }
    >
      <div className="grid gap-4">
        {canEdit && unsure > 0 && (
          <Notice tone="warning">
            <p>
              Compare {plural(unsure, 'question')} marked “Check this” with the page. Reading a
              paper can go wrong, and wrong words make a wrong analysis.
            </p>
            <Button
              variant="secondary"
              size="small"
              className="mt-3"
              busy={confirmAll.isPending}
              onClick={() => confirmAll.mutate()}
            >
              I have checked all of them
            </Button>
          </Notice>
        )}
        <ActionError error={confirmAll.error} />
        {editing === 'new' && (
          <Card>
            <QuestionForm
              paper={paper}
              position={(questions.at(-1)?.position ?? 0) + 1}
              topics={topics}
              onClose={() => setEditing(null)}
            />
          </Card>
        )}
        {questions.length > 0 && (
          <List>
            {questions.map((q) => (
              <li key={q.id} className="px-5 py-4">
                {editing === q.id ? (
                  <QuestionForm
                    paper={paper}
                    question={q}
                    position={q.position}
                    topics={topics}
                    onClose={() => setEditing(null)}
                  />
                ) : (
                  <QuestionRow question={q} onEdit={canEdit ? () => setEditing(q.id) : undefined} />
                )}
              </li>
            ))}
          </List>
        )}
        {canEdit && paper.pages.some((page) => page.content) && !isOpen(paper) && (
          <div className="flex flex-wrap gap-3">
            {questions.some((q) => !q.topic) && (
              <Button
                variant="secondary"
                size="small"
                busy={again.isPending}
                onClick={() => again.mutate(true)}
              >
                Add missing topics
              </Button>
            )}
            <ConfirmButton
              variant="secondary"
              label="Find the questions again"
              title="Find the questions again?"
              confirm="Find them again"
              busy={again.isPending}
              onConfirm={() => again.mutate(false)}
            >
              This starts from the text of the pages and replaces your corrections to the questions.
              What you saved or finished stays, as far as the question is still there.
            </ConfirmButton>
          </div>
        )}
        <ActionError error={again.error} />
      </div>
    </Section>
  )
}

function QuestionRow({ question: q, onEdit }: { question: PastQuestion; onEdit?: () => void }) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
          <span className="font-semibold text-heading">
            {[q.section, q.number].filter(Boolean).join(', ') || 'No number'}
          </span>
          {q.marks !== null && <span>{plural(q.marks, 'mark')}</span>}
          <span>{kinds[q.kind]}</span>
          {q.topic && <span>{q.topic}</span>}
          {q.is_unsure && <Badge tone="sun">Check this</Badge>}
        </div>
        {q.context && (
          <div className="mb-2 border-l-3 border-line pl-3 text-muted">
            <RichText>{q.context}</RichText>
          </div>
        )}
        <RichText>{q.prompt}</RichText>
      </div>
      {onEdit && (
        <Button
          variant="quiet"
          size="small"
          aria-label={`Correct question ${q.number}`}
          onClick={onEdit}
        >
          <PencilLine aria-hidden="true" className="size-5" />
        </Button>
      )}
    </div>
  )
}

function QuestionForm({
  paper,
  question,
  position,
  topics,
  onClose,
}: {
  paper: OpenPaper
  question?: PastQuestion
  position: number
  topics: string[]
  onClose: () => void
}) {
  const list = useId()
  const save = useAction(async (form: FormData) => {
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const values = {
      section: text('section'),
      number: text('number'),
      marks: Number(text('marks')) || null,
      kind: text('kind') as Kind,
      topic: text('topic'),
      difficulty: Number(text('difficulty')),
      context: text('context'),
      prompt: text('prompt'),
    }
    await loadChange(
      question
        ? db()
            .from('past_questions')
            .update({ ...values, is_unsure: false })
            .eq('id', question.id)
            .select('id')
        : db()
            .from('past_questions')
            .insert({ ...values, paper_id: paper.id, position })
            .select('id'),
    )
  }, onClose)
  const remove = useAction(
    () => loadChange(db().from('past_questions').delete().eq('id', question!.id).select('id')),
    onClose,
  )
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate(new FormData(event.currentTarget))
      }}
    >
      <div className="grid grid-cols-2 items-start gap-4 sm:grid-cols-4">
        <TextField
          label="Section"
          name="section"
          defaultValue={question?.section}
          maxLength={60}
          placeholder="Such as Group B"
        />
        <TextField
          label="Number"
          name="number"
          defaultValue={question?.number}
          maxLength={30}
          placeholder="Such as 5(a)"
        />
        <TextField
          label="Marks"
          name="marks"
          type="number"
          min={0.5}
          max={200}
          step={0.5}
          defaultValue={question?.marks ?? ''}
        />
        <Select
          label="Difficulty"
          name="difficulty"
          defaultValue={question?.difficulty ?? 2}
          options={Object.entries(difficulties)}
        />
        <Select
          label="Kind"
          name="kind"
          defaultValue={question?.kind ?? 'theory'}
          options={Object.entries(kinds)}
          className="col-span-2"
        />
        <TextField
          label="Topic"
          name="topic"
          list={list}
          defaultValue={question?.topic}
          maxLength={120}
          className="col-span-2"
        />
        <datalist id={list}>
          {topics.map((topic) => (
            <option key={topic} value={topic} />
          ))}
        </datalist>
      </div>
      <TextArea
        label="Question, in the words of the paper"
        name="prompt"
        required
        minLength={2}
        maxLength={6000}
        rows={5}
        defaultValue={question?.prompt}
        tool={(id) => <VoiceInput field={id} />}
      />
      <TextArea
        label="Text that this question shares with others"
        name="context"
        maxLength={4000}
        rows={2}
        defaultValue={question?.context}
        hint="Such as a table or a program above the parts (a) and (b). Usually empty."
      />
      <ActionError error={save.error ?? remove.error} />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" size="small" busy={save.isPending}>
          Save
        </Button>
        <Button variant="secondary" size="small" onClick={onClose}>
          Cancel
        </Button>
        {question && (
          <Button
            variant="danger"
            size="small"
            className="ml-auto"
            busy={remove.isPending}
            onClick={() => remove.mutate()}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  )
}

// Pages -------------------------------------------------------------------------------

const origins = {
  file: 'This text was stored in the PDF.',
  ai: 'The AI read this text from the picture. Compare the two.',
  person: 'This text was typed or corrected by hand.',
}

function PageRow({
  paper,
  page,
  canEdit,
}: {
  paper: OpenPaper
  page: PageOfPaper
  canEdit: boolean
}) {
  const [isShown, setIsShown] = useState(false)
  const again = useAction(() =>
    load(db().rpc('read_paper_again', { p_paper: paper.id, p_page: page.page })),
  )
  const save = useAction((content: string) =>
    load(db().rpc('save_page_text', { p_paper: paper.id, p_page: page.page, p_content: content })),
  )
  return (
    <Disclosure
      onOpen={() => setIsShown(true)}
      title={`Page ${page.page}`}
      aside={
        page.status === 'waiting'
          ? 'Being read'
          : page.status === 'failed'
            ? 'Could not be read'
            : page.unclear.length > 0
              ? plural(page.unclear.length, 'unclear part')
              : undefined
      }
    >
      <div className="grid gap-5 lg:grid-cols-2">
        {page.has_picture &&
          (isShown ? (
            <Picture name={`${paper.id}/${page.page}.jpg`} page={page.page} />
          ) : (
            <Loading />
          ))}
        <form
          // A new reading replaces what stands in the field.
          key={page.content}
          className="grid content-start gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate(String(new FormData(event.currentTarget).get('content')))
          }}
        >
          <TextArea
            label={`Text of page ${page.page}`}
            name="content"
            rows={14}
            maxLength={20000}
            readOnly={!canEdit}
            defaultValue={page.content}
            hint={page.content ? origins[page.origin] : 'Nothing has been read here yet.'}
          />
          {page.unclear.length > 0 && (
            <Notice tone="warning">
              <p className="font-semibold">These parts were not clear:</p>
              <ul className="list-disc pl-5">
                {page.unclear.map((part) => (
                  <li key={part}>{part}</li>
                ))}
              </ul>
            </Notice>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-3">
              <Button type="submit" size="small" variant="secondary" busy={save.isPending}>
                Save the text
              </Button>
              {page.has_picture && page.status !== 'waiting' && (
                <Button
                  size="small"
                  variant="secondary"
                  busy={again.isPending}
                  onClick={() => again.mutate()}
                >
                  Let the AI read it {page.origin === 'ai' ? 'again' : ''}
                </Button>
              )}
            </div>
          )}
          <ActionError error={save.error ?? again.error} />
          {(save.isSuccess || again.isSuccess) && (
            <Notice tone="success">
              {save.isSuccess
                ? 'The text is saved. Choose “Find the questions again” to use it.'
                : 'The AI will read this page again.'}
            </Notice>
          )}
        </form>
      </div>
    </Disclosure>
  )
}

/** The bucket is private, so the picture is downloaded with the rights of this person. */
function Picture({ name, page }: { name: string; page: number }) {
  const file = useQuery({
    queryKey: ['paper-picture', name],
    staleTime: Infinity,
    // The address stays valid until the website is closed, so it is made only once.
    gcTime: Infinity,
    queryFn: async () => {
      const { data, error } = await db().storage.from('papers').download(name)
      if (error) throw new UserError('This picture could not be loaded.')
      // With a fixed type the browser can only show it as a picture, whatever is inside.
      return URL.createObjectURL(new Blob([data], { type: 'image/jpeg' }))
    },
  })
  if (file.error) return <Notice tone="error">{file.error.message}</Notice>
  if (!file.data) return <Loading label="Loading the picture" />
  return (
    <a href={file.data} target="_blank" rel="noreferrer" className="block">
      <img
        src={file.data}
        alt={`Page ${page} of the paper`}
        className="w-full rounded-lg border border-line"
      />
    </a>
  )
}

// Details, sharing and review -----------------------------------------------------------

function Details({ paper }: { paper: OpenPaper }) {
  const save = useAction((form: Record<string, string>) =>
    load(
      db().rpc('save_paper_details', {
        p_paper: paper.id,
        p_details: {
          university_id: paper.university_id,
          institution_id: paper.institution_id,
          programme_id: paper.programme_id,
          subject_id: paper.subject_id,
          course: paper.course,
          term: Number(form.term),
          subject_name: form.name ?? paper.subject_name,
          subject_code: form.code ?? paper.subject_code,
          exam_year: Number(form.year),
          exam_session: form.session,
          full_marks: Number(form.marks) || null,
          minutes: Number(form.minutes) || null,
          source_url: form.source,
        },
      }),
    ),
  )
  return (
    <Section title="About this paper">
      <Card>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            save.mutate(
              Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
            )
          }}
        >
          <div className="grid items-start gap-4 sm:grid-cols-6">
            <TextField
              label="Year"
              name="year"
              type="number"
              min={1980}
              max={new Date().getFullYear() + 1}
              required
              defaultValue={paper.exam_year}
              className="sm:col-span-2"
            />
            <TextField
              label="Session"
              name="session"
              maxLength={60}
              defaultValue={paper.exam_session}
              className="sm:col-span-2"
            />
            <TextField
              label="Semester or year of study"
              name="term"
              type="number"
              min={1}
              max={12}
              required
              defaultValue={paper.term}
              className="sm:col-span-2"
            />
            <TextField
              label="Full marks"
              name="marks"
              type="number"
              min={1}
              max={1000}
              defaultValue={paper.full_marks ?? ''}
              className="sm:col-span-2"
            />
            <TextField
              label="Time in minutes"
              name="minutes"
              type="number"
              min={5}
              max={600}
              defaultValue={paper.minutes ?? ''}
              className="sm:col-span-2"
            />
            {/* The name and code of a listed subject come from the syllabus. */}
            {!paper.subject_id && (
              <>
                <TextField
                  label="Paper code"
                  name="code"
                  maxLength={40}
                  defaultValue={paper.subject_code}
                  className="sm:col-span-2"
                />
                <TextField
                  label="Name of the subject"
                  name="name"
                  required
                  minLength={2}
                  maxLength={200}
                  defaultValue={paper.subject_name}
                  className="sm:col-span-6"
                />
              </>
            )}
            <TextField
              label="Web address, if the university has published it"
              name="source"
              type="url"
              maxLength={500}
              defaultValue={paper.source_url ?? ''}
              className="sm:col-span-6"
            />
          </div>
          <ActionError error={save.error} />
          {save.isSuccess && <Notice tone="success">Saved.</Notice>}
          <Button
            type="submit"
            variant="secondary"
            size="small"
            busy={save.isPending}
            className="justify-self-start"
          >
            Save
          </Button>
        </form>
      </Card>
    </Section>
  )
}

function Share({ paper }: { paper: OpenPaper }) {
  const share = useAction((wish: boolean) =>
    load(db().rpc('share_paper', { p_paper: paper.id, p_share: wish })),
  )
  return (
    <Section title="Share with other students">
      <Card className="grid justify-items-start gap-3">
        {paper.sharing === 'requested' ? (
          <>
            <p>
              A reviewer will compare the questions with the pages. Until then only you and the
              reviewers can see this paper, and you cannot change it.
            </p>
            <Button
              variant="secondary"
              size="small"
              busy={share.isPending}
              onClick={() => share.mutate(false)}
            >
              Take the request back
            </Button>
          </>
        ) : (
          <>
            <p>
              Only you can see this paper. You can offer its questions to everyone who studies this
              subject. A reviewer looks at the pages first. Other students then see the questions,
              but never the pages or your name.
            </p>
            <ConfirmButton
              variant="secondary"
              label="Ask to share it"
              title="Share this paper?"
              confirm="Ask to share"
              busy={share.isPending}
              onConfirm={() => share.mutate(true)}
            >
              After the approval the paper belongs to the platform. You cannot take it back or
              change it then. Share only papers that may be passed on.
            </ConfirmButton>
          </>
        )}
        <ActionError error={share.error} />
      </Card>
    </Section>
  )
}

function Review({ paper }: { paper: OpenPaper }) {
  const group = useGroup(paper.university_id, paper.subject_key)
  const [isOfficial, setIsOfficial] = useState(false)
  const [note, setNote] = useState('')
  const review = useAction((approve: boolean) =>
    load(
      db().rpc('review_paper', {
        p_paper: paper.id,
        p_approve: approve,
        p_official: isOfficial,
        p_note: note,
      }),
    ),
  )
  const doubles = (group.data?.papers ?? []).filter(
    (other) => other.id !== paper.id && other.exam_year === paper.exam_year && !other.is_own,
  )
  return (
    <Section title="Review">
      <Card className="grid gap-4">
        <p>
          Compare the questions with the pages, and correct what is wrong. Turn the paper down when
          pages are missing, when it shows names or handwriting in the questions, or when it may not
          be passed on.
        </p>
        {doubles.length > 0 && (
          <Notice tone="warning">
            There {doubles.length === 1 ? 'is' : 'are'} already{' '}
            {plural(doubles.length, 'shared paper')} of this subject and year:{' '}
            {doubles.map(examName).join(', ')}.
          </Notice>
        )}
        <Choice checked={isOfficial} onChange={(event) => setIsOfficial(event.target.checked)}>
          <span className="font-semibold text-heading">
            I compared it with the official paper at its web address
          </span>
          <span className="block text-sm text-muted">
            It is then marked as verified. Without this it is marked as approved.
          </span>
        </Choice>
        <TextArea
          label="Note"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          hint="The student reads it when you turn the paper down."
        />
        <ActionError error={review.error} />
        <div className="flex flex-wrap gap-3">
          <Button size="small" busy={review.isPending} onClick={() => review.mutate(true)}>
            <Check aria-hidden="true" className="size-5" />
            Approve and share
          </Button>
          <Button
            size="small"
            variant="danger"
            busy={review.isPending}
            disabled={note.trim().length < 3}
            onClick={() => review.mutate(false)}
          >
            Turn down
          </Button>
        </div>
      </Card>
    </Section>
  )
}
