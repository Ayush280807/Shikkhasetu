import { useState } from 'react'
import { QuestionGenerator } from '@/components/QuestionGenerator'
import { SubjectPicker, useLastSubject } from '@/components/SubjectPicker'
import { Button } from '@/components/ui/Button'
import { Empty, Notice } from '@/components/ui/feedback'
import { Card, Page, Section } from '@/components/ui/Page'
import { useSubject } from '@/features/student/academics'
import { plural } from '@/lib/format'
import { QuestionEditor } from './QuestionEditor'
import { QuestionShelf } from './QuestionShelf'

export function QuestionsPage() {
  const [chosen, setChosen] = useLastSubject()
  const subject = useSubject(chosen)
  const [panel, setPanel] = useState<'ai' | 'write' | null>(null)
  const [made, setMade] = useState(0)
  return (
    <Page
      title="Questions"
      intro="Write questions or let the AI draft them. Check every draft before you put it in a quiz."
      actions={
        subject.data && (
          <>
            <Button onClick={() => setPanel(panel === 'ai' ? null : 'ai')}>Draft with AI</Button>
            <Button
              variant="secondary"
              onClick={() => setPanel(panel === 'write' ? null : 'write')}
            >
              Write one
            </Button>
          </>
        )
      }
    >
      <SubjectPicker
        value={chosen}
        onChange={(id) => {
          setChosen(id)
          setMade(0)
        }}
      />
      {subject.data ? (
        <>
          {panel === 'ai' && (
            <Card>
              <QuestionGenerator
                key={chosen}
                subjects={[subject.data]}
                makeQuiz={false}
                onDone={(result) => {
                  setMade(result.question_ids.length)
                  setPanel(null)
                }}
              />
            </Card>
          )}
          {panel === 'write' && (
            <Card>
              <QuestionEditor
                key={chosen}
                subject={chosen}
                question={null}
                onClose={() => setPanel(null)}
              />
            </Card>
          )}
          {made > 0 && (
            <Notice tone="success">
              {plural(made, 'draft')} added below. AI can make mistakes, so check each question and
              its answer.
            </Notice>
          )}
          <Section title="Your questions">
            <QuestionShelf key={chosen} shelf="mine" subject={chosen} />
          </Section>
        </>
      ) : (
        <Empty title="Choose a subject">
          Then you can write questions for it and see the ones you have.
        </Empty>
      )}
    </Page>
  )
}
