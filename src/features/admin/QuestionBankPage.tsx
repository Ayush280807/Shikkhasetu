import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { QuestionGenerator } from '@/components/QuestionGenerator'
import { SubjectPicker, useLastSubject } from '@/components/SubjectPicker'
import { Button } from '@/components/ui/Button'
import { ActionError, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { Select, TextField } from '@/components/ui/fields'
import { Card, List, Page, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { type Subject, useSubject, useUnits } from '@/features/student/academics'
import { QuestionEditor } from '@/features/teacher/QuestionEditor'
import { QuestionShelf } from '@/features/teacher/QuestionShelf'
import { type BankQuestion, findQuestions, type Shelf } from '@/features/teacher/questions'
import { csvColumns, readQuestionFile, writeQuestionFile } from '@/lib/csv'
import { load, useAction } from '@/lib/data'
import { saveFile } from '@/lib/files'
import { plural } from '@/lib/format'
import { db } from '@/lib/supabase'

export function QuestionBankPage() {
  const [chosen, setChosen] = useLastSubject()
  const subject = useSubject(chosen)
  return (
    <Page
      title="Question bank"
      intro="Students practise with bank questions, so check the question and its answer before you add one."
    >
      <SubjectPicker value={chosen} onChange={setChosen} />
      {subject.data ? (
        <Bank key={chosen} chosen={subject.data} />
      ) : (
        <DraftList onChoose={setChosen} />
      )}
    </Page>
  )
}

/** Subjects that have shared drafts, so nobody has to look through every paper. */
function DraftList({ onChoose }: { onChoose: (subject: string) => void }) {
  const drafts = useQuery({
    queryKey: ['questions', 'subjects-with-drafts'],
    queryFn: async () => {
      const rows = await load<{ subject_id: string }[]>(
        db()
          .from('questions')
          .select('subject_id')
          .eq('in_bank', false)
          .is('owner_id', null)
          .limit(1000),
      )
      const ids = [...new Set(rows.map((row) => row.subject_id))]
      if (!ids.length) return []
      const subjects = await load<Pick<Subject, 'id' | 'name' | 'code'>[]>(
        db().from('subjects').select('id, name, code').in('id', ids).order('name'),
      )
      return subjects.map((subject) => ({
        ...subject,
        count: rows.filter((row) => row.subject_id === subject.id).length,
      }))
    },
  })
  return (
    <Section title="Drafts to check">
      <Loaded query={drafts}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((subject) => (
                <li key={subject.id}>
                  <button
                    type="button"
                    onClick={() => onChoose(subject.id)}
                    className="flex w-full cursor-pointer justify-between gap-3 px-5 py-4 text-left hover:bg-raised"
                  >
                    <span>
                      <span className="block font-semibold text-heading">{subject.name}</span>
                      <span className="text-sm text-muted">{subject.code}</span>
                    </span>
                    {plural(subject.count, 'draft')}
                  </button>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No shared drafts">Choose a stream and a subject to add questions.</Empty>
          )
        }
      </Loaded>
    </Section>
  )
}

function Bank({ chosen }: { chosen: Subject }) {
  const subject = chosen.id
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
              subject={subject}
              question={null}
              canApprove
              onClose={() => setPanel(null)}
            />
          )}
          {panel === 'ai' && (
            <QuestionGenerator
              subjects={[chosen]}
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
      <div className="flex flex-wrap items-end gap-4">
        <Select
          label="Show"
          className="min-w-56 flex-1 sm:max-w-md"
          value={shelf}
          onChange={(event) => setShelf(event.target.value as Shelf)}
          options={[
            ['drafts', 'Shared drafts to check'],
            ['mine', 'Your drafts'],
            ['bank', 'In the question bank'],
          ]}
        />
        <Export key={shelf} shelf={shelf} subject={chosen} />
      </div>
      <QuestionShelf key={shelf} shelf={shelf} subject={subject} canApprove />
    </>
  )
}

/** The questions that are shown, as a file that the import reads. */
function Export({ shelf, subject }: { shelf: Shelf; subject: Subject }) {
  const me = useMe()
  const units = useUnits(subject.id)
  const save = useAction(async () => {
    const rows: BankQuestion[] = []
    for (;;) {
      const found = await findQuestions(shelf, me.id, subject.id, rows.length, 100)
      rows.push(...found.rows)
      if (rows.length >= found.total || !found.rows.length) break
    }
    const topics = (units.data ?? []).flatMap((unit) => unit.topics)
    if (rows.length)
      saveFile(
        `questions-${subject.code || 'subject'}.csv`,
        writeQuestionFile(rows, topics),
        'text/csv',
      )
    return rows.length
  })
  return (
    <>
      <Button
        variant="secondary"
        busy={save.isPending}
        disabled={!units.data}
        onClick={() => save.mutate()}
      >
        Download as CSV
      </Button>
      <div className="basis-full empty:hidden">
        <ActionError error={save.error} />
        {save.isSuccess && (
          <Notice tone={save.data ? 'success' : 'info'}>
            {save.data
              ? `The file has ${plural(save.data, 'question')} with ${save.data === 1 ? 'its answer' : 'their answers'}. Do not pass it on to students.`
              : 'There are no questions to download.'}
          </Notice>
        )}
      </div>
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
      <p className="text-muted">
        Import up to 500 questions from a CSV file. They arrive as drafts, and repeated questions
        are skipped.{' '}
        <button
          type="button"
          className="cursor-pointer text-link"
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
