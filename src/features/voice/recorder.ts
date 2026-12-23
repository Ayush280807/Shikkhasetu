import { UserError } from '@/lib/data'

/**
 * Records speech. The microphone is on only between `record` and the end of that recording, and
 * the recording ends as soon as the page goes to the background.
 */

/** The longest recording, in seconds. */
export const LONGEST = 60
/** Quieter than this, a microphone is switched off or covered. Even a whisper is louder. */
const SILENCE = 0.002

export const canRecord = () =>
  typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

export type Recording = {
  startedAt: number
  /** How loud it is right now, from 0 to 1. */
  loudness: () => number
  finish: () => void
  /** The finished recording. Null when the microphone heard nothing at all. */
  done: Promise<Blob | null>
}

const reasons: Record<string, string> = {
  NotAllowedError:
    'Your browser does not allow this website to use the microphone. You can allow it next to the address of the page, or type instead.',
  NotFoundError: 'No microphone was found on this device. Please type instead.',
  NotReadableError: 'Another program is using the microphone. Close it and try again.',
}

/** Turns the microphone on. Stopping `signal` turns it off again and forgets the recording. */
export async function record(signal: AbortSignal): Promise<Recording> {
  let stream: MediaStream | undefined
  const release = () => stream?.getTracks().forEach((track) => track.stop())
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
    })
    signal.throwIfAborted()
    return listen(stream, signal, release)
  } catch (error) {
    release()
    signal.throwIfAborted()
    throw new UserError(
      reasons[(error as Error).name] ?? 'The microphone could not be used. Please type instead.',
      'microphone',
    )
  }
}

function listen(stream: MediaStream, signal: AbortSignal, release: () => void): Recording {
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find((kind) =>
    MediaRecorder.isTypeSupported(kind),
  )
  const recorder = new MediaRecorder(stream, {
    ...(type && { mimeType: type }),
    audioBitsPerSecond: 32_000,
  })
  const parts: Blob[] = []
  recorder.addEventListener('dataavailable', (event) => parts.push(event.data))

  const meter = createMeter(stream)
  const finish = () => {
    if (recorder.state !== 'inactive') recorder.stop()
  }
  const onHidden = () => {
    if (document.hidden) finish()
  }
  const limit = setTimeout(finish, LONGEST * 1000)
  document.addEventListener('visibilitychange', onHidden)
  signal.addEventListener('abort', finish)

  const done = new Promise<Blob | null>((resolve, reject) => {
    recorder.addEventListener('stop', () => {
      clearTimeout(limit)
      document.removeEventListener('visibilitychange', onHidden)
      const wasSilent = meter.stop()
      release()
      if (signal.aborted) reject(signal.reason as Error)
      else resolve(wasSilent ? null : new Blob(parts, { type: recorder.mimeType }))
    })
  })
  // Nobody waits for a recording that was cancelled.
  done.catch(() => {})
  recorder.start()
  return { startedAt: Date.now(), loudness: meter.now, finish, done }
}

/** Measures how loud the microphone is, so that people see at once whether it hears them. */
function createMeter(stream: MediaStream) {
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  context.createMediaStreamSource(stream).connect(analyser)
  const wave = new Float32Array(analyser.fftSize)
  let loudest = 0
  let current = 0
  let measured = 0
  const timer = setInterval(() => {
    if (context.state !== 'running') return
    analyser.getFloatTimeDomainData(wave)
    current = Math.sqrt(wave.reduce((sum, value) => sum + value * value, 0) / wave.length)
    loudest = Math.max(loudest, current)
    measured++
  }, 60)
  return {
    now: () => Math.min(1, current * 7),
    /** Ends the measurement. True only when it is certain that nothing was heard. */
    stop() {
      clearInterval(timer)
      void context.close()
      return measured > 5 && loudest < SILENCE
    },
  }
}
