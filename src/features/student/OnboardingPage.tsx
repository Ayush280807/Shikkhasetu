import { useState } from 'react'
import { Logo } from '@/components/layout/Logo'
import { Choice, ChoiceGroup } from '@/components/ui/fields'
import { Card, Page } from '@/components/ui/Page'
import { AcademicForm } from './AcademicForm'
import { TeacherForm } from './ProfilePage'

/** Once the profile is saved, RequireUser moves the person on to the dashboard. */
export function OnboardingPage() {
  const [teaches, setTeaches] = useState(false)
  return (
    <main id="main">
      <div className="border-b border-line bg-surface px-4 py-5 sm:px-8">
        <Logo />
      </div>
      <Page
        title="Set up your profile"
        intro="This takes about a minute. Students get the right syllabus, and teachers can apply for teacher tools."
      >
        <ChoiceGroup legend="I am here to">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <Choice
              type="radio"
              name="purpose"
              checked={!teaches}
              onChange={() => setTeaches(false)}
            >
              Learn
            </Choice>
            <Choice type="radio" name="purpose" checked={teaches} onChange={() => setTeaches(true)}>
              Teach
            </Choice>
          </div>
        </ChoiceGroup>
        <Card className="sm:p-7">{teaches ? <TeacherForm /> : <AcademicForm />}</Card>
      </Page>
    </main>
  )
}
