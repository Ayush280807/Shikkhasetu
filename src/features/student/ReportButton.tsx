import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ActionError } from '@/components/ui/feedback'
import { TextArea } from '@/components/ui/fields'
import { load, useAction } from '@/lib/data'
import { db } from '@/lib/supabase'

/**
 * Lets anyone report a wrong or harmful answer or question to the administrators. In a class it
 * reports a person: the teacher, or the student whose id is given.
 */
export function ReportButton({
  messageId,
  questionId,
  examQuestionId,
  person,
  label = 'Report a problem',
  className = '-ml-3.5',
}: {
  messageId?: number
  questionId?: string
  examQuestionId?: string
  person?: { classId: string; studentId?: string }
  label?: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const report = useAction(
    (reason: string) =>
      load(
        person
          ? db().rpc('report_person', {
              p_class: person.classId,
              p_reason: reason,
              p_student: person.studentId ?? null,
            })
          : db().rpc('report_content', {
              p_reason: reason,
              p_message: messageId ?? null,
              p_question: questionId ?? null,
              p_exam_question: examQuestionId ?? null,
            }),
      ),
    () => setOpen(false),
  )
  if (report.isSuccess) {
    return (
      <p role="status" className="mt-1 flex min-h-11 items-center text-sm text-muted sm:min-h-10">
        Reported. Thank you.
      </p>
    )
  }
  if (!open) {
    return (
      <Button
        variant="quiet"
        size="small"
        className={`mt-1 text-sm ${className}`}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
    )
  }
  return (
    <form
      className="mt-3 grid w-full animate-settle gap-3 rounded-xl border border-line bg-surface p-4 sm:p-5"
      onSubmit={(event) => {
        event.preventDefault()
        report.mutate(new FormData(event.currentTarget).get('reason') as string)
      }}
    >
      <TextArea
        label={person ? 'What happened?' : 'What is wrong?'}
        name="reason"
        rows={2}
        required
        minLength={3}
        maxLength={1000}
        hint={
          person
            ? 'Only administrators see your report. The person is not told who wrote it.'
            : messageId
              ? 'An administrator will see this text and your report, but not the rest of your conversation.'
              : 'An administrator will see the question and your report.'
        }
      />
      <ActionError error={report.error} />
      <div className="flex gap-3">
        <Button type="submit" size="small" busy={report.isPending}>
          Send report
        </Button>
        <Button variant="secondary" size="small" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
