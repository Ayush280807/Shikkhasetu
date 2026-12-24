import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { TextField } from '@/components/ui/fields'
import { Card, Disclosure, List, Page, RowLink, Section } from '@/components/ui/Page'
import { paperPath } from '@/features/exam/exam'
import { load, useAction } from '@/lib/data'
import { db } from '@/lib/supabase'
import { MyCurriculum } from './MyCurriculum'
import { OfficialPattern } from './OfficialPattern'
import {
  type ExamPattern,
  isChecked,
  usePaperNote,
  practiceLink,
  type Subject,
  type SyllabusVersion,
  useEnrolment,
  useMySubjects,
  useStreams,
  useUnits,
} from './academics'

function SyllabusStatus({ version }: { version: SyllabusVersion }) {
  const verified = isChecked(version)
  return (
    <Notice tone={verified ? 'info' : 'warning'}>
      <p>
        <strong>{version.label}.</strong>{' '}
        {verified
          ? 'This syllabus was compared with the official source.'
          : 'This syllabus was copied from the university’s website but has not been checked by an administrator yet. Compare it with the official document before relying on it.'}{' '}
        <a
          href={version.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-link"
        >
          Official source
        </a>
      </p>
      {version.notes && <p className="mt-1">{version.notes}</p>}
    </Notice>
  )
}

/** For subjects that are not in the list, or whose course has no syllabus here yet. */
function AddSubject() {
  const add = useAction((form: FormData) =>
    load(db().rpc('add_own_subject', { p_name: form.get('name'), p_code: form.get('code') })),
  )
  return (
    <form
      className="grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        add.mutate(new FormData(form), { onSuccess: () => form.reset() })
      }}
    >
      <TextField label="Name of the subject" name="name" required minLength={2} maxLength={200} />
      <TextField label="Code (optional)" name="code" maxLength={40} />
      <Button type="submit" busy={add.isPending}>
        Add
      </Button>
      <div className="empty:hidden sm:col-span-3">
        <ActionError error={add.error} />
      </div>
    </form>
  )
}

export function SubjectsPage() {
  const subjects = useMySubjects()
  const enrolment = useEnrolment()
  const paperNote = usePaperNote()
  const hasSyllabus = Boolean(enrolment.data?.version)
  return (
    <Page
      title="Subjects"
      actions={
        <ButtonLink to="/app/profile" variant="secondary">
          Change subjects
        </ButtonLink>
      }
    >
      <Loaded query={subjects}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((subject) => (
                <li key={subject.id}>
                  <RowLink to={`/app/subjects/${subject.id}`}>
                    <span className="block font-display text-lg font-bold text-heading">
                      {subject.name}
                    </span>
                    <span className="text-muted">
                      {paperNote(subject)}
                      {!subject.syllabus_version_id && ', added by you'}
                    </span>
                  </RowLink>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No subjects yet">
              {hasSyllabus
                ? 'Choose the papers of your syllabus in your profile.'
                : 'Add the subjects of this semester below. The tutor, practice and progress then work for each of them.'}
            </Empty>
          )
        }
      </Loaded>
      {enrolment.data && (
        <Section title="Add a subject">
          <Card>
            <p className="mb-4 text-muted">
              {hasSyllabus
                ? 'For a paper that is not in the list of your syllabus, such as an open elective. Only you see it.'
                : 'Write it as it stands in your timetable. Only you see it.'}
            </p>
            <AddSubject />
          </Card>
        </Section>
      )}
      <MyCurriculum />
    </Page>
  )
}

/** Takes a subject that the student added off the list. */
function RemoveSubject({ id }: { id: string }) {
  const navigate = useNavigate()
  const remove = useAction(
    () => load(db().rpc('remove_own_subject', { p_subject: id })),
    () => void navigate('/app/subjects', { replace: true }),
  )
  return (
    <>
      <ConfirmButton
        label="Remove subject"
        title="Remove this subject?"
        confirm="Remove"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        It disappears from your list. Conversations and results stay in your history.
      </ConfirmButton>
      <ActionError error={remove.error} />
    </>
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
      load<SyllabusVersion & { exam_pattern: ExamPattern | null }>(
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
  const paperNote = usePaperNote()
  return (
    <Loaded query={subject}>
      {(data) => (
        <Page
          title={data.name}
          back={{ to: '/app/subjects', label: 'Subjects' }}
          intro={paperNote(data)}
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
              {!versionId && <RemoveSubject id={data.id} />}
            </>
          }
        >
          {!versionId && (
            <Notice>
              You added this subject yourself, because its syllabus is not in ShikkhaSetu. The tutor
              teaches it from general knowledge and says so.
            </Notice>
          )}
          {version.data && <SyllabusStatus version={version.data} />}
          <Section title="Syllabus">
            <Loaded query={units}>
              {(list) =>
                list.length ? (
                  <List>
                    {list.map((unit) => (
                      <li key={unit.id}>
                        <Disclosure
                          title={`Unit ${unit.number}: ${unit.title}`}
                          aside={unit.hours !== null && `${unit.hours} hours`}
                        >
                          <p className="text-muted">{unit.content}</p>
                          <p className="mt-4 font-semibold text-heading">Ask the tutor about</p>
                          <ul className="mt-2 flex flex-wrap gap-2">
                            {unit.topics.map((topic) => (
                              <li key={topic.id}>
                                <Link
                                  to={`/app/tutor?${new URLSearchParams({ subject: data.id, ask: `Explain ${topic.name}.` })}`}
                                  className="inline-flex min-h-11 items-center rounded-lg border border-edge/70 bg-well px-3.5 text-heading lift"
                                >
                                  {topic.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </Disclosure>
                      </li>
                    ))}
                  </List>
                ) : (
                  <Empty title="The units of this paper have not been added">
                    {versionId
                      ? 'Read them in the official source above. '
                      : 'Read them in the syllabus of your university. '}
                    The tutor and the practice questions work without them.
                  </Empty>
                )
              }
            </Loaded>
            {data.notes && <p className="mt-3 text-sm text-muted">{data.notes}</p>}
          </Section>
          {version.data?.exam_pattern && (
            <Section title="The written examination">
              <OfficialPattern
                pattern={version.data.exam_pattern}
                checked={isChecked(version.data)}
              />
            </Section>
          )}
          <Section title="Documents the tutor can cite">
            <Loaded query={documents}>
              {(list) =>
                list.length ? (
                  <List>
                    {list.map((item) => (
                      <li key={item.id} className="px-5 py-4">
                        <p className="font-semibold text-heading">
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
                        <p className="text-sm text-muted">
                          {item.source_name}. {item.licence}{' '}
                          {item.source_url && (
                            <a
                              href={item.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-link"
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
