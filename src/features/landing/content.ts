import type { BadgeTone } from '@/components/ui/Badge'

export const learningModes = [
  {
    name: 'Explain',
    ask: { lang: 'hi-Latn', text: 'Binary search kaise kaam karta hai?' },
    does: 'Breaks a concept into small steps, in the language you asked in.',
  },
  {
    name: 'Practise',
    ask: { lang: 'en', text: 'Give me three problems on linked lists.' },
    does: 'Sets problems at your level and offers a hint before any solution.',
  },
  {
    name: 'Test',
    ask: { lang: 'en', text: 'Quiz me on graph theory.' },
    does: 'Checks your answers and shows which idea went wrong.',
  },
  {
    name: 'Revise',
    ask: { lang: 'bn', text: 'পরীক্ষার আগে কোনগুলো আবার দেখব?' },
    does: 'Brings back the topics you found hard, so you can go over them again.',
  },
]

/** Pilot subjects. Codes and units stay out until the MAKAUT syllabus is verified (Phase 5). */
export const pilotSubjects = [
  { name: 'Data Structures & Algorithms', example: 'Arrays, linked lists, trees and sorting' },
  { name: 'Discrete Mathematics', example: 'Logic, sets, counting and graphs' },
  { name: 'Design & Analysis of Algorithms', example: 'Recurrences, greedy methods and more' },
]

export const contentLabels: { label: string; tone: BadgeTone; meaning: string }[] = [
  {
    label: 'Verified',
    tone: 'navy',
    meaning: 'Checked against the official syllabus document by a reviewer.',
  },
  { label: 'Teacher-approved', tone: 'teal', meaning: 'Reviewed and accepted by a teacher.' },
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
  'Set up classes and invite students',
  'Draft worksheets and question papers, then edit them before sharing',
  'Review submissions and see which topics a class finds difficult',
]

export const faqs = [
  {
    question: 'Can I use ShikkhaSetu now?',
    answer:
      'Not yet. Sign-in and the AI tutor are still to be built. The sample lesson on this page works today, and the roadmap shows what comes next.',
  },
  {
    question: 'Who will it be for at launch?',
    answer:
      'B.Tech students aged 18 or over, starting with three MAKAUT subjects. Support for younger students needs parental consent and extra safeguards, so it will come later.',
  },
  {
    question: 'Which languages will it support?',
    answer:
      'Bengali, Hindi and English, including messages that mix them. Technical terms will be explained in simple words.',
  },
  {
    question: 'Is this an official MAKAUT service?',
    answer:
      'No. It is an independent student project. Syllabus content will name its source and show whether it has been verified.',
  },
]
