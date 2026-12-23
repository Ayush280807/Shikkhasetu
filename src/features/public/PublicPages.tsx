import type { ReactNode } from 'react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'
import { Notice } from '@/components/ui/feedback'
import { isConfigured } from '@/lib/supabase'
import { usePageTitle } from '@/lib/usePageTitle'

const REPOSITORY = 'https://github.com/Ayush280807/sikshasetu'
const outside = 'font-semibold text-teal-deep underline underline-offset-4'

export function TextPage({
  title,
  intro,
  children,
}: {
  title: string
  intro: ReactNode
  children: ReactNode
}) {
  usePageTitle(title)
  return (
    <Container className="py-12 sm:py-20">
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      <div className="mt-4 max-w-2xl text-lg text-slate">{intro}</div>
      <div className="mt-10 max-w-3xl [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold [&_li+li]:mt-2 [&_p+p]:mt-4 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </Container>
  )
}

export function AboutPage() {
  return (
    <TextPage
      title="About"
      intro="ShikkhaSetu means “bridge of learning”. It is an independent student project from West Bengal."
    >
      <p>
        Many students understand an idea best in the language they speak at home, while their
        syllabus, books and exams are in English. ShikkhaSetu explains in Bengali, Hindi or English,
        keeps the technical terms students need for exams, and gives them time to think before
        showing an answer.
      </p>
      <h2>What we care about</h2>
      <ul>
        <li>A hint comes before the solution, because working it out is how people learn.</li>
        <li>
          Answers say where they come from. When there is no reviewed source, the tutor says that
          too.
        </li>
        <li>Students decide what the tutor remembers about them, and can delete it.</li>
        <li>Teachers check AI-written questions before a class sees them.</li>
      </ul>
      <h2>Not an official service</h2>
      <p>
        ShikkhaSetu is not affiliated with or endorsed by MAKAUT or any other university. For
        official information, use the university’s own website.
      </p>
    </TextPage>
  )
}

const features = [
  {
    title: 'For students',
    items: [
      'Important questions for the papers of 36 MAKAUT B.Tech streams, open to everyone',
      'An AI tutor with four modes: explain, practise, test and revise',
      'Answers in English, Bengali or Hindi, including questions that mix them',
      'Snap & Learn: turn a photo or PDF into text, correct it, then ask about it',
      'Practice sets and timed tests with marking, explanations and score history',
      'Progress for each topic, worked out only from quizzes you complete',
      'Optional learning memory that you can read, delete or switch off',
    ],
  },
  {
    title: 'For teachers',
    items: [
      'Classes that students join with a code',
      'AI-drafted questions that you edit before using',
      'Quizzes, printable worksheets and written assignments',
      'Submissions, feedback, corrected marks and a list of weak topics for each class',
      'Resources and announcements for each class',
    ],
  },
  {
    title: 'For administrators',
    items: [
      'Teacher approval, roles and account status',
      'Syllabus versions with their official source and a verification step',
      'Important questions to correct, and to mark as checked once a teacher has read them',
      'Document import with text review and approval before the tutor can cite anything',
      'AI models, request limits, a monthly budget and usage records',
      'Content reports and an activity log',
    ],
  },
]

export function FeaturesPage() {
  return (
    <TextPage
      title="Features"
      intro="What ShikkhaSetu does for each person who uses it, and what it cannot do yet."
    >
      {!isConfigured && (
        <Notice tone="warning">
          These features are built, but accounts are not open yet. The sign-in and AI services still
          have to be connected to this website.
        </Notice>
      )}
      {features.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <h2>Current limits</h2>
      <ul>
        <li>
          The important questions are not past papers. Each paper shows whether a teacher has
          checked its questions.
        </li>
        <li>
          Unit-by-unit syllabus text has been added for three CSE (AI & ML) subjects. For every
          other paper, the tutor teaches from general knowledge.
        </li>
        <li>
          Papers follow MAKAUT’s published course structures. An autonomous college can have its
          own.
        </li>
        <li>Students must be 18 or over.</li>
        <li>Menus and buttons are in English. The tutor’s answers are multilingual.</li>
        <li>AI answers and AI marking can be wrong. Teachers can correct marks for class work.</li>
      </ul>
      {isConfigured && (
        <ButtonLink to="/register" className="mt-10">
          Create an account
        </ButtonLink>
      )}
    </TextPage>
  )
}

export function ContactPage() {
  return (
    <TextPage
      title="Contact"
      intro="Questions, problems and ideas are handled on the project’s public GitHub page."
    >
      <p>
        <a
          href={`${REPOSITORY}/issues`}
          target="_blank"
          rel="noopener noreferrer"
          className={outside}
        >
          Open an issue on GitHub
        </a>
      </p>
      <Notice tone="warning" className="mt-5">
        Everything there is public. Do not include your email, phone number, marks or other personal
        information.
      </Notice>
      <h2>A wrong or harmful AI answer</h2>
      <p>
        Use “Report a problem” under the answer or question. An administrator sees the reported text
        and your reason, not the rest of your conversation.
      </p>
      <h2>Your data</h2>
      <p>You can download your data or delete your account yourself in Settings and privacy.</p>
    </TextPage>
  )
}
