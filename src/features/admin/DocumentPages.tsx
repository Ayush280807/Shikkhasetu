import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { SubjectPicker, useLastSubject } from '@/components/SubjectPicker'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Choice, Select, TextArea, TextField } from '@/components/ui/fields'
import { Card, List, Page, Pager, RowLink, Section } from '@/components/ui/Page'
import { useUnits } from '@/features/student/academics'
import { useAddress } from '@/lib/address'
import { backend, load, loadChange, loadPage, useAction, UserError } from '@/lib/data'
import { openPdf, pageImage, pageText, sha256, toDataUrl } from '@/lib/files'
import { formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'

type Status = 'processing' | 'review' | 'approved' | 'rejected' | 'failed'
type Resource = {
  id: string
  subject_id: string
  title: string
  trust: 'official' | 'teacher' | 'open_resource'
  source_name: string
  source_url: string | null
  licence: string
  content_version: number
  storage_path: string | null
  status: Status
  review_note: string
  created_at: string
  approved_at: string | null
}
const statuses: Record<Status, [label: string, tone: BadgeTone]> = {
  processing: ['Processing', 'outline'],
  review: ['Waiting for review', 'sun'],
  approved: ['Approved', 'navy'],
  rejected: ['Rejected', 'outline'],
  failed: ['Failed', 'sun'],
}
const trusts = {
  official: 'Official university document',
  teacher: 'Teacher-approved material',
  open_resource: 'Openly licensed resource',
}
const SIZE = 20

export function DocumentsPage() {
  const { get, set, page, setPage } = useAddress()
  const status = Object.hasOwn(statuses, get('status')) ? get('status') : ''
  const [adding, setAdding] = useState(false)
  const documents = useQuery({
    queryKey: ['documents', status, page],
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const query = db().from('academic_resources').select('*', { count: 'exact' })
      const { rows, total } = await loadPage<Resource>(
        (status ? query.eq('status', status) : query)
          .order('created_at', { ascending: false })
          .range(page * SIZE, page * SIZE + SIZE - 1),
      )
      const subjects = rows.length
        ? await load<{ id: string; name: string }[]>(
            db()
              .from('subjects')
              .select('id, name')
              .in(
                'id',
                rows.map((row) => row.subject_id),
              ),
          )
        : []
      return {
        total,
        rows: rows.map((row) => ({
          ...row,
          subject: subjects.find((s) => s.id === row.subject_id)?.name ?? '',
        })),
      }
    },
  })
  return (
    <Page
      title="Documents"
      intro="The tutor can cite a document only after it has been processed and approved here."
      actions={<Button onClick={() => setAdding(!adding)}>Add a document</Button>}
    >
      {adding && <UploadForm />}
      <Select
        label="Show"
        className="max-w-xs"
        value={status}
        onChange={(event) => set({ status: event.target.value })}
        options={[
          ['', 'All documents'],
          ...Object.entries(statuses).map(([key, [label]]) => [key, label] as const),
        ]}
      />
      <Loaded query={documents}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <List>
                {rows.map((row) => (
                  <li key={row.id}>
                    <RowLink
                      to={`/admin/documents/${row.id}`}
                      aside={
                        <Badge tone={statuses[row.status][1]}>{statuses[row.status][0]}</Badge>
                      }
                    >
                      <span className="block font-semibold break-words text-heading">
                        {row.title}
                        {row.content_version > 1 && `, version ${row.content_version}`}
                      </span>
                      <span className="text-sm text-muted">
                        {row.subject}. {trusts[row.trust]}
                      </span>
                    </RowLink>
                  </li>
                ))}
              </List>
              <Pager page={page} size={SIZE} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="No documents here">
              Add the official syllabus first. The tutor will be able to cite it once you approve
              it.
            </Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

const MAX_PAGES = 400
const MAX_SCANNED = 40

function UploadForm() {
  const navigate = useNavigate()
  const [subject, setSubject] = useLastSubject()
  const units = useUnits(subject)
  const [progress, setProgress] = useState('')
  const upload = useAction(
    async (form: FormData) => {
      const file = form.get('file') as File
      if (file.size > 25 * 1024 * 1024)
        throw new UserError('This file is larger than 25 MB. Split it into parts.')
      const isPdf = file.type === 'application/pdf'
      const type = isPdf
        ? 'application/pdf'
        : /\.(md|markdown)$/i.test(file.name)
          ? 'text/markdown'
          : 'text/plain'
      if (!isPdf && !/\.(txt|md|markdown)$/i.test(file.name))
        throw new UserError('Choose a PDF, text or Markdown file.')

      const pages: { page: number; content: string; used_ocr: boolean }[] = []
      if (isPdf) {
        const pdf = await openPdf(file)
        if (pdf.numPages > MAX_PAGES)
          throw new UserError(
            `This PDF has ${pdf.numPages} pages. The limit is ${MAX_PAGES}, so split it into parts.`,
          )
        const scanned: number[] = []
        for (let n = 1; n <= pdf.numPages; n++) {
          setProgress(`Reading page ${n} of ${pdf.numPages}`)
          const content = await pageText(pdf, n)
          if (content.length < 20) scanned.push(n)
          else pages.push({ page: n, content, used_ocr: false })
        }
        if (scanned.length && form.get('ocr') === 'on') {
          if (scanned.length > MAX_SCANNED) {
            throw new UserError(
              `${scanned.length} pages have no text. At most ${MAX_SCANNED} scanned pages can be read at once, so split the file.`,
            )
          }
          for (const [i, n] of scanned.entries()) {
            setProgress(`Reading scanned page ${i + 1} of ${scanned.length} with AI`)
            const { text } = await backend<{ text: string }>('assist', {
              action: 'read_image',
              request_id: crypto.randomUUID(),
              image: await toDataUrl(await pageImage(pdf, n)),
            })
            if (text) pages.push({ page: n, content: text, used_ocr: true })
          }
          pages.sort((a, b) => a.page - b.page)
        }
      } else {
        const text = await file.text()
        // Text files have no pages, so long ones are divided to keep each part manageable.
        for (let i = 0; i < text.length; i += 30000)
          pages.push({ page: i / 30000 + 1, content: text.slice(i, i + 30000), used_ocr: false })
      }
      if (!pages.some((p) => p.content.trim())) {
        throw new UserError(
          'No text was found. If this is a scan, tick “Read scanned pages with AI”.',
        )
      }

      setProgress('Saving')
      const hash = await sha256(file)
      const path = `${subject}/${hash}.${isPdf ? 'pdf' : 'txt'}`
      const id = await load<string>(
        db().rpc('create_resource', {
          p_resource: {
            subject_id: subject,
            unit_id: form.get('unit') || null,
            title: form.get('title'),
            trust: form.get('trust'),
            source_name: form.get('source_name'),
            source_url: form.get('source_url'),
            licence: form.get('licence'),
            permission_confirmed: form.get('permission') === 'on',
            byte_size: file.size,
            sha256: hash,
            storage_path: path,
          },
          p_pages: pages,
        }),
      ).catch((error: UserError) => {
        throw error.code === '23505'
          ? new UserError('This exact file was already added for this subject.')
          : error
      })
      const stored = await db()
        .storage.from('documents')
        .upload(path, new Blob([file], { type }), { contentType: type, upsert: true })
      if (stored.error) {
        await load(db().from('academic_resources').delete().eq('id', id))
        throw new UserError('The file could not be stored. Please try again.')
      }
      return id
    },
    (id) => navigate(`/admin/documents/${id}`),
  )
  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          upload.mutate(new FormData(event.currentTarget))
        }}
      >
        <TextField
          label="File"
          name="file"
          type="file"
          required
          accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
          className="[&_input]:py-2.5"
          hint="PDF, text or Markdown, up to 25 MB."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Title" name="title" required minLength={3} maxLength={200} />
          <Select label="Kind of source" name="trust" options={Object.entries(trusts)} />
          <SubjectPicker value={subject} onChange={setSubject} className="sm:col-span-2" />
          <Select
            key={subject}
            label="Unit"
            name="unit"
            options={[
              ['', 'Whole subject'],
              ...(units.data ?? []).map((u) => [u.id, `Unit ${u.number}: ${u.title}`] as const),
            ]}
          />
          <TextField
            label="Source"
            name="source_name"
            required
            minLength={2}
            maxLength={200}
            placeholder="Who published it"
          />
          <TextField
            label="Source link (optional)"
            name="source_url"
            type="url"
            pattern="https?://.*"
          />
        </div>
        <TextField
          label="Licence or permission"
          name="licence"
          required
          minLength={2}
          maxLength={300}
          hint="For example: CC BY 4.0, or “Written permission from the author, 12 January 2027”."
        />
        <Choice name="permission" required>
          We have the right to store this document and show extracts from it to students. Being able
          to download something does not give that right.
        </Choice>
        <Choice name="ocr">
          Read scanned pages with AI. This costs about one AI request per scanned page.
        </Choice>
        <ActionError error={upload.error} />
        <Button type="submit" busy={upload.isPending} className="justify-self-start">
          {upload.isPending ? progress || 'Opening the file' : 'Upload and process'}
        </Button>
        {upload.isPending && (
          <p className="text-muted">Keep this page open until the upload is finished.</p>
        )}
      </form>
    </Card>
  )
}

