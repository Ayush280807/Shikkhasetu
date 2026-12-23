import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Empty, Loaded, Notice } from '@/components/ui/feedback'
import { List, Page, Section } from '@/components/ui/Page'
import { paperPath } from '@/features/exam/exam'
import { load } from '@/lib/data'
import { db } from '@/lib/supabase'
import {
  practiceLink,
  type Subject,
  type SyllabusVersion,
  useEnrolment,
  useMySubjects,
  useStreams,
  useUnits,
} from './academics'

function SyllabusStatus({ version }: { version: SyllabusVersion }) {
  const verified = version.verification === 'verified'
  return (
    <Notice tone={verified ? 'info' : 'warning'}>
      <p>
        <strong>{version.label}.</strong>{' '}
        {verified
          ? 'An administrator compared this syllabus with the official source.'
          : 'This syllabus was copied from the university’s website but has not been checked by an administrator yet. Compare it with the official document before relying on it.'}{' '}
        <a
          href={version.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          Official source
        </a>
      </p>
      {version.notes && <p className="mt-1">{version.notes}</p>}
    </Notice>
  )
}

export function SubjectsPage() {
  const subjects = useMySubjects()
  const enrolment = useEnrolment()
  return (
    <Page
      title="Subjects"
      actions={
        <ButtonLink to="/app/profile" variant="secondary">
          Change subjects
        </ButtonLink>
      }
    >
      {enrolment.data && <SyllabusStatus version={enrolment.data.version} />}
      <Loaded query={subjects}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((subject) => (
                <li key={subject.id}>
                  <Link
                    to={`/app/subjects/${subject.id}`}
                    className="block px-5 py-4 hover:bg-mist"
                  >
                    <span className="block font-display text-lg font-bold text-navy">
                      {subject.name}
                    </span>
                    <span className="text-slate">
                      {subject.code}, semester {subject.semester}
                    </span>
                  </Link>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No subjects chosen">Choose them in your profile.</Empty>
          )
        }
      </Loaded>
    </Page>
  )
}

export function SubjectPage() {
  const { id } = useParams()
  const subject = useQuery({
    queryKey: ['subject', id],
    queryFn: () =>
      load<Subject & { notes: string }>(db().from('subjects').select('*').eq('id', id!).single()),
  })
  const streams = useStreams()
  const questions = subject.data && paperPath(streams.data ?? [], subject.data)
  const versionId = subject.data?.syllabus_version_id
  const version = useQuery({
    queryKey: ['version', versionId],
    enabled: Boolean(versionId),
    queryFn: () =>
      load<SyllabusVersion>(
        db().from('syllabus_versions').select('*').eq('id', versionId!).single(),
      ),
  })
  const units = useUnits(id)
  const documents = useQuery({
    queryKey: ['subject-documents', id],
    queryFn: () =>
      load<
        {
          id: string
          title: string
          source_name: string
          source_url: string | null
          trust: string
          licence: string
        }[]
      >(
        db()
          .from('academic_resources')
          .select('id, title, source_name, source_url, trust, licence')
          .eq('subject_id', id!)
          .eq('status', 'approved')
          .order('title'),
      ),
  })
  return (
    <Loaded query={subject}>
      {(data) => (
        <Page
          title={data.name}
          intro={`${data.code}, semester ${data.semester}`}
          actions={
            <>
              <ButtonLink to={`/app/tutor?subject=${data.id}`}>Ask the tutor</ButtonLink>
              <ButtonLink to={practiceLink(data.id)} variant="secondary">
                Practise
              </ButtonLink>
              {questions && (
                <ButtonLink to={`/app/important-questions/${questions}`} variant="secondary">
                  Important questions
                </ButtonLink>
              )}
            </>
          }
        >
          {version.data && <SyllabusStatus version={version.data} />}
          <Section title="Syllabus">
            <Loaded query={units}>
              {(list) =>
                list.length ? (
                  <List>
                    {list.map((unit) => (
                      <li key={unit.id}>
                        <details className="group">
                          <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-3 font-semibold text-navy">
                            <span>
                              Unit {unit.number}: {unit.title}
                            </span>
                            {unit.hours !== null && (
                              <span className="shrink-0 font-normal text-slate">
                                {unit.hours} hours
                              </span>
                            )}
                          </summary>
                          <div className="px-5 pb-5">
                            <p className="text-slate">{unit.content}</p>
                            <ul className="mt-4 flex flex-wrap gap-2">
                              {unit.topics.map((topic) => (
                                <li key={topic.id}>
                                  <Link
                                    to={`/app/tutor?${new URLSearchParams({ subject: data.id, ask: `Explain ${topic.name}.` })}`}
                                    className="inline-flex min-h-11 items-center rounded-lg border border-line px-3.5 text-teal-deep hover:border-teal"
                                  >
                                    {topic.name}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </details>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="The units of this paper have not been added">
                    Read them in the official source above. The tutor and the practice questions
                    work without them.
                  </Empty>
                )
              }
            </Loaded>
            {data.notes && <p className="mt-3 text-sm text-slate">{data.notes}</p>}
          </Section>
          <Section title="Documents the tutor can cite">
            <Loaded query={documents}>
              {(list) =>
                list.length ? (
                  <List>
                    {list.map((item) => (
                      <li key={item.id} className="px-5 py-4">
                        <p className="font-semibold text-navy">
                          {item.title}{' '}
                          <Badge
                            tone={
                              item.trust === 'official'
                                ? 'navy'
                                : item.trust === 'teacher'
                                  ? 'teal'
                                  : 'outline'
                            }
                          >
                            {item.trust === 'official'
                              ? 'Verified'
                              : item.trust === 'teacher'
                                ? 'Teacher-approved'
                                : 'Open resource'}
                          </Badge>
                        </p>
                        <p className="text-sm text-slate">
                          {item.source_name}. {item.licence}{' '}
                          {item.source_url && (
                            <a
                              href={item.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-teal-deep underline"
                            >
                              Open the original
                            </a>
                          )}
                        </p>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="No approved documents yet">
                    The tutor answers from general knowledge for this subject, and says so instead
                    of citing a source.
                  </Empty>
                )
              }
            </Loaded>
          </Section>
        </Page>
      )}
    </Loaded>
  )
}
