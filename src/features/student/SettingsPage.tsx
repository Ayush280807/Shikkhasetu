import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useAiUsage } from '@/components/AiNotice'
import { DisplayFields } from '@/components/layout/DisplayFields'
import { Button } from '@/components/ui/Button'
import { ActionError, ConfirmButton, Empty, Loaded, Notice } from '@/components/ui/feedback'
import { TextField } from '@/components/ui/fields'
import { Card, List, Meter, Page, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { NewPasswordField } from '@/features/auth/NewPasswordField'
import { requireGoodPassword } from '@/features/auth/password'
import { Protection } from '@/features/auth/Protection'
import { signOut } from '@/features/auth/session'
import { TwoStepSettings } from '@/features/auth/TwoStep'
import { VoiceSettings } from '@/features/voice/VoiceSettings'
import { backend, load, useAction, UserError } from '@/lib/data'
import { saveFile } from '@/lib/files'
import { formatCount, formatDateTime, plural } from '@/lib/format'
import { db } from '@/lib/supabase'

const parts = [
  { id: 'display', label: 'Display' },
  { id: 'protection', label: 'Protection' },
  { id: 'ai', label: 'AI and memory' },
  { id: 'voice', label: 'Voice' },
  { id: 'data', label: 'Your data' },
]

export function SettingsPage() {
  return (
    <Page title="Settings and privacy">
      <nav aria-label="Parts of this page" className="-mt-3">
        <ul className="flex flex-wrap gap-2">
          {parts.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-11 items-center rounded-lg border-2 border-edge px-4 font-semibold text-heading transition-colors hover:border-heading hover:bg-heading hover:text-canvas"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <Part id="display">
        <Section title="Display">
          <Card className="max-w-xl">
            <DisplayFields />
          </Card>
        </Section>
      </Part>
      <Part id="protection">
        <Section title="Protection of your account">
          <Protection />
        </Section>
        <Security />
      </Part>
      <Part id="ai">
        <Usage />
        <Memory />
      </Part>
      <Part id="voice">
        <VoiceSettings />
      </Part>
      <Part id="data">
        <Uploads />
        <YourData />
        <DeleteAccount />
      </Part>
    </Page>
  )
}

const Part = ({ id, children }: { id: string; children: ReactNode }) => (
  <div id={id} className="grid grid-cols-1 gap-9">
    {children}
  </div>
)

function Usage() {
  const usage = useAiUsage()
  return (
    <Section title="AI requests today">
      <Loaded query={usage}>
        {(data) => (
          <Card>
            <Meter
              label={`${formatCount(data.used_today)} of ${formatCount(data.per_day)} used`}
              value={Math.min(100, Math.round((100 * data.used_today) / data.per_day))}
              note="The count starts again at midnight, Indian time. Greetings and the question bank do not use any."
            />
          </Card>
        )}
      </Loaded>
    </Section>
  )
}

function Security() {
  const password = useAction(async (value: string) => {
    await requireGoodPassword(value)
    const { error } = await db().auth.updateUser({ password: value })
    if (error) {
      throw new UserError(
        error.code === 'same_password'
          ? 'Choose a password that is different from your current one.'
          : 'Your password could not be changed. Log out, log in and try again.',
      )
    }
    // Anyone who was using the old password somewhere else is logged out.
    await signOut('others').catch(() => {
      throw new UserError(
        'Your password was changed, but your other devices are still logged in. Use “Log out on all devices”.',
      )
    })
  })
  const leave = useAction(() => signOut('global'))
  return (
    <>
      <Section title="Password">
        <Card>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              password.mutate(new FormData(form).get('password') as string, {
                onSuccess: () => form.reset(),
              })
            }}
          >
            <NewPasswordField label="New password" name="password" />
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="secondary" busy={password.isPending}>
                Change password
              </Button>
              <ConfirmButton
                label="Log out on all devices"
                title="Log out everywhere?"
                confirm="Log out everywhere"
                size="normal"
                busy={leave.isPending}
                onConfirm={() => leave.mutate()}
              >
                Use this if you lost a phone or used a shared computer. You will need to log in
                again here too.
              </ConfirmButton>
            </div>
          </form>
          <div className="mt-3 empty:hidden">
            <ActionError error={password.error ?? leave.error} />
            {password.isSuccess && (
              <Notice tone="success">
                Your password was changed. Other devices have been logged out.
              </Notice>
            )}
          </div>
        </Card>
      </Section>
      <div id="two-step" className="scroll-mt-20">
        <Section title="Two-step verification">
          <TwoStepSettings />
        </Section>
      </div>
    </>
  )
}

