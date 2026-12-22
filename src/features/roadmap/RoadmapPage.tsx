import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Container } from '@/components/ui/Container'
import { usePageTitle } from '@/lib/usePageTitle'
import { phases, type PhaseStatus } from './roadmap'

const statusLook: Record<PhaseStatus, { label: string; tone: BadgeTone }> = {
  done: { label: 'Done', tone: 'navy' },
  current: { label: 'In progress', tone: 'sun' },
  planned: { label: 'Planned', tone: 'outline' },
}

export function RoadmapPage() {
  usePageTitle('Roadmap')
  return (
    <Container className="py-12 sm:py-20">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Roadmap</h1>
      <p className="mt-4 max-w-2xl text-lg text-slate">
        ShikkhaSetu is built and tested one phase at a time. Anything marked “Planned” doesn’t exist
        yet.
      </p>
      <ol className="mt-10 border-t border-line">
        {phases.map((phase) => (
          <li
            key={phase.number}
            className="grid grid-cols-[2.5rem_1fr] gap-x-3 gap-y-3 border-b border-line py-5 sm:grid-cols-[3.5rem_1fr_auto] sm:items-center"
          >
            <span
              aria-hidden="true"
              className="font-display text-2xl font-extrabold text-teal-deep"
            >
              {phase.number}
            </span>
            <div>
              <h2 className="text-xl font-bold">{phase.title}</h2>
              <p className="mt-1 text-slate">{phase.summary}</p>
            </div>
            <div className="col-start-2 sm:col-start-3">
              <Badge tone={statusLook[phase.status].tone}>{statusLook[phase.status].label}</Badge>
            </div>
          </li>
        ))}
      </ol>
    </Container>
  )
}
