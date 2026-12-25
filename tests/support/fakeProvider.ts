/**
 * TEST ONLY. Stands in for the AI company so tests are free and repeatable. Its answers are
 * fixed text and say so. It is never included in the website or the deployed functions.
 */
import { findByRules } from '../../supabase/functions/_shared/paper.ts'
import {
  EMBEDDING_SIZE,
  type GenerateRequest,
  type Provider,
  ProviderError,
  type Recording,
} from '../../supabase/functions/_shared/provider.ts'
import { makautPaper } from './papers.ts'

/** Texts that share words get similar vectors, so searching behaves sensibly. */
export function fakeVector(text: string) {
  const vector = new Array<number>(EMBEDDING_SIZE).fill(0)
  for (const word of text.toLowerCase().match(/[\p{L}\p{M}]{3,}/gu) ?? []) {
    let hash = 7
    for (const letter of word) hash = (hash * 31 + letter.codePointAt(0)!) % EMBEDDING_SIZE
    vector[hash]! += 1
  }
  const length = Math.hypot(...vector) || 1
  return vector.map((v) => v / length)
}

/** The listed topic that shares a word with the question. */
function topicOf(about: string, text: string) {
  const names = /Topics: (.*)/.exec(about)?.[1]!.split('; ') ?? []
  const words = new Set(text.toLowerCase().match(/[a-z]{4,}/g))
  const fits = (name: string) =>
    name
      .toLowerCase()
      .match(/[a-z]{4,}/g)
      ?.some((word) => words.has(word) || words.has(word.replace(/s$/, '')))
  return names.find(fits) ?? 'Data structures'
}

function structured(request: GenerateRequest, answer: string) {
  if (request.schema!.name === 'notice_summary')
    return { summary: answer || 'Test summary. The original notice has every date.' }
  if (request.schema!.name === 'questions') {
    const text = request.turns[0]!.content as string
    const count = Number(/exactly (\d+)/.exec(text)![1])
    const kinds = /Kinds to use: (.*)/.exec(text)![1]!.split(', ')
    return {
      questions: Array.from({ length: count }, (_, i) => {
        const kind = kinds[i % kinds.length]!
        const mcq = kind === 'mcq'
        return {
          kind,
          prompt: `Test question ${i + 1}: what does the test provider return?`,
          options: mcq ? ['Fixed text', 'A real answer', 'Nothing', 'An error'] : [],
          correct_option: mcq ? 0 : null,
          hint: 'Read the question.',
          model_answer: mcq ? '' : 'Fixed text',
          explanation: 'The test provider always returns fixed text.',
          topic_number: i + 1,
        }
      }),
    }
  }
  if (request.schema!.name === 'grades') {
    const answers = JSON.parse(request.turns[0]!.content as string) as {
      number: number
      max_score: number
    }[]
    return {
      grades: answers.map((a) => ({
        number: a.number,
        score: a.max_score / 2,
        feedback: 'Test feedback.',
      })),
    }
  }
  if (request.schema?.name === 'paper_questions') {
    const [about, part] = (request.turns[0]!.content as string).split('Lines:\n') as [
      string,
      string,
    ]
    const numbered = part.split('\n').map((line) => /^(\d+)\| ([\s\S]*)$/.exec(line)!)
    const offset = Number(numbered[0]![1]) - 1
    const found = findByRules(numbered.map((line) => ({ page: 1, text: line[2]! })))
    return {
      questions: found.map((item) => ({
        ...item,
        first: item.first + offset,
        last: item.last + offset,
        stem_first: item.stem_first && item.stem_first + offset,
        stem_last: item.stem_last && item.stem_last + offset,
        topic: topicOf(
          about,
          numbered
            .slice(item.first - 1, item.last)
            .map((line) => line[2])
            .join(' '),
        ),
        unsure: false,
      })),
    }
  }
  if (request.schema?.name === 'paper_topics') {
    const [about, list] = (request.turns[0]!.content as string).split('Questions:\n') as [
      string,
      string,
    ]
    return {
      questions: list.split('\n').map((line, i) => ({
        n: i + 1,
        kind: 'theory',
        topic: topicOf(about, line),
        unit: 0,
        difficulty: 2,
      })),
    }
  }
  return {
    text: request.system.includes('examination paper')
      ? makautPaper
      : 'Find the time complexity of binary search.',
    unclear_parts: ['binary (first letter is faint)'],
  }
}

/** What the stand-in hears in every recording, by the language that was chosen. */
const heard = {
  en: 'How does binary search work?',
  bn: 'বাইনারি সার্চ কীভাবে কাজ করে?',
  hi: 'बाइनरी सर्च कैसे काम करता है?',
}

export function fakeProvider() {
  const requests: GenerateRequest[] = []
  const recordings: (Recording & { model: string })[] = []
  /**
   * busy: model ids that refuse because their limit has been reached, for `wait` seconds.
   * empty: model ids that end without writing a word.
   */
  const settings = {
    fail: false,
    cutOff: false,
    answer: '',
    busy: [] as string[],
    empty: [] as string[],
    wait: 30,
    /** How long every recording is, in seconds. */
    seconds: 4,
    silent: false,
  }
  const provider: Provider = {
    async embed(_model, texts) {
      if (settings.fail) throw new ProviderError('http_500')
      return { vectors: texts.map(fakeVector), tokens: texts.join(' ').length }
    },
    async transcribe(model, recording) {
      recordings.push({ model, ...recording })
      if (settings.busy.includes(model)) throw new ProviderError('http_429', settings.wait)
      if (settings.fail) throw new ProviderError('http_500')
      const text = settings.silent ? '' : heard[recording.language ?? 'en']
      return { text, seconds: settings.seconds }
    },
    async *generate(request) {
      requests.push(request)
      if (settings.busy.includes(request.model)) throw new ProviderError('http_429', settings.wait)
      if (settings.fail) throw new ProviderError('http_500')
      if (settings.empty.includes(request.model)) {
        yield { type: 'text', text: '\n' }
        yield {
          type: 'end',
          usage: { input: 1000, cached: 0, output: 1800 },
          incomplete: true,
        }
        return
      }
      const text = request.schema
        ? JSON.stringify(structured(request, settings.answer))
        : settings.answer ||
          `This is a **test answer** with maths $O(\\log n)$${request.system.includes('[1]') && request.system.includes('Sources:\n') ? ' [1]' : ''}.`
      for (const piece of text.match(/[\s\S]{1,24}/g)!) yield { type: 'text', text: piece }
      yield {
        type: 'end',
        usage: { input: 1000, cached: 200, output: 300 },
        incomplete: settings.cutOff,
      }
    },
  }
  return { provider, requests, recordings, settings }
}
