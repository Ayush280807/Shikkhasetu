/** Works out which language to answer in, and recognises plain greetings. */

export type Language = 'en' | 'bn' | 'hi'
export const languageNames: Record<Language, string> = {
  en: 'English',
  bn: 'Bengali (বাংলা, in Bengali script)',
  hi: 'Hindi (हिन्दी, in Devanagari script)',
}

const requests: [Language, RegExp][] = [
  [
    'bn',
    /\b(in|into|to|using)\s+(simple\s+|easy\s+)?(bengali|bangla)\b|\b(bengali|bangla)\s*(te|e|mein|me|please)\b|বাংলা(য়|তে)|সহজ ভাষায়|बांग्ला में/iu,
  ],
  [
    'hi',
    /\b(in|into|to|using)\s+(simple\s+|easy\s+)?hindi\b|\bhindi\s*(mein|me|main|please|te)\b|हिन्दी में|हिंदी में|सरल भाषा में|হিন্দিতে/iu,
  ],
  [
    'en',
    /\b(in|into|to|using)\s+(simple\s+|easy\s+)?english\b|\benglish\s*(mein|me|te|please)\b|ইংরেজিতে|ইংরাজিতে|अंग्रेज़ी में|अंग्रेजी में/iu,
  ],
]

/** The language asked for in the message itself. The last one mentioned wins. */
export function requestedLanguage(text: string): Language | null {
  const found = requests
    .map(([language, pattern]) => ({
      language,
      at: text.normalize('NFC').search(normalise(pattern)),
    }))
    .filter((match) => match.at >= 0)
    .sort((a, b) => b.at - a.at)
  return found[0]?.language ?? null
}

/** Bengali letters like য় can be typed in two ways, so patterns are normalised like the text. */
function normalise(pattern: RegExp) {
  return new RegExp(pattern.source.normalize('NFC'), pattern.flags)
}

// Common words in Bengali and Hindi typed with English letters. Words the two languages
// share, such as "ki", are left out because they cannot tell them apart.
const romanBengali =
  /\b(kivabe|kibhabe|kemon|keno|kake|bole|bujhiye|bujhao|bojhao|amake|amar|tumi|apni|korbo|korte|hobe|hoy|ache|ektu|bolo|dao|shohoj|sohoj|ebong|theke)\b/giu
const romanHindi =
  /\b(kya|kaise|kyun|kyu|kyon|hai|hain|hota|hoti|karte|karo|karna|samjhao|samjhaiye|batao|bataiye|mujhe|mera|aap|tum|nahi|aur|matlab|kisko|kehte|mein)\b/giu

/** Detects the language of the message. Mixed text counts as Bengali or Hindi, not English. */
export function detectLanguage(text: string): Language {
  const bengali = text.match(/\p{Script=Bengali}/gu)?.length ?? 0
  const devanagari = text.match(/\p{Script=Devanagari}/gu)?.length ?? 0
  if (bengali + devanagari > 0) return bengali >= devanagari ? 'bn' : 'hi'
  const bn = text.match(romanBengali)?.length ?? 0
  const hi = text.match(romanHindi)?.length ?? 0
  if (bn === hi || Math.max(bn, hi) === 0) return 'en'
  return bn > hi ? 'bn' : 'hi'
}

/**
 * Explicit request first, then the saved preference, then the language of the message. The owner
 * decides which languages are offered. English always is.
 */
export function chooseLanguage(
  text: string,
  preference: Language | null,
  offered: Language[] = ['en', 'bn', 'hi'],
): Language {
  const wishes = [requestedLanguage(text), preference, detectLanguage(text)]
  return wishes.find((wish) => wish && offered.includes(wish)) ?? 'en'
}

const greeting =
  /^(hi+|hello+|hey+|good (morning|afternoon|evening)|namaste|namaskar|nomoshkar|salaam|হ্যালো|হাই|নমস্কার|শুভ সকাল|সুপ্রভাত|नमस्ते|नमस्कार|हैलो|हेलो|सुप्रभात)( (there|sir|madam|teacher|স্যার|सर))?[\s!.,।]*$/iu

const replies: Record<Language, string> = {
  en: 'Hello! What would you like to work on today? You can ask about a topic, share a problem you are stuck on, or ask me to quiz you.',
  bn: 'নমস্কার! আজ কী নিয়ে পড়তে চাও? কোনো বিষয় জিজ্ঞাসা করতে পারো, আটকে যাওয়া কোনো সমস্যা দিতে পারো, অথবা আমাকে প্রশ্ন করতে বলতে পারো।',
  hi: 'नमस्ते! आज आप क्या पढ़ना चाहेंगे? आप किसी विषय के बारे में पूछ सकते हैं, कोई अटका हुआ सवाल दे सकते हैं, या मुझसे प्रश्न पूछने को कह सकते हैं।',
}

/** A ready reply when the message is only a greeting, so no AI request is paid for. */
export function greetingReply(text: string, language: Language): string | null {
  return greeting.test(text.normalize('NFC').trim()) ? replies[language] : null
}
