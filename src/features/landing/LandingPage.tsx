import { Check, ChevronDown } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Container } from '@/components/ui/Container'
import { isConfigured } from '@/lib/supabase'
import { usePageTitle } from '@/lib/usePageTitle'
import { AcademicBackdrop } from './AcademicBackdrop'
import { contentLabels, faqs, learningModes, streamAreas, teacherTools } from './content'
import { SampleLesson } from './SampleLesson'

export function LandingPage() {
  usePageTitle('A teacher who never gives up')
  return (
    <>
      <Hero />
      {isConfigured && <Streams />}
      <HowItWorks />
      <Trust />
      <Teachers />
      <Faq />
    </>
  )
}

function Hero() {
  return (
    <div className="relative overflow-hidden">
      <AcademicBackdrop />
      <Container className="relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-24">
        <div>
          <h1 className="text-[2.5rem] font-extrabold sm:text-5xl lg:text-6xl">
            Every student deserves a teacher who never gives up.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-slate sm:text-xl">
            ShikkhaSetu teaches B.Tech subjects step by step, in Bengali, Hindi or English. It gives
            you a hint first and waits while you think.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {isConfigured ? (
              <ButtonLink to="/register">Start learning</ButtonLink>
            ) : (
              <ButtonLink to="/features">See the features</ButtonLink>
            )}
            <ButtonLink to="/#how" variant="secondary">
              How it works
            </ButtonLink>
          </div>
          <p className="mt-5 text-slate">
            {isConfigured
              ? 'Free, for students aged 18 or over.'
              : 'Accounts aren’t open yet. The sample lesson on this page works now.'}
          </p>
        </div>
        <SampleLesson />
      </Container>
    </div>
  )
}

function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="bg-white py-16 sm:py-24">
      <Container>
        <h2 id="how-title" className="max-w-2xl text-3xl font-bold sm:text-4xl">
          Four ways to work through a topic
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-slate">
          Ask the way you’d ask a friend. Here is a message you might send in each mode.
        </p>
        <ul className="mt-10 border-t border-line">
          {learningModes.map((mode) => (
            <li
              key={mode.name}
              className="grid gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[9rem_1fr_1fr] md:items-center"
            >
              <h3 className="text-2xl font-bold">{mode.name}</h3>
              <p
                lang={mode.ask.lang}
                className="w-fit rounded-2xl rounded-bl-sm bg-teal-soft px-4 py-2.5 text-navy"
              >
                {mode.ask.text}
              </p>
              <p className="text-slate">{mode.does}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

function Streams() {
  return (
    <section id="streams" aria-labelledby="streams-title" className="pb-16 sm:pb-24">
      <Container className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div>
          <h2 id="streams-title" className="text-3xl font-bold sm:text-4xl">
            Important questions for every B.Tech stream
          </h2>
          <p className="mt-4 text-lg text-slate">
            Open your paper and revise the 1-mark, 5-mark and 15-mark questions, with the points a
            good answer needs. You do not need an account.
          </p>
          <ButtonLink to="/important-questions" className="mt-6">
            Find your paper
          </ButtonLink>
        </div>
        <dl className="grid content-start gap-6">
          {streamAreas.map((area) => (
            <div key={area.name}>
              <dt className="mb-2.5 font-semibold text-navy">{area.name}</dt>
              <dd className="flex flex-wrap gap-2.5">
                {area.streams.map(([name, slug]) => (
                  <Link
                    key={slug}
                    to={`/important-questions/${slug}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 font-medium text-navy hover:border-teal"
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

function Trust() {
  return (
    <section aria-labelledby="trust-title" className="bg-white py-16 sm:py-24">
      <Container>
        <h2 id="trust-title" className="max-w-2xl text-3xl font-bold sm:text-4xl">
          You’ll always know where an answer came from
        </h2>
        <p className="mt-4 max-w-2xl text-lg text-slate">
          Study material carries a label, so a guess never looks like the official syllabus.
        </p>
        <dl className="mt-10 grid gap-x-12 gap-y-7 md:grid-cols-2">
          {contentLabels.map((item) => (
            <div key={item.label}>
              <dt>
                <Badge tone={item.tone}>{item.label}</Badge>
              </dt>
              <dd className="mt-2 max-w-md">{item.meaning}</dd>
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
      className="bg-navy py-16 text-white sm:py-24"
    >
      <Container className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 id="teachers-title" className="text-3xl font-bold text-white sm:text-4xl">
            Teachers stay in charge
          </h2>
          <p className="mt-4 max-w-lg text-lg text-white/85">
            AI can write the first draft. Teachers review and edit every question before they put it
            in a quiz for their class.
          </p>
        </div>
        <ul className="grid content-center gap-5 text-lg">
          {teacherTools.map((tool) => (
            <li key={tool} className="flex gap-3">
              <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-sun" />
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
    <section aria-labelledby="faq-title" className="py-16 sm:py-24">
      <Container className="grid gap-8 lg:grid-cols-[1fr_1.8fr] lg:gap-16">
        <h2 id="faq-title" className="text-3xl font-bold sm:text-4xl">
          Common questions
        </h2>
        <div className="border-t border-line">
          {faqs.map((faq) => (
            <details key={faq.question} className="group border-b border-line">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold text-navy [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="max-w-prose pb-6 text-slate">{faq.answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  )
}
