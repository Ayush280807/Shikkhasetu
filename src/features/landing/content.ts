import type { BadgeTone } from '@/components/ui/Badge'
import { isConfigured } from '@/lib/supabase'

export const learningModes = [
  {
    name: 'Explain',
    sign: { bn: 'ব্যাখ্যা', hi: 'व्याख्या' },
    ask: { lang: 'hi-Latn', text: 'Binary search kaise kaam karta hai?' },
    does: 'Breaks a concept into small steps, in the language you asked in.',
  },
  {
    name: 'Practise',
    sign: { bn: 'অনুশীলন', hi: 'अभ्यास' },
    ask: { lang: 'en', text: 'Give me three problems on linked lists.' },
    does: 'Sets problems at your level and offers a hint before any solution.',
  },
  {
    name: 'Test',
    sign: { bn: 'পরীক্ষা', hi: 'परीक्षा' },
    ask: { lang: 'en', text: 'Quiz me on graph theory.' },
    does: 'Checks your answers and shows which idea went wrong.',
  },
  {
    name: 'Revise',
    sign: { bn: 'পুনরাবৃত্তি', hi: 'पुनरावृत्ति' },
    ask: { lang: 'bn', text: 'পরীক্ষার আগে কোনগুলো আবার দেখব?' },
    does: 'Brings back the topics you found hard, so you can go over them again.',
  },
]

/** Streams that have important questions. Each link opens the page of that stream. */
export const streamAreas = [
  {
    name: 'MAKAUT: computing',
    streams: [
      ['CSE', 'cse'],
      ['IT', 'it'],
      ['CSE (AI & ML)', 'cse-aiml'],
      ['AI & ML', 'aiml'],
      ['Data Science', 'ds'],
      ['Cyber Security', 'cse-cs'],
    ],
  },
  {
    name: 'MAKAUT: electronics and electrical',
    streams: [
      ['ECE', 'ece'],
      ['EE', 'ee'],
      ['EEE', 'eee'],
      ['AEIE', 'aeie'],
      ['Biomedical', 'bme'],
    ],
  },
  {
    name: 'MAKAUT: mechanical, civil and more',
    streams: [
      ['Mechanical', 'me'],
      ['Automobile', 'ae'],
      ['Civil', 'ce'],
      ['Chemical', 'che'],
      ['Food Technology', 'ft'],
      ['Biotechnology', 'bt'],
      ['Textile', 'tt'],
    ],
  },
  {
    name: 'University of Calcutta',
    streams: [
      ['B.Com.', 'cu-commerce'],
      ['BBA', 'cu-bba'],
      ['English', 'cu-english'],
      ['History', 'cu-history'],
      ['Chemistry', 'cu-chemistry'],
      ['Physics', 'cu-physics'],
    ],
  },
  {
    name: 'University of Kalyani',
    streams: [
      ['English', 'ku-english'],
      ['Education', 'ku-education'],
      ['Computer Science', 'ku-computer-science'],
      ['Botany', 'ku-botany'],
    ],
  },
  {
    name: 'West Bengal State University',
    streams: [
      ['B.Com.', 'wbsu-commerce'],
      ['Political Science', 'wbsu-political-science'],
      ['Mathematics', 'wbsu-mathematics'],
      ['Zoology', 'wbsu-zoology'],
    ],
  },
  {
    name: 'Bankura University',
    streams: [
      ['Bengali', 'bku-bengali'],
      ['Geography', 'bku-geography'],
      ['Nutrition', 'bku-nutrition'],
      ['Social Work', 'bku-social-work'],
    ],
  },
  {
    name: 'University of Health Sciences',
    streams: [
      ['Physiotherapy', 'hs-physiotherapy'],
      ['Operation Theatre', 'hs-operation-theatre'],
      ['Critical Care', 'hs-critical-care'],
      ['Physician Assistant', 'hs-physician-assistant'],
    ],
  },
] as const

export const contentLabels: { label: string; tone: BadgeTone; meaning: string }[] = [
  {
    label: 'Verified',
    tone: 'navy',
    meaning: 'Checked against the official syllabus document by a reviewer.',
  },
  {
    label: 'Teacher-approved',
    tone: 'teal',
    meaning: 'Teaching material accepted by a teacher and an administrator.',
  },
  {
    label: 'AI-generated',
    tone: 'sun',
    meaning: 'Written by the AI tutor. Useful for learning, but it can be wrong.',
  },
  {
    label: 'Unverified',
    tone: 'outline',
    meaning: 'Not reviewed yet. Never shown as official syllabus material.',
  },
]

export const teacherTools = [
  'Create a class and invite students with a code',
  'Draft worksheets and question papers, then edit them before sharing',
  'Review submissions and see which topics a class finds difficult',
]

export const faqs = [
  isConfigured
    ? {
        question: 'Does it cost anything?',
        answer:
          'No. It is free, with a daily limit on AI requests so that costs stay under control. The important questions and the checked question bank do not use any of them.',
      }
    : {
        question: 'Can I use ShikkhaSetu now?',
        answer:
          'You can try the sample lesson on this page. Accounts will open once the sign-in and AI services have been connected.',
      },
  {
    question: 'Who is it for?',
    answer:
      'Students of every university in West Bengal, in any subject. The syllabi and important questions cover MAKAUT B.Tech and many courses of other universities, such as Calcutta, Kalyani, Bankura and the University of Health Sciences. They are open to everyone. With another course you add your own subjects. An account is for people aged 18 or over, because younger students need parental consent and extra safeguards that we have not built yet.',
  },
  {
    question: 'Are the important questions from past papers?',
    answer:
      'No. They were written for ShikkhaSetu from the published syllabi. They show what to revise, but nobody can promise that one of them will be in your exam. A label says whether a teacher has checked them.',
  },
  {
    question: 'Which languages does it support?',
    answer:
      'The tutor answers in Bengali, Hindi and English, and understands messages that mix them. Menus are in English for now.',
  },
  {
    question: 'Can the AI be wrong?',
    answer:
      'Yes. Answers carry an AI label, and cite a page when they use a reviewed document. Check important facts, and report anything that looks wrong.',
  },
  {
    question: 'Who can see what I ask?',
    answer:
      'Only you. Teachers see your work for the classes you join, not your conversations or your own practice. The text you send is processed by our AI provider.',
  },
  {
    question: 'Is this an official service of a university?',
    answer:
      'No. It is an independent student project. Syllabus content names its source and shows whether it has been verified.',
  },
]