type Job = {
  step: string
  done_count: number
  total_count: number
  attempts: number
  last_error: string | null
}
type Chunk = { id: string; position: number; page: number; content: string }

export function DocumentPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const document = useQuery({
    queryKey: ['document', id],
    queryFn: async () => {
      const [resource, job] = await Promise.all([
        load<Resource | null>(
          db().from('academic_resources').select('*').eq('id', id!).maybeSingle(),
        ),
        load<Job | null>(
          db()
            .from('ingestion_jobs')
            .select('step, done_count, total_count, attempts, last_error')
            .eq('resource_id', id!)
            .maybeSingle(),
        ),
      ])
      return { resource, job }
    },
  })
  const review = useAction((input: { approve: boolean; note: string }) =>
    load(
      db().rpc('review_resource', { p_resource: id, p_approve: input.approve, p_note: input.note }),
    ),
  )
  const retry = useAction(() => load(db().rpc('retry_ingestion', { p_resource: id })))
  const remove = useAction(
    async (path: string | null) => {
      if (path) {
        const { error } = await db().storage.from('documents').remove([path])
        if (error) throw new UserError('The file could not be deleted. Please try again.')
      }
      await loadChange(db().from('academic_resources').delete().eq('id', id!).select('id'))
    },
    () => navigate('/admin/documents'),
  )
  // Browsers allow a new tab only at the moment of the click, so it opens before the address is known.
  const openFile = useAction(async ({ path, tab }: { path: string; tab: Window | null }) => {
    if (!tab)
      throw new UserError(
        'Your browser blocked the new tab. Allow pop-ups for this website and try again.',
      )
    tab.opener = null
    const { data, error } = await db().storage.from('documents').createSignedUrl(path, 60)
    if (error) {
      tab.close()
      throw new UserError('The file could not be opened.')
    }
    tab.location.replace(data.signedUrl)
  })
  return (
    <Loaded query={document}>
      {({ resource, job }) =>
        resource ? (
          <Page
            title={resource.title}
            back={{ to: '/admin/documents', label: 'Documents' }}
            intro={
              <>
                <Badge tone={statuses[resource.status][1]}>{statuses[resource.status][0]}</Badge>{' '}
                {trusts[resource.trust]}, version {resource.content_version}
              </>
            }
            actions={
              <>
                {resource.storage_path && (
                  <Button
                    variant="secondary"
                    size="small"
                    busy={openFile.isPending}
                    onClick={() =>
                      openFile.mutate({
                        path: resource.storage_path!,
                        tab: window.open('', '_blank'),
                      })
                    }
                  >
                    Open original
                  </Button>
                )}
                <ConfirmButton
                  label="Delete"
                  title="Delete this document?"
                  confirm="Delete document"
                  busy={remove.isPending}
                  onConfirm={() => remove.mutate(resource.storage_path)}
                >
                  The file and its text will be removed for good. The tutor can no longer cite it.
                </ConfirmButton>
              </>
            }
          >
            <ActionError error={remove.error ?? openFile.error} />
            <Card>
              <dl className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Source', resource.source_name],
                  ['Licence or permission', resource.licence],
                  ['Added', formatDateTime(resource.created_at)],
                  [
                    'Approved',
                    resource.approved_at ? formatDateTime(resource.approved_at) : 'Not approved',
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {resource.source_url && (
                <a
                  href={resource.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-block break-all text-accent underline"
                >
                  {resource.source_url}
                </a>
              )}
            </Card>
            {resource.status === 'processing' && job && <Processing id={resource.id} job={job} />}
            {resource.status === 'failed' && (
              <Notice tone="error">
                <p>Processing stopped after several tries. {job?.last_error}</p>
                <Button
                  variant="secondary"
                  size="small"
                  className="mt-3"
                  busy={retry.isPending}
                  onClick={() => retry.mutate()}
                >
                  Try again
                </Button>
              </Notice>
            )}
            {['review', 'approved', 'rejected'].includes(resource.status) && (
              <Card>
                <h2 className="text-xl font-bold">Review</h2>
                <p className="mt-1 text-muted">
                  Compare the text below with the original, then decide.
                </p>
                <form
                  className="mt-4 grid gap-4"
                  onSubmit={(event) => {
                    event.preventDefault()
                    const approve =
                      (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') ===
                      'approve'
                    review.mutate({
                      approve,
                      note: new FormData(event.currentTarget).get('note') as string,
                    })
                  }}
                >
                  <TextArea
                    label="Review note"
                    name="note"
                    rows={2}
                    maxLength={500}
                    defaultValue={resource.review_note}
                  />
                  <ActionError error={review.error} />
                  <div className="flex flex-wrap gap-3">
                    {resource.status !== 'approved' && (
                      <Button type="submit" value="approve" busy={review.isPending}>
                        Approve
                      </Button>
                    )}
                    {resource.status !== 'rejected' && (
                      <Button
                        type="submit"
                        value="reject"
                        variant="danger"
                        size="normal"
                        busy={review.isPending}
                      >
                        {resource.status === 'approved' ? 'Withdraw approval' : 'Reject'}
                      </Button>
                    )}
                  </div>
                </form>
              </Card>
            )}
            <Chunks id={resource.id} />
          </Page>
        ) : (
          <div className="mx-auto max-w-xl px-4 py-12">
            <Notice tone="warning">This document was not found.</Notice>
          </div>
        )
      }
    </Loaded>
  )
}

/** Asks the backend for one batch after another. Leaving the page only pauses the work. */
function Processing({ id, job }: { id: string; job: Job }) {
  const step = useAction(() =>
    backend<{ worked: boolean; error?: string }>('ingest', { resource_id: id }),
  )
  const running = useRef(false)
  const problem = step.data?.error ?? step.error?.message ?? job.last_error
  useEffect(() => {
    if (running.current) return
    running.current = true
    // Waits longer after a problem, or while another window is working on this document.
    const wait = problem || step.data?.worked === false ? 5000 : 300
    const timer = setTimeout(
      () => step.mutate(undefined, { onSettled: () => void (running.current = false) }),
      wait,
    )
    return () => {
      clearTimeout(timer)
      running.current = false
    }
    // Runs again whenever a batch has finished.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.submittedAt, step.isPending])
  return (
    <Notice>
      <p role="status">
        {job.step === 'chunk'
          ? 'Splitting the text'
          : `Preparing for search: ${job.done_count} of ${plural(job.total_count, 'part')} done`}
        . Keep this page open. If you leave, open it again to continue.
      </p>
      {problem && <p className="mt-1">Last problem: {problem} Trying again.</p>}
    </Notice>
  )
}

const CHUNKS = 10
function Chunks({ id }: { id: string }) {
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const chunks = useQuery({
    queryKey: ['chunks', id, page],
    placeholderData: (previous) => previous,
    queryFn: () =>
      loadPage<Chunk>(
        db()
          .from('document_chunks')
          .select('id, position, page, content', { count: 'exact' })
          .eq('resource_id', id)
          .order('position')
          .range(page * CHUNKS, page * CHUNKS + CHUNKS - 1),
      ),
  })
  const save = useAction(
    (input: { chunk: string; content: string }) =>
      loadChange(
        db()
          .from('document_chunks')
          .update({ content: input.content })
          .eq('id', input.chunk)
          .select('id'),
      ),
    () => setEditing(null),
  )
  return (
    <Section title="Extracted text">
      <Loaded query={chunks}>
        {({ rows, total }) =>
          rows.length ? (
            <div>
              <List>
                {rows.map((chunk) => (
                  <li key={chunk.id} className="px-5 py-4">
                    <p className="mb-1 text-sm text-muted">
                      Part {chunk.position + 1}, page {chunk.page}
                    </p>
                    {editing === chunk.id ? (
                      <form
                        className="grid gap-3"
                        onSubmit={(event) => {
                          event.preventDefault()
                          save.mutate({
                            chunk: chunk.id,
                            content: new FormData(event.currentTarget).get('content') as string,
                          })
                        }}
                      >
                        <TextArea
                          label="Corrected text"
                          name="content"
                          rows={10}
                          required
                          maxLength={8000}
                          defaultValue={chunk.content}
                          hint="After a correction the document is processed again and needs a new approval."
                        />
                        <ActionError error={save.error} />
                        <div className="flex gap-3">
                          <Button type="submit" size="small" busy={save.isPending}>
                            Save
                          </Button>
                          <Button variant="secondary" size="small" onClick={() => setEditing(null)}>
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="break-words whitespace-pre-wrap">{chunk.content}</p>
                        <Button
                          variant="quiet"
                          size="small"
                          className="-ml-3.5"
                          onClick={() => setEditing(chunk.id)}
                        >
                          Correct this text
                        </Button>
                      </>
                    )}
                  </li>
                ))}
              </List>
              <Pager page={page} size={CHUNKS} total={total} onChange={setPage} />
            </div>
          ) : (
            <Empty title="The text is not ready yet" />
          )
        }
      </Loaded>
    </Section>
  )
}