function Memory() {
  const me = useMe()
  const notes = useQuery({
    queryKey: ['memory'],
    queryFn: () =>
      load<{ session_id: string; summary: string; updated_at: string }[]>(
        db()
          .from('learning_summaries')
          .select('session_id, summary, updated_at')
          .eq('user_id', me.id)
          .order('updated_at', { ascending: false })
          .limit(50),
      ),
  })
  const consent = useAction((on: boolean) =>
    load(
      db()
        .from('learning_preferences')
        .update({ memory_consented_at: on ? new Date().toISOString() : null })
        .eq('user_id', me.id),
    ),
  )
  const forget = useAction((id: string) =>
    load(db().from('learning_summaries').delete().eq('session_id', id)),
  )
  const reset = useAction(async () => {
    await load(db().from('learning_summaries').delete().eq('user_id', me.id))
    await load(db().from('topic_progress').delete().eq('user_id', me.id))
  })
  return (
    <Section title="Learning memory">
      <div className="grid gap-4">
        <Card>
          <p>
            {me.memory
              ? 'On. The tutor uses your weak topics and the notes below when it answers.'
              : 'Off. The tutor knows only the conversation you are in.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              size="small"
              busy={consent.isPending}
              onClick={() => consent.mutate(!me.memory)}
            >
              {me.memory ? 'Turn off memory' : 'Turn on memory'}
            </Button>
            <ConfirmButton
              label="Delete notes and topic progress"
              title="Delete your learning memory?"
              confirm="Delete memory"
              busy={reset.isPending}
              onConfirm={() => reset.mutate()}
            >
              All notes and topic scores will be removed for good. Your conversations and quiz
              results stay.
            </ConfirmButton>
          </div>
          <div className="mt-3 empty:hidden">
            <ActionError error={consent.error ?? reset.error ?? forget.error} />
          </div>
        </Card>
        <Loaded query={notes}>
          {(list) =>
            list.length ? (
              <List>
                {list.map((note) => (
                  <li key={note.session_id} className="flex items-start gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="whitespace-pre-wrap">{note.summary}</p>
                      <p className="mt-1 text-sm text-muted">{formatDateTime(note.updated_at)}</p>
                    </div>
                    <Button
                      variant="danger"
                      size="small"
                      onClick={() => forget.mutate(note.session_id)}
                    >
                      Delete
                    </Button>
                  </li>
                ))}
              </List>
            ) : (
              <Empty title="No notes yet">
                Short notes are made when a conversation gets long, so the tutor does not have to
                reread all of it.
              </Empty>
            )
          }
        </Loaded>
      </div>
    </Section>
  )
}

function Uploads() {
  const me = useMe()
  const uploads = useQuery({
    queryKey: ['uploads'],
    queryFn: () =>
      load<
        { id: string; storage_path: string; created_at: string; extracted_text: string | null }[]
      >(
        db()
          .from('uploads')
          .select('id, storage_path, created_at, extracted_text')
          .eq('user_id', me.id)
          .order('created_at', { ascending: false })
          .limit(100),
      ),
  })
  const remove = useAction(async (items: { id: string; storage_path: string }[]) => {
    const { error } = await db()
      .storage.from('uploads')
      .remove(items.map((item) => item.storage_path))
    if (error) throw new UserError('The pictures could not be deleted. Please try again.')
    await load(
      db()
        .from('uploads')
        .delete()
        .in(
          'id',
          items.map((item) => item.id),
        ),
    )
  })
  return (
    <Section
      title="Pictures you sent"
      action={
        Boolean(uploads.data?.length) && (
          <ConfirmButton
            label="Delete all"
            title="Delete all pictures?"
            confirm="Delete pictures"
            busy={remove.isPending}
            onConfirm={() => remove.mutate(uploads.data!)}
          >
            {plural(uploads.data!.length, 'picture')} will be removed for good.
          </ConfirmButton>
        )
      }
    >
      <ActionError error={remove.error} />
      <Loaded query={uploads}>
        {(list) =>
          list.length ? (
            <List>
              {list.map((item) => (
                <li key={item.id} className="flex items-center gap-4 px-5 py-3">
                  <p className="min-w-0 flex-1 truncate">
                    {item.extracted_text || 'No text was read'}
                    <span className="block text-sm text-muted">
                      {formatDateTime(item.created_at)}
                    </span>
                  </p>
                  <Button variant="danger" size="small" onClick={() => remove.mutate([item])}>
                    Delete
                  </Button>
                </li>
              ))}
            </List>
          ) : (
            <Empty title="No pictures stored" />
          )
        }
      </Loaded>
    </Section>
  )
}

/** Table, the column that holds the person's id, a unique column to page through, and what belongs to each row. */
const exported: [table: string, owner: string | null, order: string, parts?: string][] = [
  ['profiles', 'id', 'id'],
  ['student_enrolments', 'user_id', 'user_id'],
  ['student_subjects', 'user_id', 'subject_id'],
  ['subjects', 'owner_id', 'id'],
  ['learning_preferences', 'user_id', 'user_id'],
  ['learning_sessions', 'user_id', 'id'],
  ['messages', 'user_id', 'id'],
  ['learning_summaries', 'user_id', 'session_id'],
  ['topic_progress', 'user_id', 'topic_id'],
  ['uploads', 'user_id', 'id'],
  ['quiz_attempts', 'user_id', 'id'],
  // Row Level Security already limits this one to the person's own answers.
  ['attempt_answers', null, 'attempt_id, question_id'],
  ['assignment_submissions', 'student_id', 'id'],
  ['past_papers', 'user_id', 'id', 'past_paper_pages (*), past_questions (*)'],
  ['question_marks', 'user_id', 'question_id'],
  ['news_marks', 'user_id', 'item_id'],
  ['university_follows', 'user_id', 'university_id'],
  ['notifications', 'user_id', 'id'],
  ['notification_preferences', 'user_id', 'user_id'],
]

function YourData() {
  const me = useMe()
  const download = useAction(async () => {
    const data: Record<string, unknown> = { exported_at: new Date().toISOString(), email: me.email }
    for (const [table, owner, order, parts] of exported) {
      const rows: unknown[] = []
      // The server returns at most 1,000 rows at a time.
      while (true) {
        let query = db()
          .from(table)
          .select(parts ? `*, ${parts}` : '*')
        if (owner) query = query.eq(owner, me.id)
        for (const column of order.split(', ')) query = query.order(column)
        const part = await load<unknown[]>(query.range(rows.length, rows.length + 999))
        rows.push(...part)
        if (part.length < 1000) break
      }
      data[table] = rows
    }
    saveFile('shikkhasetu-my-data.json', JSON.stringify(data, null, 2))
  })
  return (
    <Section title="Your data">
      <Card>
        <p>
          Download your profile, conversations, notes, question papers and results as a JSON file.
        </p>
        <Button
          variant="secondary"
          size="small"
          className="mt-4"
          busy={download.isPending}
          onClick={() => download.mutate()}
        >
          Download my data
        </Button>
        <div className="mt-3 empty:hidden">
          <ActionError error={download.error} />
        </div>
      </Card>
    </Section>
  )
}

function DeleteAccount() {
  const me = useMe()
  const remove = useAction(
    (confirm: string) => backend('account', { confirm }),
    () => void signOut(),
  )
  return (
    <Section title="Delete account">
      <Card>
        <p>
          This removes your account, conversations, pictures and results for good.
          {me.roles.includes('teacher') &&
            ' It also deletes your classes, including the work your students submitted in them.'}
        </p>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            remove.mutate(new FormData(event.currentTarget).get('confirm') as string)
          }}
        >
          <TextField
            label="Type DELETE to confirm"
            name="confirm"
            required
            pattern="DELETE"
            autoComplete="off"
            className="min-w-56 flex-1"
          />
          <Button type="submit" variant="danger" busy={remove.isPending}>
            Delete my account
          </Button>
        </form>
        <div className="mt-3 empty:hidden">
          <ActionError error={remove.error} />
        </div>
      </Card>
    </Section>
  )
}
