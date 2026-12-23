import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded, Notice } from '@/components/ui/feedback'
import { Segmented, TextArea } from '@/components/ui/fields'
import { Card, Page, Section } from '@/components/ui/Page'
import { useAction } from '@/lib/data'
import { type Platform, usePlatform } from '@/lib/platform'
import { AccountSwitches, savePlatform } from './controls'

export function PlatformSettingsPage() {
  const settings = usePlatform()
  return (
    <Page title="Platform settings">
      <Section title="Who can join">
        <Card className="grid gap-4">
          <AccountSwitches />
        </Card>
      </Section>
      <Section title="Notice">
        <Loaded query={settings}>{(data) => <NoticeForm saved={data} />}</Loaded>
      </Section>
    </Page>
  )
}

function NoticeForm({ saved }: { saved: Platform }) {
  const [notice, setNotice] = useState(saved.notice)
  const [tone, setTone] = useState(saved.notice_tone)
  const save = useAction(() => savePlatform({ notice: notice.trim(), notice_tone: tone }))
  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <TextArea
          label="Notice for everyone"
          name="notice"
          rows={2}
          maxLength={300}
          value={notice}
          onChange={(event) => setNotice(event.target.value)}
          hint="Shown at the top of every signed-in page, for example before maintenance. Leave it empty to show nothing."
        />
        <Segmented
          legend="Kind of notice"
          className="max-w-sm"
          value={tone}
          onChange={setTone}
          options={[
            ['info', 'Information'],
            ['warning', 'Warning'],
          ]}
        />
        {notice.trim() && (
          <div>
            <p className="mb-1.5 text-sm text-muted">This is how it looks:</p>
            <Notice tone={tone}>{notice}</Notice>
          </div>
        )}
        <ActionError error={save.error} />
        {save.isSuccess && <Notice tone="success">Saved.</Notice>}
        <Button type="submit" busy={save.isPending} className="justify-self-start">
          Save
        </Button>
      </form>
    </Card>
  )
}
