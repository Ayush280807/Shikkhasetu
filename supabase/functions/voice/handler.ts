/**
 * Turns a short recording into text. The recording exists only in the memory of this request: it
 * goes to the AI service and is then forgotten. The student reads and corrects the text before
 * using it, so nothing is asked in their name.
 */
import { AppError, must, transcribe } from '../_shared/control.ts'
import { fileEndpoint, invalid, readId } from '../_shared/http.ts'
import type { Recording } from '../_shared/provider.ts'

/** Enough for a minute, also in browsers that record with twice the usual quality. */
const MAX_BYTES = 1_000_000
const languages = ['en', 'bn', 'hi'] as const

/** What a file really is, from its first bytes. The name and type that a browser claims do not count. */
async function kindOf(file: Blob): Promise<Recording['type'] | null> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const text = String.fromCharCode(...bytes)
  if (text.startsWith('\x1a\x45\xdf\xa3')) return 'webm'
  if (text.startsWith('OggS')) return 'ogg'
  return text.slice(4, 8) === 'ftyp' ? 'mp4' : null
}

/** Problems of the service. Typing always works, so that is what the student is told. */
const isUnavailable = (error: unknown) =>
  error instanceof AppError &&
  ['disabled', 'paused', 'budget', 'busy', 'not_connected', 'ai_failed'].includes(error.code)

export const handler = fileEndpoint(MAX_BYTES, async ({ user, context, file, details }) => {
  const key = readId(details.get('id'), 'The recording')
  const chosen = details.get('language')
  const language = languages.find((code) => code === chosen)
  if (chosen && !language) throw invalid('Choose English, Bengali or Hindi.')
  const agreed = must(
    await context.db
      .from('learning_preferences')
      .select('voice_consented_at')
      .eq('user_id', user)
      .maybeSingle(),
  )
  if (!agreed?.voice_consented_at) {
    throw new AppError(403, 'consent', 'Agree to the use of voice input first.')
  }
  const type = await kindOf(file)
  if (!type) throw invalid('This recording could not be read. Please try again, or type instead.')

  let text: string
  try {
    text = await transcribe(
      context,
      { user, key, purpose: 'voice', slot: 'speech' },
      { sound: file, type, language },
    )
  } catch (error) {
    if (!isUnavailable(error)) throw error
    throw new AppError(
      503,
      'voice_unavailable',
      'Voice input is not available right now. Please type instead.',
    )
  }
  if (!text) {
    throw new AppError(
      422,
      'nothing_heard',
      'No words could be heard. Speak a little closer to the microphone, or type instead.',
    )
  }
  return { text: text.slice(0, 5000) }
})
