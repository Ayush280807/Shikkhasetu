import { useState } from 'react'
import { QuestionGenerator } from '@/components/QuestionGenerator'
import { Button } from '@/components/ui/Button'
import { Loaded, Notice } from '@/components/ui/feedback'
import { Select } from '@/components/ui/fields'
import { Card, Page, Section } from '@/components/ui/Page'
import { useSubjects } from '@/features/student/academics'
import { plural } from '@/lib/format'
import { QuestionEditor } from './QuestionEditor'
import { QuestionShelf } from './QuestionShelf'

export function QuestionsPage() {
  const subjects = useSubjects()
  const [chosen, setSubject] = useState('')
  const [panel, setPanel] = useState<'ai' | 'write' | null>(null)
  const [made, setMade] = useState(0)
  return (
    <Page
      title="Questions"
      intro="Write questions or let the AI draft them. Check every draft before you put it in a quiz."
      actions={
        <>
          <Button onClick={() => setPanel(panel === 'ai' ? null : 'ai')}>Draft with AI</Button>
          <Button variant="secondary" onClick={() => setPanel(panel === 'write' ? null : 'write')}>
            Write one
          </Button>
        </>
      }
    >
      <Loaded query={subjects}>
        {(list) => {
          const subject = chosen || (list[0]?.id ?? '')
          return (
            <>
              {panel === 'ai' && (
                <Card>
                  <QuestionGenerator
                    subjects={list}
                    subject={subject}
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
                    key={subject}
                    subject={subject}
                    question={null}
                    onClose={() => setPanel(null)}
                  />
                </Card>
              )}
              {made > 0 && (
                <Notice tone="success">
                  {plural(made, 'draft')} added below. AI can make mistakes, so check each question
                  and its answer.
                </Notice>
              )}
              <Section title="Your questions">
                <Select
                  label="Subject"
                  className="mb-4 max-w-md"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  options={list.map((s) => [s.id, s.name])}
                />
                <QuestionShelf key={subject} shelf="mine" subject={subject} />
              </Section>
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}
