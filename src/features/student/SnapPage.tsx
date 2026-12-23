import { useMutation } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { AiNotice } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ActionError, Notice } from '@/components/ui/feedback'
import { Select, TextArea } from '@/components/ui/fields'
import { Card, Page } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { VoiceInput } from '@/features/voice/VoiceInput'
import { backend, load, useAction, UserError } from '@/lib/data'
import { openPdf, pageImage, pageText, shrinkImage } from '@/lib/files'
import { plural } from '@/lib/format'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { useMySubjects } from './academics'

type Pdf = Awaited<ReturnType<typeof openPdf>>
type Reading = { text: string; unclear_parts: string[]; fromPicture: boolean }
const MAX_BYTES = 20 * 1024 * 1024

export function SnapPage() {
  const me = useMe()
  const platform = usePlatform()
  const navigate = useNavigate()
  const subjects = useMySubjects()
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null)
  const [pdf, setPdf] = useState<Pdf | null>(null)
  const [page, setPage] = useState('1')
  const [text, setText] = useState('')
  const [subject, setSubject] = useState('')
  const [isOver, setIsOver] = useState(false)

  // Previews hold the whole file in memory until they are released.
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.url)), [picture])
  useEffect(() => () => void pdf?.loadingTask.destroy(), [pdf])

  const choose = useMutation({
    mutationFn: async (file: File) => {
      read.reset()
      setText('')
      setPdf(null)
      setPicture(null)
      if (file.size > MAX_BYTES)
        throw new UserError('This file is larger than 20 MB. Choose a smaller one.')
      if (file.type === 'application/pdf') {
        setPdf(await openPdf(file))
        setPage('1')
      } else {
        const blob = await shrinkImage(file)
        setPicture({ blob, url: URL.createObjectURL(blob) })
      }
    },
  })

  const take = choose.mutate
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const file = event.clipboardData?.files[0]
      if (file) take(file)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [take])

  const read = useAction(
    async (): Promise<Reading> => {
      if (pdf) {
        const found = await pageText(pdf, Number(page))
        // Ordinary PDFs already contain their text, so no AI request is needed.
        if (found.length > 20) return { text: found, unclear_parts: [], fromPicture: false }
      }
      const blob = pdf ? await pageImage(pdf, Number(page)) : picture!.blob
      const path = `${me.id}/${crypto.randomUUID()}.jpg`
      const stored = await db()
        .storage.from('uploads')
        .upload(path, blob, { contentType: 'image/jpeg' })
      if (stored.error) {
        const refused = (stored.error as { statusCode?: string }).statusCode === '403'
        throw new UserError(
          refused
            ? `You can keep ${plural(platform.data?.pictures_kept ?? 60, 'picture')} at a time. Delete some in Settings and privacy, then try again.`
            : 'The picture could not be uploaded. Check your connection and try again.',
        )
      }
      const { id } = await load<{ id: string }>(
        db()
          .from('uploads')
          .insert({ storage_path: path, mime_type: 'image/jpeg', byte_size: blob.size })
          .select('id')
          .single(),
      )
      const result = await backend<Omit<Reading, 'fromPicture'>>('assist', {
        action: 'read_image',
        request_id: crypto.randomUUID(),
        upload_id: id,
      })
      return { ...result, fromPicture: true }
    },
    (result) => setText(result.text),
  )

  const ask = (instruction: string) => {
    const query = new URLSearchParams({ mode: 'explain', ...(subject && { subject }) })
    navigate(`/app/tutor?${query}`, { state: { send: `${instruction}\n\n${text.trim()}` } })
  }

  return (
    <Page
      title="Snap & Learn"
      intro="Turn a photo or PDF of a question into text, check it, then ask the tutor about it."
    >
      <AiNotice feature="image" />
      <Card>
        <label
          onDragOver={(event) => {
            event.preventDefault()
            setIsOver(true)
          }}
          onDragLeave={() => setIsOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setIsOver(false)
            const file = event.dataTransfer.files[0]
            if (file) choose.mutate(file)
          }}
          className={`flex min-h-52 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors hover:border-accent hover:bg-raised has-focus-visible:border-accent ${isOver ? 'border-sun-ink bg-sun-soft' : 'border-edge bg-well'}`}
        >
          <Camera aria-hidden="true" className="mb-1 size-9 text-accent" />
          <span className="font-display text-xl font-bold text-heading">
            Take a photo or choose a file
          </span>
          <span className="text-muted">You can also drop a file here or paste a screenshot.</span>
          <span className="text-sm text-muted">JPEG, PNG, WebP or PDF, up to 20 MB</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) choose.mutate(file)
              event.target.value = ''
            }}
          />
        </label>
        <div className="mt-4 grid gap-4 empty:hidden">
          <ActionError error={choose.error} />
          {picture && (
            <img
              src={picture.url}
              alt="The picture you chose"
              className="max-h-80 justify-self-center rounded-lg border border-line"
            />
          )}
          {pdf && (
            <Select
              label="Page with the question"
              value={page}
              onChange={(event) => setPage(event.target.value)}
              options={Array.from(
                { length: pdf.numPages },
                (_, i) => [String(i + 1), `Page ${i + 1}`] as const,
              )}
            />
          )}
          {(picture || pdf) && (
            <Button
              busy={read.isPending}
              onClick={() => read.mutate()}
              className="justify-self-start"
            >
              {read.isPending ? 'Reading' : 'Read the text'}
            </Button>
          )}
          <ActionError error={read.error} />
        </div>
        <p className="mt-4 text-sm text-muted">
          Pictures are stored privately and sent to the AI provider to be read. Avoid photos that
          show people or personal details. You can delete them in Settings.
        </p>
      </Card>

      {read.data && (
        <Card>
          <h2 className="text-xl font-bold">Check the text</h2>
          {read.data.fromPicture && (
            <Notice tone="warning" className="mt-3">
              {read.data.text ? (
                <>
                  Reading a picture can go wrong. Compare the text with your question and correct
                  it.
                  {read.data.unclear_parts.length > 0 && (
                    <>
                      <p className="mt-2 font-semibold">These parts were unclear:</p>
                      <ul className="list-disc pl-5">
                        {read.data.unclear_parts.map((part) => (
                          <li key={part}>{part}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              ) : (
                'No text was found. Try a sharper photo with good light, or type the question below.'
              )}
            </Notice>
          )}
          <div className="mt-4 grid gap-4">
            <TextArea
              label="Question text"
              rows={7}
              maxLength={5500}
              value={text}
              onChange={(event) => setText(event.target.value)}
              tool={(id) => <VoiceInput field={id} />}
            />
            {text.includes('$') && (
              <div>
                <p className="mb-1.5 font-semibold text-heading">How it will look</p>
                <div className="rounded-lg border border-line bg-well p-4">
                  <RichText>{text}</RichText>
                </div>
              </div>
            )}
            <Select
              label="Subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              options={[
                ['', 'General question'],
                ...(subjects.data ?? []).map((s) => [s.id, s.name] as const),
              ]}
            />
            <div className="flex flex-wrap gap-3">
              <Button
                disabled={!text.trim()}
                onClick={() => ask('Give me a hint to start this question:')}
              >
                Get a hint
              </Button>
              <Button
                variant="secondary"
                disabled={!text.trim()}
                onClick={() => ask('Solve this step by step and explain each step:')}
              >
                Show the full solution
              </Button>
            </div>
          </div>
        </Card>
      )}
    </Page>
  )
}
