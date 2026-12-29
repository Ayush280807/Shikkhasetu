import { Plus, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Head } from '@/components/Head'
import { Evening } from '@/components/scenery/Evening'
import { LiftedHeading, SplitText } from '@/components/SplitText'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { TextField } from '@/components/ui/fields'
import { glide } from '@/lib/glide'
import { SITE } from '@/lib/site'
import { isConfigured } from '@/lib/supabase'
import { contentLabels, faqs, streamAreas, teacherTools } from './content'
import { Crossing } from './Crossing'
import { SampleLesson } from './SampleLesson'

const heading = 'text-[length:clamp(2.25rem,5vw,4.25rem)] leading-[1.02]'
/** The same margins as the poster at the top, so that everything below it stands in one line. */
const wide = 'mx-auto w-full max-w-[100rem] px-[max(1rem,5vw)]'

const description =
  'Learn your college subjects step by step in Bengali, Hindi or English, with an AI tutor that gives a hint first. For every university in West Bengal, with free important questions for MAKAUT B.Tech papers.'
const facts = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'ShikkhaSetu',
    url: `${SITE}/`,
    description,
    inLanguage: 'en',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  },
]

export function LandingPage() {
  return (
    <>
      <Head
        title="AI tutor for college students in West Bengal"
        description={description}
        facts={facts}
      />
      <Crossing>
        <Hero />
      </Crossing>
      {isConfigured && <Streams />}
      <Lesson />
      <Trust />
      <Teachers />
      <Faq />
      {isConfigured && <Closing />}
    </>
  )
}

function Hero() {
  return (
    <>
      <LiftedHeading className="max-w-[12em] text-[length:clamp(2rem,min(max(4.9vw,5.8svh),8.4svh,9.8vw),6rem)] leading-[1.02] tracking-[-0.03em]">
        <SplitText text="Every student deserves a teacher who" />{' '}
        <span className="whitespace-nowrap">
          <SplitText text="never gives up." from={6} />
        </span>
      </LiftedHeading>
      <p className="mt-[2.4svh] max-w-[39rem] text-lg leading-snug text-white sm:text-xl [@media(max-height:40rem)]:text-base">
        ShikkhaSetu teaches your college subjects step by step, in Bengali, Hindi or English. It
        gives you a hint first and waits while you think.
      </p>
      <div className="mt-[2.8svh] flex flex-wrap gap-3">
        {isConfigured ? (
          <ButtonLink to="/register">Start learning</ButtonLink>
        ) : (
          <ButtonLink to="/features">See the features</ButtonLink>
        )}
        <span onClick={glide}>
          <ButtonLink to="/#how" variant="secondary" className="border-white/70">
            How it works
          </ButtonLink>
        </span>
      </div>
      <p className="mt-[2.2svh] max-w-[34rem] leading-snug text-white">
        {isConfigured
          ? 'Free, for students aged 18 or over at any university in West Bengal.'
          : 'Accounts aren’t open yet. The sample lesson on this page works now.'}
      </p>
    </>
  )
}

