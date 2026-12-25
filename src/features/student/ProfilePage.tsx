import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { TextArea, TextField } from '@/components/ui/fields'
import { Card, Disclosure, Page, Section } from '@/components/ui/Page'
import { isStaff, useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { usePlatform } from '@/lib/platform'
import { db } from '@/lib/supabase'
import { AcademicForm, Consent } from './AcademicForm'
import { useEnrolment } from './academics'
import { MyCurriculum } from './MyCurriculum'

export function ProfilePage() {
  const me = useMe()
  const enrolment = useEnrolment()
  const application = useApplication()
  // Most people here are students, so an application that nobody has begun stays folded.
  const isFolded = Boolean(enrolment.data) && !application.data
  const teaching = (
    <Section title="Teaching">
      {isFolded ? (
        <div className="overflow-hidden panel">
          <Disclosure title="I teach at a college or university">
            <TeacherForm />
          </Disclosure>
        </div>
      ) : (
        <Card className="sm:p-7">
          <TeacherForm />
        </Card>
      )}
    </Section>
  )
  return (
    <Page title="Profile" intro={me.email}>
      {!me.roles.includes('teacher') && enrolment.isSuccess && !enrolment.data && teaching}
      <Section title="Your studies">
        <Card className="sm:p-7">
          <AcademicForm />
        </Card>
      </Section>
      {enrolment.data && <MyCurriculum onProfile />}
      {!me.roles.includes('teacher') && enrolment.data && teaching}
    </Page>
  )
}

type Application = {
  institution_name: string
  expertise: string
  message: string
  status: 'pending' | 'approved' | 'rejected'
  review_note: string
}

function useApplication() {
  const { id } = useMe()
  return useQuery({
    queryKey: ['teacher-application'],
    queryFn: () =>
      load<Application | null>(
        db()
          .from('teacher_profiles')
          .select('institution_name, expertise, message, status, review_note')
          .eq('user_id', id)
          .maybeSingle(),
      ),
  })
}

/** The application to become a teacher, and later the teacher's own profile. */
export function TeacherForm() {
  const me = useMe()
  const application = useApplication()
  const platform = usePlatform()
  // Someone who only teaches gives their name and consent here instead of a study profile.
  const isSetup = !me.onboarded && !isStaff(me.roles)
  const apply = useAction(async (form: Record<string, string>) => {
    const details = {
      p_institution: form.institution,
      p_expertise: form.expertise,
      p_message: form.message,
    }
    await load(
      isSetup
        ? db().rpc('start_as_teacher', {
            ...details,
            p_full_name: form.name,
            p_confirmed: form.confirmed === 'on',
          })
        : db().rpc('apply_as_teacher', details),
    )
  })
  return (
    <Loaded query={application}>
      {(current) =>
        platform.data?.teacher_applications_open === false && current?.status !== 'approved' ? (
          <Notice tone="warning">
            {current?.status === 'pending'
              ? 'Your application is waiting for an administrator. It cannot be changed right now.'
              : 'Teacher applications are closed right now. Please try again later.'}
          </Notice>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              apply.mutate(
                Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>,
              )
            }}
          >
            {!current && (
              <p className="text-muted">
                Apply for a teacher account. An administrator checks every application before the
                teacher tools open.
              </p>
            )}
            {current?.status === 'pending' && (
              <Notice>
                Your application is waiting for an administrator. You can still edit it.
              </Notice>
            )}
            {current?.status === 'rejected' && (
              <Notice tone="warning">
                Your application was not approved.
                {current.review_note && ` Reason: ${current.review_note}`} You can correct it and
                send it again.
              </Notice>
            )}
            {isSetup && (
              <TextField
                label="Name"
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={80}
                defaultValue={me.name}
              />
            )}
            <TextField
              label="Institution"
              name="institution"
              required
              minLength={2}
              maxLength={160}
              defaultValue={current?.institution_name}
            />
            <TextField
              label="Subjects you teach"
              name="expertise"
              required
              minLength={2}
              maxLength={300}
              defaultValue={current?.expertise}
            />
            <TextArea
              label="How can we confirm that you teach there?"
              name="message"
              rows={3}
              maxLength={1000}
              defaultValue={current?.message}
              hint="For example, a link to your page on the college website. Do not send identity documents."
            />
            {isSetup && <Consent />}
            <ActionError error={apply.error} />
            {apply.isSuccess && <Notice tone="success">Saved.</Notice>}
            <Button type="submit" busy={apply.isPending} className="justify-self-start">
              {current ? 'Save' : 'Apply as a teacher'}
            </Button>
          </form>
        )
      }
    </Loaded>
  )
}
