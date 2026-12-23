import { callBackend, pause, shortWait, UserError } from '@/lib/data'
import type { Language } from '@/lib/format'

export type Citation = {
  number: number
  title: string
  source: string
  url: string | null
  page: number
  trust: 'official' | 'teacher' | 'open_resource'
  /** The paper and syllabus that the document belongs to. Older answers do not have it. */
  paper?: string
  excerpt: string
}
export type Answer = {
  answer: string
  message_id: number
  citations: Citation[]
  incomplete: boolean
  /** Who wrote it: the AI, or our own question bank while no AI model is free. */
  origin?: 'ai' | 'library' | 'none'
  /** In how many seconds the AI can probably answer. Then its answer replaces this one. */
  wait?: number | null
  language: Language
  search_failed?: boolean
}

/** Sends a question and calls onText as each piece of the answer arrives. */
export async function askTutor(
  question: { session_id: string; request_id: string } & (
    { message: string } | { replaces: number }
  ),
  onText: (piece: string) => void,
  signal: AbortSignal,
  onWait: (seconds: number) => void = () => {},
): Promise<Answer> {
  const response = await callBackend('tutor', question, signal).catch(async (error: unknown) => {
    // Someone who asks very quickly waits for their turn instead of reading an error.
    const seconds = shortWait(error)
    if (seconds === null) throw error
    onWait(seconds)
    await pause(seconds, signal)
    onWait(0)
    return callBackend('tutor', question, signal)
  })
  // Greetings come back as one ordinary reply.
  if (!response.headers.get('content-type')?.includes('event-stream')) return response.json()

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const events = buffer.split('\n\n')
    buffer = events.pop()!
    for (const event of events) {
      const data = JSON.parse(event.slice('data: '.length))
      if (data.type === 'text') onText(data.text)
      else if (data.type === 'done') return data
      else if (data.type === 'error') throw new UserError(data.message, data.code)
    }
  }
  throw new UserError('The connection ended before the answer was finished. Please try again.')
}
