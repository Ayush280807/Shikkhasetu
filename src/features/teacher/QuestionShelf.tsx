import { type ReactNode, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded } from '@/components/ui/feedback'
import { Card, Pager } from '@/components/ui/Page'
import { RichText } from '@/components/ui/RichText'
import { useMe } from '@/features/auth/auth'
import { load, useAction } from '@/lib/data'
import { difficulties, plural, questionKinds } from '@/lib/format'
import { db } from '@/lib/supabase'
import { QuestionEditor } from './QuestionEditor'
import { type BankQuestion, PAGE_SIZE, type Shelf, useQuestions } from './questions'

const origins = { ai: 'AI-generated', author: 'Written by a teacher', dataset: 'Imported' }

export function QuestionView({ question }: { question: BankQuestion }) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-slate">
        {questionKinds[question.kind]}, {difficulties[question.difficulty].toLowerCase()},{' '}
        {plural(question.points, 'point')}
        <Badge tone={question.origin === 'ai' ? 'sun' : 'outline'}>
          {origins[question.origin]}
        </Badge>
      </div>
      <RichText>{question.prompt}</RichText>
      {question.kind === 'mcq' && (
        <ol className="mt-2 grid list-[upper-alpha] gap-1 pl-6">
          {question.options.map((option, i) => (
            <li
              key={i}
              className={question.correct_option === i ? 'font-semibold text-teal-deep' : ''}
            >
              <RichText>{option}</RichText>
              {question.correct_option === i && <span className="text-sm">Correct answer</span>}
            </li>
          ))}
        </ol>
      )}
      {(question.model_answer || question.explanation) && (
        <details className="mt-2">
          <summary className="w-fit cursor-pointer py-1.5 font-semibold text-teal-deep">
            Answer and explanation
          </summary>
          <div className="grid gap-3">
            {question.model_answer && <RichText>{question.model_answer}</RichText>}
            {question.explanation && <RichText>{question.explanation}</RichText>}
          </div>
        </details>
      )}
      {question.source && <p className="mt-2 text-sm text-slate">Source: {question.source}</p>}
    </div>
  )
}

/** A page of questions with edit and delete. `extra` adds a control, such as a checkbox. */
export function QuestionShelf({
  shelf,
  subject,
  canApprove = false,
  readOnly = false,
  extra,
}: {
  shelf: Shelf
  subject: string
  canApprove?: boolean
  readOnly?: boolean
  extra?: (question: BankQuestion) => ReactNode
}) {
  const me = useMe()
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const questions = useQuestions(shelf, me.id, subject, page)
  const remove = useAction((id: string) => load(db().from('questions').delete().eq('id', id)))
  return (
    <Loaded query={questions}>
      {({ rows, total }) =>
        rows.length ? (
          <div>
            <ActionError error={remove.error} />
            <ul className="grid gap-4">
              {rows.map((question) => (
                <li key={question.id}>
                  <Card>
                    {editing === question.id ? (
                      <QuestionEditor
                        subject={subject}
                        question={question}
                        canApprove={canApprove}
                        onClose={() => setEditing(null)}
                      />
                    ) : (
                      <>
                        <QuestionView question={question} />
                        {(!readOnly || extra) && (
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            {extra?.(question)}
                            {!readOnly && (
                              <>
                                <Button
                                  variant="secondary"
                                  size="small"
                                  onClick={() => setEditing(question.id)}
                                >
                                  {canApprove && !question.in_bank ? 'Review and edit' : 'Edit'}
                                </Button>
                                <ConfirmButton
                                  label="Delete"
                                  title="Delete this question?"
                                  confirm="Delete question"
                                  busy={remove.isPending && remove.variables === question.id}
                                  onConfirm={() => remove.mutate(question.id)}
                                >
                                  It will be removed for good. A question that is used in a quiz
                                  cannot be deleted.
                                </ConfirmButton>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
            <Pager page={page} size={PAGE_SIZE} total={total} onChange={setPage} />
          </div>
        ) : (
          <Empty title="No questions here yet" />
        )
      }
    </Loaded>
  )
}
