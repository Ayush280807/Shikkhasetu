/**
 * TEST ONLY. Stands in for the AI company so tests are free and repeatable. Its answers are
 * fixed text and say so. It is never included in the website or the deployed functions.
 */
import {
  EMBEDDING_SIZE,
  type GenerateRequest,
  type Provider,
  ProviderError,
} from '../../supabase/functions/_shared/provider.ts'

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

function structured(request: GenerateRequest) {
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
  return {
    text: 'Find the time complexity of binary search.',
    unclear_parts: ['binary (first letter is faint)'],
  }
}

export function fakeProvider() {
  const requests: GenerateRequest[] = []
  /** busy: model ids that refuse because their limit has been reached, for `wait` seconds. */
  const settings = { fail: false, cutOff: false, answer: '', busy: [] as string[], wait: 30 }
  const provider: Provider = {
    async embed(_model, texts) {
      if (settings.fail) throw new ProviderError('http_500')
      return { vectors: texts.map(fakeVector), tokens: texts.join(' ').length }
    },
    async *generate(request) {
      requests.push(request)
      if (settings.busy.includes(request.model)) throw new ProviderError('http_429', settings.wait)
      if (settings.fail) throw new ProviderError('http_500')
      const text = request.schema
        ? JSON.stringify(structured(request))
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
  return { provider, requests, settings }
}
