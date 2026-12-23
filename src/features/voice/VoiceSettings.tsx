import { Volume2 } from 'lucide-react'
import { useId } from 'react'
import { useAiUsage } from '@/components/AiNotice'
import { Button } from '@/components/ui/Button'
import { ActionError, Loaded } from '@/components/ui/feedback'
import { Choice, Segmented, Select } from '@/components/ui/fields'
import { Card, Section } from '@/components/ui/Page'
import { useMe } from '@/features/auth/auth'
import { type Language, languages } from '@/lib/format'
import { changeVoiceSettings, speeds, startReading, useVoices, useVoiceSettings } from './player'
import { canRecord } from './recorder'
import { pickVoice, voicesFor } from './speech'
import { spoken, type SpokenLanguage, useSpokenLanguage, useVoiceAgreement } from './voice'

const samples: Record<Language, string> = {
  en: 'Binary search halves the list in every step.',
  bn: 'বাইনারি সার্চ প্রতি ধাপে তালিকাটা অর্ধেক করে।',
  hi: 'बाइनरी सर्च हर चरण में सूची को आधा कर देता है।',
}

/** The part of the settings about speaking and listening. */
export function VoiceSettings() {
  return (
    <div id="voice" className="scroll-mt-20">
      <Section title="Voice">
        <div className="grid gap-4">
          <Speaking />
          <Listening />
        </div>
      </Section>
    </div>
  )
}

function Speaking() {
  const me = useMe()
  const usage = useAiUsage()
  const agreement = useVoiceAgreement()
  const [language, setLanguage] = useSpokenLanguage()
  return (
    <Card>
      <h3 className="text-lg font-bold">Speaking instead of typing</h3>
      <Loaded query={usage}>
        {({ voice }) =>
          !voice ? (
            <p className="mt-2">Voice input is switched off at the moment. Typing always works.</p>
          ) : !canRecord() ? (
            <p className="mt-2">This browser cannot record sound. Typing always works.</p>
          ) : (
            <>
              <p className="mt-2">
                {me.voice
                  ? 'On. Press the microphone at a text field and speak. Your recordings are turned into text and never kept here.'
                  : 'Press the microphone at a text field to start. Before the first recording you read who turns it into text, and decide.'}
              </p>
              {me.voice && (
                <div className="mt-4 grid justify-items-start gap-4">
                  <Segmented
                    legend="Language you speak"
                    value={language}
                    onChange={setLanguage}
                    options={Object.entries(spoken) as [SpokenLanguage, string][]}
                  />
                  <Button
                    variant="secondary"
                    size="small"
                    busy={agreement.isPending}
                    onClick={() => agreement.mutate(false)}
                  >
                    Turn off voice input
                  </Button>
                </div>
              )}
              <div className="mt-3 empty:hidden">
                <ActionError error={agreement.error} />
              </div>
            </>
          )
        }
      </Loaded>
    </Card>
  )
}

function Listening() {
  const voices = useVoices()
  const settings = useVoiceSettings()
  const id = useId()
  return (
    <Card>
      <h3 className="text-lg font-bold">Listening to answers</h3>
      {!voices.length ? (
        <p className="mt-2">This browser has no voices, so it cannot read answers aloud.</p>
      ) : (
        <div className="mt-4 grid gap-4">
          <Choice
            checked={settings.isOn}
            onChange={(event) => changeVoiceSettings({ isOn: event.target.checked })}
          >
            Show “Listen” below answers
          </Choice>
          {settings.isOn && (
            <>
              <Choice
                checked={settings.isAutomatic}
                onChange={(event) => changeVoiceSettings({ isAutomatic: event.target.checked })}
              >
                Read new answers of the tutor aloud by itself
              </Choice>
              <Choice
                checked={settings.mayUseInternet}
                onChange={(event) => changeVoiceSettings({ mayUseInternet: event.target.checked })}
              >
                Allow voices that work over the internet
                <span className="block text-sm text-muted">
                  The text of the answer then goes to the maker of your browser.
                </span>
              </Choice>
              <Segmented
                legend="Speed"
                className="max-w-md"
                value={String(settings.speed) as (typeof speeds)[number]}
                onChange={(speed) => changeVoiceSettings({ speed: Number(speed) })}
                options={speeds.map((speed) => [speed, `${speed}×`] as const)}
              />
              {(Object.keys(languages) as Language[]).map((language) => {
                const fitting = voicesFor(voices, language)
                const voice = pickVoice(voices, language, settings.voices[language])
                if (!voice)
                  return (
                    <p key={language} className="text-muted">
                      This browser has no {languages[language]} voice. You can add one in the
                      language settings of your phone or computer.
                    </p>
                  )
                return (
                  <div key={language} className="flex flex-wrap items-end gap-3">
                    <Select
                      label={`${languages[language]} voice`}
                      className="min-w-0 flex-1 basis-64"
                      value={voice.voiceURI}
                      onChange={(event) =>
                        changeVoiceSettings({
                          voices: { ...settings.voices, [language]: event.target.value },
                        })
                      }
                      options={fitting.map(
                        ({ voiceURI, name, localService }) =>
                          [voiceURI, localService ? name : `${name}, over the internet`] as const,
                      )}
                    />
                    <Button
                      variant="secondary"
                      disabled={!voice.localService && !settings.mayUseInternet}
                      onClick={() => startReading(id, [{ text: samples[language], language }])}
                    >
                      <Volume2 aria-hidden="true" className="size-5" />
                      Try<span className="sr-only"> the {languages[language]} voice</span>
                    </Button>
                  </div>
                )
              })}
            </>
          )}
        </div>
      )}
    </Card>
  )
}
