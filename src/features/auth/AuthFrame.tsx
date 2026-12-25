import { BookOpenCheck, Languages, LockKeyhole, type LucideIcon, NotebookPen } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BridgeScene } from '@/components/BridgeScene'
import { Head } from '@/components/Head'
import { useEntrance } from '@/lib/entrance'

const reasons: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Languages,
    title: 'Ask in বাংলা, हिन्दी or English',
    text: 'The AI tutor gives a hint first, then explains step by step.',
  },
  {
    icon: BookOpenCheck,
    title: 'Study your own syllabus',
    text: 'Papers and important questions for your university, course and semester.',
  },
  {
    icon: NotebookPen,
    title: 'Practise and see what to revise',
    text: 'Your answers are marked, and you see which topics are still weak.',
  },
]
const firstSteps = [
  { title: 'Create your account', text: 'It is free, and an email address is enough.' },
  {
    title: 'Choose your college and course',
    text: 'If we have your syllabus, your papers are filled in for you.',
  },
  { title: 'Ask, practise, revise', text: 'Everything you do is saved in your account.' },
]

/** The frame of every page for logging in: the form, and beside it what is waiting inside. */
export function AuthFrame({
  title,
  description,
  intro,
  isNew = false,
  children,
}: {
  title: string
  description?: string
  intro?: ReactNode
  /** For someone without an account: shows what happens next. */
  isNew?: boolean
  children: ReactNode
}) {
  const entrance = useEntrance()
  return (
    <div className="grid grid-cols-1 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      <Head title={title} description={description} hidden={!description} />
      <div className="flex flex-col items-center px-4 pt-8 pb-16 sm:px-8 sm:pt-12 lg:justify-center">
        <div className={`w-full max-w-md ${entrance}`}>
          <h1 className="text-4xl font-extrabold">{title}</h1>
          {intro && <div className="mt-3 text-lg text-pretty text-muted">{intro}</div>}
          <div className="mt-7">{children}</div>
          <p className="mt-8 flex gap-3 border-t border-line pt-5 text-sm text-muted">
            <LockKeyhole aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent" />
            <span>
              Your conversations, pictures and practice are private to your account. Other students
              cannot open them.{' '}
              <Link to="/privacy" className="text-link">
                How we handle your data
              </Link>
            </span>
          </p>
        </div>
      </div>
      {/* On a phone only the bridge, on a computer the words in the sky above it. */}
      <div className="order-first night aspect-[800/340] overflow-hidden bg-[linear-gradient(#07121f,#0c2740_70%)] lg:flex lg:aspect-auto lg:flex-col">
        <div className="hidden max-w-xl px-10 pt-12 pb-4 lg:block xl:px-14">
          <p className="font-display text-4xl leading-[1.12] font-extrabold tracking-tight text-balance text-heading xl:text-[2.75rem]">
            {isNew
              ? 'Three steps to your own study desk.'
              : 'Every student deserves a teacher who never gives up.'}
          </p>
          <ul className="mt-8 grid gap-4.5">
            {isNew
              ? firstSteps.map(({ title: name, text }, i) => (
                  <Point key={name} title={name} text={text} mark={i + 1} />
                ))
              : reasons.map(({ icon: Icon, title: name, text }) => (
                  <Point
                    key={name}
                    title={name}
                    text={text}
                    mark={<Icon aria-hidden="true" className="size-5" />}
                  />
                ))}
          </ul>
        </div>
        <BridgeScene className="block aspect-[800/480] w-full lg:aspect-auto lg:h-0 lg:min-h-64 lg:flex-auto" />
      </div>
    </div>
  )
}

const Point = ({ title, text, mark }: { title: string; text: string; mark: ReactNode }) => (
  <li className="flex gap-4">
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised font-display font-bold text-sun-ink">
      {mark}
    </span>
    <span>
      <span className="block font-semibold text-heading">{title}</span>
      <span className="block text-muted">{text}</span>
    </span>
  </li>
)