/** All courses on one yellow board, like the lines at a station. */
function Streams() {
  const navigate = useNavigate()
  return (
    <section
      id="streams"
      aria-labelledby="streams-title"
      className="painted-sun py-16 sm:py-28"
      data-story="board"
    >
      <div className={wide}>
        <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
          <div data-rise>
            <h2 id="streams-title" className={heading}>
              Your syllabus and important questions
            </h2>
            <p className="mt-5 max-w-2xl text-xl leading-snug">
              Open your paper to revise short and long questions, with the points a good answer
              needs. Many papers also list their units and topics. You do not need an account.
            </p>
          </div>
          <form
            data-rise
            role="search"
            action="/important-questions"
            className="flex items-end gap-2.5"
            onSubmit={(event) => {
              event.preventDefault()
              const find = (new FormData(event.currentTarget).get('find') as string).trim()
              void navigate(`/important-questions?${new URLSearchParams({ find })}`)
            }}
          >
            <TextField
              label="Find your paper"
              name="find"
              type="search"
              required
              minLength={2}
              maxLength={100}
              placeholder="Name or code"
              className="min-w-0 flex-1"
            />
            <Button type="submit" aria-label="Search">
              <Search aria-hidden="true" className="size-5" />
            </Button>
          </form>
        </div>
        <ul className="mt-12 sm:mt-16">
          {streamAreas.map((area) => (
            <li key={area.name} className="relative">
              <i data-part="rule" className="absolute inset-x-0 top-0 h-0.75 bg-heading" />
              <div
                data-rise
                className="grid gap-x-10 gap-y-2 py-5 lg:grid-cols-[17rem_1fr] lg:items-baseline"
              >
                <h3 className="font-sans text-lg leading-snug font-semibold tracking-normal">
                  {area.name}
                </h3>
                <div className="-mx-2 flex flex-wrap gap-x-2 gap-y-1">
                  {area.streams.map(([name, slug]) => (
                    <Link
                      key={slug}
                      to={`/important-questions/${slug}`}
                      className="inline-flex min-h-11 items-center rounded-md px-2 font-display text-xl font-extrabold tracking-tight text-heading transition-colors duration-100 hover:bg-heading hover:text-sun sm:text-[1.65rem]"
                    >
                      {name}
                    </Link>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t-3 border-heading pt-7">
          <ButtonLink to="/important-questions">See all courses</ButtonLink>
        </div>
      </div>
    </section>
  )
}

function Lesson() {
  return (
    <section className="bg-canvas py-16 sm:py-28" data-story="deal">
      <div className={wide}>
        <SampleLesson />
      </div>
    </section>
  )
}

const stamps = {
  Verified: 'border-[#123b63] text-[#123b63] -rotate-3',
  'Teacher-approved': 'border-[#0a5a6a] text-[#0a5a6a] rotate-2',
  'AI-generated': 'border-[#a5382a] text-[#a5382a] -rotate-2',
  Unverified: 'border-dashed border-[#4a5f73] text-[#4a5f73] rotate-1',
} as Record<string, string>

/** Four labels, stamped on a page of an exercise book with its red margin. */
function Trust() {
  return (
    <section
      aria-labelledby="trust-title"
      className="overflow-clip daylight bg-paper py-16 sm:py-28"
    >
      <div className={`${wide} relative`} data-story="stamps">
        <i className="absolute -inset-y-28 left-[max(1rem,5vw)] w-0.75 bg-[#d8604f] max-sm:hidden" />
        <div className="sm:pl-10 lg:pl-16">
          <h2 id="trust-title" data-rise className={`max-w-4xl ${heading}`}>
            You’ll always know where an answer came from
          </h2>
          <p data-rise className="mt-5 max-w-2xl text-xl leading-snug">
            Study material carries a label, so a guess never looks like the official syllabus.
          </p>
          <dl className="mt-12 grid gap-x-12 sm:mt-16 md:grid-cols-2">
            {contentLabels.map((item) => (
              <div
                key={item.label}
                className="grid content-start justify-items-start gap-4 border-t-2 border-[#8fb4ca] pt-9 pb-11"
              >
                <dt>
                  <span
                    data-part="stamp"
                    className={`inline-block rounded-md border-5 px-4 pt-2 pb-1 font-display text-2xl font-extrabold tracking-tight outline-2 -outline-offset-10 outline-current sm:text-4xl ${stamps[item.label]}`}
                  >
                    {item.label}
                  </span>
                </dt>
                <dd className="max-w-md text-xl leading-snug">{item.meaning}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

function Teachers() {
  return (
    <section
      id="teachers"
      aria-labelledby="teachers-title"
      className="overflow-clip painted-brick py-16 sm:py-28"
    >
      <div className={`${wide} grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-20`}>
        <div>
          <h2 id="teachers-title" data-rise className={heading}>
            Teachers stay in charge
          </h2>
          <p data-rise className="mt-5 max-w-xl text-xl leading-snug">
            AI can write the first draft. Teachers review and edit every question before they put it
            in a quiz for their class.
          </p>
          <ul className="mt-8 max-w-xl text-lg">
            {teacherTools.map((tool) => (
              <li key={tool} data-rise className="border-t-2 border-line py-3.5">
                {tool}
              </li>
            ))}
          </ul>
          {isConfigured && (
            <ButtonLink to="/register" className="mt-6">
              Apply as a teacher
            </ButtonLink>
          )}
        </div>
        <Corrected />
      </div>
    </section>
  )
}

/** A question that the AI drafted, on its way through a teacher's hands. */
function Corrected() {
  return (
    <figure
      data-story="pen"
      className="daylight rotate-2 rounded-sm bg-paper p-6 pb-10 shadow-[14px_14px_0_#6d2016] sm:p-10 sm:pb-14"
    >
      <figcaption className="text-muted">A drafted question, corrected by a teacher</figcaption>
      <p className="mt-5 text-xl font-semibold text-heading sm:text-2xl">
        Which data structure does breadth-first search use?
      </p>
      <p className="relative mt-12 w-fit text-xl sm:text-2xl">
        Answer: a{' '}
        <span className="relative inline-block font-semibold">
          <del className="no-underline">stack</del>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            className="absolute -inset-x-2 inset-y-0 h-full w-[calc(100%+1rem)] fill-none stroke-[#c62f1f] stroke-[4]"
          >
            <path data-part="stroke" pathLength="1" d="M4 26C30 12 60 30 96 12" />
          </svg>
          <ins
            data-part="note"
            className="absolute bottom-[88%] left-1 font-display text-2xl font-extrabold -rotate-6 text-[#b3281a] no-underline sm:text-3xl"
          >
            queue
          </ins>
        </span>
      </p>
      <svg
        aria-hidden="true"
        viewBox="0 0 120 90"
        className="absolute right-6 bottom-4 w-24 fill-none stroke-[#c62f1f] stroke-[9] [stroke-linecap:round] sm:right-10 sm:w-32"
      >
        <path data-part="stroke" pathLength="1" d="M10 48C22 56 30 68 38 80C52 48 76 22 112 8" />
      </svg>
    </figure>
  )
}

function Faq() {
  return (
    <section aria-labelledby="faq-title" className="bg-canvas py-16 sm:py-28">
      <div className={`${wide} grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-20`}>
        <h2 id="faq-title" data-rise className={`${heading} lg:sticky lg:top-28 lg:self-start`}>
          Common questions
        </h2>
        <div className="border-b-2 border-line">
          {faqs.map((faq) => (
            <details
              key={faq.question}
              data-rise
              className="group soft-open border-t-2 border-line"
            >
              <summary className="flex min-h-20 list-none items-center justify-between gap-6 py-4 font-display text-xl leading-tight font-bold text-heading transition-colors hover:text-sun-ink sm:text-2xl [&::-webkit-details-marker]:hidden">
                {faq.question}
                <Plus
                  aria-hidden="true"
                  strokeWidth={3}
                  className="size-7 shrink-0 text-sun-ink transition-transform duration-300 group-open:rotate-45"
                />
              </summary>
              <p className="max-w-prose pb-7 text-lg">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section
      aria-labelledby="closing-title"
      data-story="evening"
      className="relative isolate overflow-clip night bg-[#123b63] pt-16 pb-[24rem] sm:pt-24 sm:pb-[30rem]"
    >
      <div className={wide}>
        <h2 id="closing-title" className={`max-w-3xl ${heading}`}>
          Start with the question you are stuck on
        </h2>
        <ButtonLink to="/register" className="mt-8">
          Create your free account
        </ButtonLink>
      </div>
      <Evening className="absolute inset-0 -z-10" />
    </section>
  )
}
