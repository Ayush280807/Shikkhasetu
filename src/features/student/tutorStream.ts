import { callBackend, UserError } from '@/lib/data'
import type { Language } from '@/lib/format'

export type Citation = {
  number: number
  title: string
  source: string
  url: string | null
  page: number
  trust: 'official' | 'teacher' | 'open_resource'
  excerpt: string
}
export type Answer = {
  answer: string
  message_id: number
  citations: Citation[]
  incomplete: boolean
  language: Language
  search_failed?: boolean
}

/** Sends a question and calls onText as each piece of the answer arrives. */
export async function askTutor(
  question: { session_id: string; message: string; request_id: string },
  onText: (piece: string) => void,
  signal: AbortSignal,
): Promise<Answer> {
  const response = await callBackend('tutor', question, signal)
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
