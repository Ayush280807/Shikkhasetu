/** Help from our own question bank, for the moments when no AI model can answer. */
import type { AppError } from '../_shared/control.ts'
import type { Language } from '../_shared/language.ts'

export type Entry = {
  topic: string
  marks: number
  prompt: string
  answer: string
  title: string
  checked: boolean
}
type Reason = 'busy' | 'down' | 'day' | 'month' | 'off'

/** Why there is no new answer. Null when the student has to know something else instead. */
export function reasonFor(error: AppError): Reason | null {
  if (error.code === 'day' || error.code === 'month') return error.code
  if (['disabled', 'paused', 'budget'].includes(error.code)) return 'off'
  if (error.code === 'busy' && error.detail === 'http_429') return 'busy'
  return ['busy', 'not_connected', 'ai_failed', 'failures'].includes(error.code) ? 'down' : null
}

const texts: Record<
  Language,
  Record<Reason, string> & {
    found: string
    nothing: string
    unchecked: string
    tomorrow: string
    nextMonth: string
    more: (subject: string) => string
    marks: (marks: number) => string
  }
> = {
  en: {
    busy: 'I cannot write a new explanation at this moment, because many students are asking at the same time.',
    down: 'I cannot write a new explanation at this moment.',
    day: 'You have used your AI answers for today.',
    month: 'You have used your AI answers for this month.',
    off: 'New AI explanations are paused at the moment.',
    found: 'This is what our question bank has on your question:',
    nothing: 'Our question bank has nothing that fits your question well.',
    unchecked: 'A teacher has not checked these entries yet.',
    tomorrow: 'New AI answers are available again after midnight, Indian time.',
    nextMonth: 'New AI answers are available again next month.',
    more: (subject) => `Important questions with answers: ${subject}`,
    marks: (marks) => (marks === 1 ? '1 mark' : `${marks} marks`),
  },
  bn: {
    busy: 'এই মুহূর্তে অনেকে একসঙ্গে প্রশ্ন করছে, তাই নতুন করে ব্যাখ্যা লিখতে পারছি না।',
    down: 'এই মুহূর্তে নতুন করে ব্যাখ্যা লিখতে পারছি না।',
    day: 'আজকের জন্য তোমার AI উত্তর শেষ হয়ে গেছে।',
    month: 'এই মাসের জন্য তোমার AI উত্তর শেষ হয়ে গেছে।',
    off: 'এখন নতুন AI ব্যাখ্যা বন্ধ রাখা হয়েছে।',
    found: 'তোমার প্রশ্নের সঙ্গে মেলে এমন যা আমাদের প্রশ্নভান্ডারে আছে (লেখাগুলো ইংরেজিতে):',
    nothing: 'আমাদের প্রশ্নভান্ডারে এই প্রশ্নের সঙ্গে ভালোভাবে মেলে এমন কিছু নেই।',
    unchecked: 'এই লেখাগুলো এখনও কোনো শিক্ষক যাচাই করেননি।',
    tomorrow: 'ভারতীয় সময় রাত ১২টার পরে আবার নতুন AI উত্তর পাবে।',
    nextMonth: 'পরের মাসে আবার নতুন AI উত্তর পাবে।',
    more: (subject) => `উত্তরসহ গুরুত্বপূর্ণ প্রশ্ন: ${subject}`,
    marks: (marks) => `${marks} নম্বর`,
  },
  hi: {
    busy: 'इस समय बहुत से विद्यार्थी एक साथ प्रश्न पूछ रहे हैं, इसलिए मैं अभी नई व्याख्या नहीं लिख सकता।',
    down: 'मैं इस समय नई व्याख्या नहीं लिख सकता।',
    day: 'आज के लिए आपके AI उत्तर पूरे हो चुके हैं।',
    month: 'इस महीने के लिए आपके AI उत्तर पूरे हो चुके हैं।',
    off: 'अभी नई AI व्याख्याएँ रोकी गई हैं।',
    found: 'आपके प्रश्न से मेल खाने वाली यह सामग्री हमारे प्रश्न-भंडार में है (अंग्रेज़ी में):',
    nothing: 'हमारे प्रश्न-भंडार में इस प्रश्न से अच्छी तरह मेल खाने वाला कुछ नहीं है।',
    unchecked: 'इन उत्तरों को अभी किसी शिक्षक ने नहीं जाँचा है।',
    tomorrow: 'भारतीय समय के अनुसार आधी रात के बाद नए AI उत्तर फिर मिलेंगे।',
    nextMonth: 'नए AI उत्तर अगले महीने फिर मिलेंगे।',
    more: (subject) => `उत्तर सहित महत्वपूर्ण प्रश्न: ${subject}`,
    marks: (marks) => `${marks} अंक`,
  },
}

export function libraryAnswer(
  language: Language,
  entries: Entry[],
  about: { reason: Reason; subject?: string; page?: string | null },
) {
  const say = texts[language]
  const next = about.reason === 'day' ? say.tomorrow : about.reason === 'month' ? say.nextMonth : ''
  return [
    `${say[about.reason]} ${entries.length ? say.found : say.nothing}`,
    ...entries.map(({ topic, marks, prompt, answer }) => {
      const lines = answer.split('\n').filter((line) => line.trim())
      const points = marks === 1 ? lines.join('\n') : lines.map((line) => `- ${line}`).join('\n')
      return `### ${topic} (${say.marks(marks)})\n\n**${prompt}**\n\n${points}`
    }),
    [entries.some((entry) => !entry.checked) && say.unchecked, next].filter(Boolean).join(' '),
    about.page &&
      about.subject &&
      `[${say.more(about.subject)}](/app/important-questions/${about.page})`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
