import { BookOpen, Check, GraduationCap, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Head } from '@/components/Head'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { buttonStyle } from '@/components/ui/buttonStyle'
import { Container } from '@/components/ui/Container'
import { Notice } from '@/components/ui/feedback'
import { isConfigured } from '@/lib/supabase'

const REPOSITORY = 'https://github.com/Ayush280807/Shikkhasetu'
const text =
  'max-w-3xl [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold [&_li+li]:mt-2 [&_p+p]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ul+p]:mt-4'

function Top({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <>
      <Head title={title} description={description} />
      <h1 className="text-4xl font-extrabold sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{children}</p>
    </>
  )
}

/** A page to read. Long ones are given in parts, which are also listed beside the text. */
export function TextPage({
  title,
  description,
  intro,
  children,
  parts = [],
}: {
  title: string
  /** For search results and link previews. */
  description: string
  intro: string
  children?: ReactNode
  parts?: { title: string; body: ReactNode }[]
}) {
  const id = (title: string) => title.toLowerCase().replace(/[^a-z]+/g, '-')
  return (
    <Container className="py-12 sm:py-20">
      <Top title={title} description={description}>
        {intro}
      </Top>
      <div
        className={`mt-10 ${parts.length ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-16' : ''}`}
      >
        <div className={text}>
          {children}
          {parts.map((part) => (
            <section key={part.title} id={id(part.title)} className="scroll-mt-20">
              <h2>{part.title}</h2>
              {part.body}
            </section>
          ))}
        </div>
        {parts.length > 0 && (
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24">
              <p className="mb-2 font-semibold text-heading">On this page</p>
              <ul className="border-l border-line">
                {parts.map((part) => (
                  <li key={part.title}>
                    <Link
                      to={`#${id(part.title)}`}
                      className="-ml-px flex min-h-9 items-center border-l border-transparent py-1 pl-4 text-muted transition-colors hover:border-sun-ink hover:text-heading"
                    >
                      {part.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}
      </div>
    </Container>
  )
}

export function AboutPage() {
  return (
    <TextPage
      title="About"
      description="ShikkhaSetu means “bridge of learning”. An independent student project from West Bengal that explains college subjects in Bengali, Hindi and English."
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
    icon: BookOpen,
    items: [
      'The universities, colleges and courses of West Bengal, each with its official source',
      'The syllabus of your own batch where it has been added, and your own subjects where not',
      'Important questions for MAKAUT B.Tech and for honours courses of three more universities, open to everyone',
      'The units and topics of each paper where the official syllabus prints them',
      'A mark for the questions you have revised, kept in your own browser',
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
    icon: GraduationCap,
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
    icon: SlidersHorizontal,
    items: [
      'A control centre with accounts, activity, AI use and the state of the system',
      'Teacher approval, reviewers, suspension and an AI limit for a single person',
      'One owner, who alone chooses administrators and controls the AI, its budget and the switches',
      'Syllabus versions for each batch, with their official source and a verification step',
      'Imports from CSV or JSON files that are tried out first and can be undone',
      'Important questions to correct, and to mark as checked once a teacher has read them',
      'Document import with text review and approval before the tutor can cite anything',
      'AI models, request limits, a monthly budget and usage records',
      'Content reports, and an activity log that nobody can change',
    ],
  },
]

export function FeaturesPage() {
  return (
    <Container className="py-12 sm:py-20">
      <Top
        title="Features"
        description="What ShikkhaSetu does for students, teachers and administrators: important questions, an AI tutor, practice, tests and classes. And what it cannot do yet."
      >
        What ShikkhaSetu does for each person who uses it, and what it cannot do yet.
      </Top>
      {!isConfigured && (
        <Notice tone="warning" className="mt-8">
          These features are built, but accounts are not open yet. The sign-in and AI services still
          have to be connected to this website.
        </Notice>
      )}
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {features.map((group) => (
          <section key={group.title} className="reveal panel p-6 sm:p-7">
            <group.icon aria-hidden="true" className="size-7 text-accent" />
            <h2 className="mt-4 text-xl font-bold">{group.title}</h2>
            <ul className="mt-4 grid gap-3">
              {group.items.map((item) => (
                <li key={item} className="flex gap-3">
                  <Check aria-hidden="true" className="mt-0.75 size-5 shrink-0 text-sun-ink" />
                  {item}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <h2 className="mt-14 text-2xl font-bold">Current limits</h2>
      <ul className="mt-4 grid list-disc gap-x-12 gap-y-3 pl-5 marker:text-muted lg:grid-cols-2">
        <li>
          The important questions are not past papers. Each paper shows whether a teacher has
          checked its questions.
        </li>
        <li>
          Syllabi have been added for the B.Tech courses of MAKAUT and for many honours courses of
          the University of Calcutta, the University of Kalyani and West Bengal State University.
          For other courses you add your own subjects. An autonomous college can have its own
          syllabus.
        </li>
        <li>
          Outside MAKAUT only the major papers are listed, with their units and topics where the
          official document could be read. For MAKAUT only three CSE (AI & ML) subjects have units.
        </li>
        <li>
          The tutor teaches from general knowledge wherever no document has been added, and it says
          so.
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
    </Container>
  )
}

export function ContactPage() {
  return (
    <TextPage
      title="Contact"
      description="How to ask a question about ShikkhaSetu, report a problem or a wrong AI answer, and download or delete your data."
      intro="Questions, problems and ideas are handled on the project’s public GitHub page."
    >
      <a
        href={`${REPOSITORY}/issues`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonStyle()}
      >
        Open an issue on GitHub
      </a>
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
