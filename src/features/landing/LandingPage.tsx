import { Check, ChevronDown, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { BridgeScene } from '@/components/BridgeScene'
import { Head } from '@/components/Head'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'
import { TextField } from '@/components/ui/fields'
import { glide } from '@/lib/glide'
import { SITE } from '@/lib/site'
import { isConfigured } from '@/lib/supabase'
import { Bridge } from './Bridge'
import { contentLabels, faqs, streamAreas, teacherTools } from './content'
import { NightDesk } from './NightDesk'
import { SampleLesson } from './SampleLesson'

const heading = 'text-3xl font-extrabold sm:text-[2.75rem]'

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
      <Hero />
      {isConfigured && <Streams />}
      <HowItWorks />
      <Trust />
      <Teachers />
      <Faq />
      {isConfigured && <Closing />}
    </>
  )
}

function Hero() {
  return (
    <NightDesk>
      <div>
        <h1 className="text-[2.625rem] leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-6xl lg:text-[4.1rem]">
          Every student deserves a teacher who{' '}
          <span className="relative inline-block whitespace-nowrap">
            never gives up.
            <svg
              aria-hidden="true"
              viewBox="0 0 300 16"
              preserveAspectRatio="none"
              fill="none"
              className="absolute inset-x-0 top-full mt-1 h-3 w-full"
            >
              <path
                d="M3 13C80 1 220 1 297 13"
                pathLength="1"
                strokeDasharray="1"
                strokeWidth="5"
                strokeLinecap="round"
                className="animate-[draw_900ms_var(--ease-out-soft)_250ms_backwards] stroke-sun"
              />
            </svg>
          </span>
        </h1>
        <p className="mt-10 max-w-xl text-lg text-muted sm:text-xl">
          ShikkhaSetu teaches your college subjects step by step, in Bengali, Hindi or English. It
          gives you a hint first and waits while you think.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {isConfigured ? (
            <ButtonLink to="/register">Start learning</ButtonLink>
          ) : (
            <ButtonLink to="/features">See the features</ButtonLink>
          )}
          <span onClick={glide}>
            <ButtonLink to="/#how" variant="secondary">
              How it works
            </ButtonLink>
          </span>
        </div>
        <p className="mt-5 text-muted">
          {isConfigured
            ? 'Free, for students aged 18 or over at any university in West Bengal.'
            : 'Accounts aren’t open yet. The sample lesson on this page works now.'}
        </p>
      </div>
      <SampleLesson />
    </NightDesk>
  )
}

function Streams() {
  const navigate = useNavigate()
  return (
    <section
      id="streams"
      aria-labelledby="streams-title"
      className="border-t border-line bg-surface py-16 sm:py-24"
    >
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <div>
          <h2 id="streams-title" className={heading}>
            Your syllabus and important questions
          </h2>
          <p className="mt-4 text-lg text-muted">
            Open your paper to revise short and long questions, with the points a good answer needs.
            Many papers also list their units and topics. You do not need an account.
          </p>
          <form
            role="search"
            action="/important-questions"
            className="mt-7 flex items-end gap-2.5"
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
          <Link
            to="/important-questions"
            className="mt-2 inline-flex min-h-11 items-center text-link"
          >
            See all courses
          </Link>
        </div>
        <dl className="grid content-start gap-7">
          {streamAreas.map((area) => (
            <div key={area.name} className="reveal">
              <dt className="mb-3 font-semibold text-muted">{area.name}</dt>
              <dd className="flex flex-wrap gap-2.5">
                {area.streams.map(([name, slug]) => (
                  <Link
                    key={slug}
                    to={`/important-questions/${slug}`}
                    className="inline-flex min-h-12 items-center rounded-lg border border-edge/70 bg-well px-4.5 font-semibold text-heading lift"
                  >
                    {name}
                  </Link>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="py-16 sm:py-28">
      <Container>
        <h2 id="how-title" className={`max-w-2xl ${heading}`}>
          Four ways to work through a topic
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-muted">
          Ask the way you’d ask a friend. Here is a message you might send in each mode.
        </p>
        <Bridge />
      </Container>
    </section>
  )
}

function Trust() {
  return (
    <section aria-labelledby="trust-title" className="pb-16 sm:pb-28">
      <Container className="grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-16">
        <div>
          <h2 id="trust-title" className={heading}>
            You’ll always know where an answer came from
          </h2>
          <p className="mt-4 text-lg text-muted">
            Study material carries a label, so a guess never looks like the official syllabus.
          </p>
        </div>
        <dl className="reveal divide-y divide-line panel px-6">
          {contentLabels.map((item) => (
            <div key={item.label} className="grid gap-2.5 py-5 sm:grid-cols-[11rem_1fr] sm:gap-6">
              <dt>
                <Badge tone={item.tone}>{item.label}</Badge>
              </dt>
              <dd>{item.meaning}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  )
}

function Teachers() {
  return (
    <section
      id="teachers"
      aria-labelledby="teachers-title"
      className="border-y border-line bg-linear-to-br from-accent-soft to-surface to-60% py-16 sm:py-28"
    >
      <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 id="teachers-title" className={heading}>
            Teachers stay in charge
          </h2>
          <p className="mt-4 max-w-lg text-lg text-ink">
            AI can write the first draft. Teachers review and edit every question before they put it
            in a quiz for their class.
          </p>
          {isConfigured && (
            <ButtonLink to="/register" variant="secondary" className="mt-7">
              Apply as a teacher
            </ButtonLink>
          )}
        </div>
        <ul className="grid content-center gap-6 text-lg text-heading">
          {teacherTools.map((tool) => (
            <li key={tool} className="reveal flex gap-4">
              <Check aria-hidden="true" className="mt-1 size-5.5 shrink-0 text-sun-ink" />
              {tool}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Faq() {
  return (
    <section aria-labelledby="faq-title" className="py-16 sm:py-28">
      <Container className="grid gap-8 lg:grid-cols-[1fr_1.8fr] lg:gap-16">
        <h2 id="faq-title" className={heading}>
          Common questions
        </h2>
        <div className="border-t border-line">
          {faqs.map((faq) => (
            <details key={faq.question} className="group soft-open border-b border-line">
              <summary className="flex min-h-18 list-none items-center justify-between gap-4 text-lg font-semibold text-heading transition-colors hover:text-accent [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-180"
                />
              </summary>
              <p className="max-w-prose pb-6 text-muted">{faq.answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  )
}

function Closing() {
  return (
    <section aria-labelledby="closing-title" className="pb-20 sm:pb-28">
      <Container>
        <div className="reveal relative isolate overflow-hidden rounded-2xl night bg-[linear-gradient(#07121f,#0c2740_75%)] p-7 pb-60 sm:p-14 sm:pb-14 lg:py-24">
          <h2 id="closing-title" className="max-w-md text-3xl font-extrabold sm:text-4xl">
            Start with the question you are stuck on
          </h2>
          <ButtonLink to="/register" className="mt-7">
            Create your free account
          </ButtonLink>
          <BridgeScene className="absolute right-0 bottom-0 -z-10 h-60 w-full sm:h-[115%] sm:w-auto sm:mask-[linear-gradient(90deg,transparent,black_45%)]" />
        </div>
      </Container>
    </section>
  )
}
