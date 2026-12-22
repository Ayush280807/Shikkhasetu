/**
 * Pre-written text for the sample lesson. It is not AI output, and the page says so.
 * Bengali and Hindi lines should be reviewed by a fluent reader before public launch.
 */
export type LessonLanguage = 'en' | 'bn' | 'hi'

type LessonText = {
  name: string
  pick: string
  ask: (mid: number, target: number) => string
  hintBigger: (mid: number, target: number) => string
  hintSmaller: (mid: number, target: number) => string
  found: (target: number, checks: number, total: number) => string
  left: string
  right: string
  restart: string
}

export const lessonText: Record<LessonLanguage, LessonText> = {
  bn: {
    name: 'বাংলা',
    pick: 'কোন সংখ্যাটা খুঁজবে, বেছে নাও',
    ask: (mid, target) => `মাঝখানের সংখ্যা ${mid}। তুমি খুঁজছ ${target}। কোন দিকটা রাখব?`,
    hintBigger: (mid, target) =>
      `ঠিক হলো না। ${target} তো ${mid}-এর চেয়ে বড়, আর সংখ্যাগুলো বাঁ থেকে ডানে বাড়ছে। আবার চেষ্টা করো।`,
    hintSmaller: (mid, target) =>
      `ঠিক হলো না। ${target} তো ${mid}-এর চেয়ে ছোট, আর সংখ্যাগুলো বাঁ থেকে ডানে বাড়ছে। আবার চেষ্টা করো।`,
    found: (target, checks, total) =>
      `${target} পেয়ে গেছি, মাত্র ${checks} বার দেখে! একটা একটা করে খুঁজলে ${total} বার পর্যন্ত লাগতে পারত।`,
    left: 'বাঁ দিক',
    right: 'ডান দিক',
    restart: 'আবার শুরু',
  },
  hi: {
    name: 'हिन्दी',
    pick: 'कौन-सी संख्या ढूँढनी है, चुनो',
    ask: (mid, target) => `बीच की संख्या ${mid} है। तुम्हें ${target} चाहिए। कौन-सा हिस्सा रखें?`,
    hintBigger: (mid, target) =>
      `यह सही नहीं है। ${target}, ${mid} से बड़ी है और संख्याएँ बाएँ से दाएँ बढ़ती हैं। फिर से कोशिश करो।`,
    hintSmaller: (mid, target) =>
      `यह सही नहीं है। ${target}, ${mid} से छोटी है और संख्याएँ बाएँ से दाएँ बढ़ती हैं। फिर से कोशिश करो।`,
    found: (target, checks, total) =>
      `${target} मिल गई, सिर्फ़ ${checks} बार देखकर! एक-एक करके ढूँढते तो ${total} बार तक देखना पड़ सकता था।`,
    left: 'बायाँ हिस्सा',
    right: 'दायाँ हिस्सा',
    restart: 'फिर से शुरू',
  },
  en: {
    name: 'English',
    pick: 'Pick a number to look for',
    ask: (mid, target) =>
      `The middle number is ${mid}. You want ${target}. Which half should we keep?`,
    hintBigger: (mid, target) =>
      `Not quite. ${target} is bigger than ${mid}, and the numbers go up from left to right. Try again.`,
    hintSmaller: (mid, target) =>
      `Not quite. ${target} is smaller than ${mid}, and the numbers go up from left to right. Try again.`,
    found: (target, checks, total) =>
      `Found ${target} in ${checks} ${checks === 1 ? 'check' : 'checks'}. Looking one by one could take up to ${total}.`,
    left: 'Left half',
    right: 'Right half',
    restart: 'Start again',
  },
}

export const lessonLanguages: LessonLanguage[] = ['bn', 'hi', 'en']
