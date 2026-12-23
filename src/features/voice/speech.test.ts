import { describe, expect, it } from 'vitest'
import { mainLanguage, pickVoice, sayMaths, toSpeech, type Voice } from './speech'
import { insertWords, typeInto } from './voice'

const say = (text: string) => toSpeech(text).map((part) => part.text)

describe('the words that are read aloud', () => {
  it('leaves out marks that are only for the eye', () => {
    expect(
      say(
        '## Stack\n\nA **stack** is a *list* with `push` and `pop` [1]. See [the book](https://a.example/x).\n\n- Last in\n- First out\n\n---\n',
      ),
    ).toEqual([
      'Stack',
      'A stack is a list with push and pop.',
      'See the book.',
      'Last in',
      'First out',
    ])
  })

  it('keeps underscores and stars that belong to a word', () => {
    expect(say('Use `top_of_stack` and my_list here.')).toEqual([
      'Use top_of_stack and my_list here.',
    ])
  })

  it('reads tables line by line and names code instead of reading it', () => {
    expect(
      say('| Case | Time |\n|---|:---:|\n| best | O(1) |\n\n```c\nint x = 1;\n```\nDone.'),
    ).toEqual(['Case, Time.', 'best, O(1).', 'The code is on the screen.', 'Done.'])
  })

  it('says simple maths in words', () => {
    expect(sayMaths('n^2 + 1')).toBe('n squared plus 1')
    expect(sayMaths('\\frac{n(n-1)}{2}')).toBe('n(n minus 1) over 2')
    expect(sayMaths('\\frac{\\sqrt{x}}{y^{3}}')).toBe('the root of x over y cubed')
    expect(sayMaths('T(n) \\le 2^{n-1}')).toBe('T(n) is at most 2 to the power n minus 1')
    expect(sayMaths('\\Theta(n \\log n)')).toBe('Theta (n log n)')
    expect(sayMaths('x_i \\in \\text{set}')).toBe('x i in set')
    expect(sayMaths('x^23')).toBe('x to the power 23')
  })

  it('points to formulas that nobody can follow by ear', () => {
    expect(sayMaths('\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}')).toBeNull()
    expect(say('So $$\\begin{matrix} a & b \\end{matrix}$$ holds.')).toEqual([
      'So the formula on the screen holds.',
    ])
    expect(say('Here $O(\\log n)$ is enough, and \\(n = 5\\) too.')).toEqual([
      'Here O(log n) is enough, and n equals 5 too.',
    ])
  })

  it('finds the language of every sentence', () => {
    const parts = toSpeech(
      'স্ট্যাক একটি তালিকা। It has two operations. ঢোকানো হলো push।\n\n১. ঢোকানো\n\n2.',
    )
    expect(parts.map((part) => part.language)).toEqual(['bn', 'en', 'bn', 'bn', 'bn', 'bn'])
    expect(mainLanguage(parts)).toBe('bn')
    expect(mainLanguage(toSpeech('स्टैक एक सूची है। It is easy.'))).toBe('hi')
    expect(toSpeech('```\nx\n```\nএটাই উত্তর।')[0]).toEqual({
      text: 'কোডটা স্ক্রিনে দেখো।',
      language: 'bn',
    })
  })

  it('cuts long sentences, because some voices stop in the middle of them', () => {
    const parts = say(`${'a word and another one, '.repeat(30)}end.`)
    expect(parts.length).toBeGreaterThan(3)
    expect(Math.max(...parts.map((part) => part.length))).toBeLessThanOrEqual(180)
    expect(parts.join(' ')).toBe(`${'a word and another one, '.repeat(30)}end.`)
    expect(say('x'.repeat(400)).join('')).toBe('x'.repeat(400))
  })

  it('has nothing to say for an empty answer, and is quick with a long one', () => {
    expect(toSpeech('')).toEqual([])
    expect(toSpeech('***\n\n---')).toEqual([])
    const started = performance.now()
    toSpeech('['.repeat(20_000) + '$'.repeat(20_001) + '\\frac{'.repeat(5_000) + '*_'.repeat(9_000))
    expect(performance.now() - started).toBeLessThan(2000)
  })
})

describe('the voice', () => {
  const voice = (voiceURI: string, lang: string, localService: boolean): Voice => ({
    voiceURI,
    name: voiceURI,
    lang,
    localService,
  })
  const voices = [
    voice('us-online', 'en-US', false),
    voice('us', 'en-US', true),
    voice('india', 'en-IN', true),
    voice('hindi-online', 'hi_IN', false),
  ]
  it('stays on the device when it can, and speaks like people in India', () => {
    expect(pickVoice(voices, 'en')?.voiceURI).toBe('india')
    expect(pickVoice(voices, 'hi')?.voiceURI).toBe('hindi-online')
    expect(pickVoice(voices, 'bn')).toBeNull()
  })
  it('is the chosen one while the browser still has it', () => {
    expect(pickVoice(voices, 'en', 'us-online')?.voiceURI).toBe('us-online')
    expect(pickVoice(voices, 'en', 'gone')?.voiceURI).toBe('india')
  })
})

describe('spoken words in a field', () => {
  it('stand at the end, at the cursor, or in place of the marked words', () => {
    expect(insertWords('', 'What is a heap?', 0, 0)).toEqual({
      text: 'What is a heap?',
      cursor: 15,
    })
    expect(insertWords('Tell me.', 'Now', 0, 0).text).toBe('Tell me. Now')
    expect(insertWords('What a heap?', 'is', 4, 4).text).toBe('What is a heap?')
    expect(insertWords('What is a hip?', 'heap', 10, 13)).toEqual({
      text: 'What is a heap?',
      cursor: 14,
    })
  })

  it('count as typed, up to the limit of the field', () => {
    const field = document.createElement('textarea')
    field.maxLength = 10
    document.body.append(field)
    const heard: string[] = []
    field.addEventListener('input', () => heard.push(field.value))
    typeInto(field, 'a long sentence')
    expect(heard).toEqual(['a long sen'])
    expect(document.activeElement).toBe(field)
  })
})
