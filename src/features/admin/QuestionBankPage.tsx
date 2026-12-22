import { useState } from 'react'
import { QuestionGenerator } from '@/components/QuestionGenerator'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { Card, Page } from '@/components/ui/Page'
import { type Subject, useSubjects, useUnits } from '@/features/student/academics'
import { QuestionEditor } from '@/features/teacher/QuestionEditor'
import { QuestionShelf } from '@/features/teacher/QuestionShelf'
import type { Shelf } from '@/features/teacher/questions'
import { csvColumns, readQuestionFile } from '@/lib/csv'
import { load, useAction } from '@/lib/data'
import { saveFile } from '@/lib/files'
import { plural } from '@/lib/format'
import { db } from '@/lib/supabase'

export function QuestionBankPage() {
  const subjects = useSubjects()
  return (
    <Page
      title="Question bank"
      intro="Students practise with bank questions, so check the question and its answer before you add one."
    >
      <Loaded query={subjects}>
        {(list) => (list.length ? <Bank subjects={list} /> : <Notice>Add a subject first.</Notice>)}
      </Loaded>
    </Page>
  )
}

function Bank({ subjects }: { subjects: Subject[] }) {
  const [subject, setSubject] = useState(subjects[0]!.id)
  const [shelf, setShelf] = useState<Shelf>('drafts')
  const [panel, setPanel] = useState<'write' | 'ai' | 'import' | null>(null)
  const toggle = (name: typeof panel) => setPanel(panel === name ? null : name)
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => toggle('write')}>Write one</Button>
        <Button variant="secondary" onClick={() => toggle('ai')}>
          Draft with AI
        </Button>
        <Button variant="secondary" onClick={() => toggle('import')}>
          Import a dataset
        </Button>
      </div>
      {panel && (
        <Card>
          {panel === 'write' && (
            <QuestionEditor
              key={subject}
              subject={subject}
              question={null}
              canApprove
              onClose={() => setPanel(null)}
            />
          )}
          {panel === 'ai' && (
            <QuestionGenerator
              subjects={subjects}
              subject={subject}
              makeQuiz={false}
              onDone={() => {
                setPanel(null)
                setShelf('mine')
              }}
            />
          )}
          {panel === 'import' && <Import subject={subject} onDone={() => setShelf('drafts')} />}
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          options={subjects.map((s) => [s.id, s.name])}
        />
        <Select
          label="Show"
          value={shelf}
          onChange={(event) => setShelf(event.target.value as Shelf)}
          options={[
            ['drafts', 'Shared drafts to check'],
            ['mine', 'Your drafts'],
            ['bank', 'In the question bank'],
          ]}
        />
      </div>
      <QuestionShelf key={`${shelf}${subject}`} shelf={shelf} subject={subject} canApprove />
    </>
  )
}

function Import({ subject, onDone }: { subject: string; onDone: () => void }) {
  const units = useUnits(subject)
  const [problems, setProblems] = useState<string[]>([])
  const run = useAction(async (form: FormData) => {
    const { questions, problems: found } = readQuestionFile(
      await (form.get('file') as File).text(),
      (units.data ?? []).flatMap((u) => u.topics),
    )
    setProblems(found)
    if (!questions.length) return 0
    return load<number>(
      db().rpc('import_questions', {
        p_subject: subject,
        p_source: `${form.get('source')}. Licence: ${form.get('licence')}`,
        p_questions: questions,
      }),
    )
  }, onDone)
  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        run.mutate(new FormData(event.currentTarget))
      }}
    >
      <p className="text-slate">
        Import up to 500 questions from a CSV file. They arrive as drafts, and repeated questions
        are skipped.{' '}
        <button
          type="button"
          className="cursor-pointer font-semibold text-teal-deep underline underline-offset-4"
          onClick={() => saveFile('question-template.csv', `${csvColumns}\n`, 'text/csv')}
        >
          Download the template
        </button>
      </p>
      <TextField
        label="CSV file"
        name="file"
        type="file"
        accept=".csv,text/csv"
        required
        className="[&_input]:py-2.5"
      />
      <TextField
        label="Source"
        name="source"
        required
        minLength={5}
        maxLength={250}
        hint="The dataset’s name and link."
      />
      <TextField
        label="Licence"
        name="licence"
        required
        minLength={2}
        maxLength={200}
        hint="Read the licence first. It must allow this use."
      />
      <ActionError error={run.error} />
      {run.isSuccess && <Notice tone="success">{plural(run.data, 'new draft')} added.</Notice>}
      {problems.length > 0 && (
        <Notice tone="warning">
          <p>{plural(problems.length, 'line')} skipped:</p>
          <ul className="max-h-48 list-disc overflow-y-auto pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Notice>
      )}
      <Button
        type="submit"
        busy={run.isPending}
        disabled={!units.data}
        className="justify-self-start"
      >
        Import
      </Button>
    </form>
  )
}
