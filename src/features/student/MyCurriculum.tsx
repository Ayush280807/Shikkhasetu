import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { stateMeaning, StateBadge } from '@/components/StateBadge'
import { ActionError, ConfirmButton, Loaded, Notice } from '@/components/ui/feedback'
import { Card, Section } from '@/components/ui/Page'
import { load, useAction } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { db } from '@/lib/supabase'
import { admissionYears, type Curriculum, useCurriculum } from './academics'

const kinds = {
  move: 'Change of syllabus',
  backlog: 'Papers you still have to pass',
  bridge: 'Extra course',
}
const outside = (href: string, text: ReactNode) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
    {text}
  </a>
)

/** Which syllabus applies to the student, why, and what is known about its source. */
export function MyCurriculum({ onProfile }: { onProfile?: boolean }) {
  const curriculum = useCurriculum()
  return (
    <Loaded query={curriculum}>
      {(data) => (data ? <Explained data={data} onProfile={onProfile} /> : null)}
    </Loaded>
  )
}

function Explained({ data, onProfile }: { data: Curriculum; onProfile?: boolean }) {
  const follow = useAction((rule: string) =>
    load(db().rpc('follow_transition', { p_transition: rule })),
  )
  const { version, later } = data
  const joined = data.lateral_entry
    ? `You joined in ${data.admission_year}, directly in the second year. You therefore study with the batch that started in ${data.batch_year}`
    : `You were admitted in ${data.admission_year}`
  if (!version)
    return (
      <Section title="Your syllabus">
        <Notice>
          <p>
            <strong>
              ShikkhaSetu has no official syllabus for {data.course} at {data.university.name} for
              students admitted in {data.batch_year} yet.
            </strong>{' '}
            The tutor still answers your questions, from general knowledge of the subject, and says
            so. Compare important details with the syllabus of your university
            {data.university.website && (
              <> on {outside(data.university.website, 'its official website')}</>
            )}
            .
          </p>
        </Notice>
      </Section>
    )
  return (
    <Section title="Your syllabus">
      <Card className="grid gap-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h3 className="text-lg font-bold">{version.label}</h3>
          <StateBadge state={version.verification} />
        </div>
        <p>
          {joined}, and this syllabus is for students admitted {admissionYears(version)}.
          {data.own_college && ` It is the own syllabus of ${data.college}.`}
        </p>
        <p className="text-muted">
          {stateMeaning(version.verification)} Official document:{' '}
          {outside(version.source_url, version.source_name || 'open the source')}
          {version.source_checked_on &&
            `, last checked on ${formatDate(version.source_checked_on)}`}
          . {version.notes}
        </p>
        {later && (
          <p className="text-muted">
            Students admitted from {later.from_year} follow another syllabus, “{later.label}”. It
            does not change yours.
          </p>
        )}
        {data.rules.map((rule) => (
          <div key={rule.id} className="grid justify-items-start gap-2 border-t border-line pt-4">
            <p>
              <strong>{kinds[rule.kind]}.</strong> {rule.rule}{' '}
              {outside(rule.source_url, rule.source_name || 'Official notice')}
              {rule.published_on && ` of ${formatDate(rule.published_on)}`}
            </p>
            {rule.applies_now && (
              <ConfirmButton
                label={`Change to “${rule.to_label}”`}
                title="Change your syllabus?"
                confirm="Change it"
                variant="primary"
                busy={follow.isPending}
                onConfirm={() => follow.mutate(rule.id)}
              >
                Your subjects with the same code stay. Choose the others in your profile afterwards.
                Do this only if the rule describes your batch.
              </ConfirmButton>
            )}
          </div>
        ))}
        <ActionError error={follow.error} />
        <p className="text-sm text-muted">
          Your examinations are held by {data.exam_authority}.
          {!onProfile && (
            <>
              {' '}
              Is a detail wrong? Correct it in{' '}
              <Link to="/app/profile" className="text-link">
                your profile
              </Link>
              .
            </>
          )}
        </p>
      </Card>
    </Section>
  )
}
