import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { changeVoiceSettings, stopReading } from './player'
import { ReadAloud } from './ReadAloud'

/** A stand-in for the voices of a browser. A sentence ends when the test says so. */
class Sentence {
  voice?: { name: string }
  rate = 1
  onend?: () => void
  onerror?: () => void
  text: string
  constructor(text: string) {
    this.text = text
  }
}
class Device extends EventTarget {
  voices: object[] = []
  said: Sentence[] = []
  cancelled = 0
  getVoices = () => this.voices
  speak = (sentence: Sentence) => void this.said.push(sentence)
  // Browsers also report the end of a sentence that was cancelled.
  cancel = () => {
    this.cancelled++
    this.said.at(-1)?.onend?.()
  }
}
const device = new Device()
vi.stubGlobal('speechSynthesis', device)
vi.stubGlobal('SpeechSynthesisUtterance', Sentence)
const voice = (lang: string, localService = true) => ({
  voiceURI: `${lang}-${localService}`,
  name: lang,
  lang,
  localService,
})

function show(text: string, isNew = false) {
  // Loading the page brings the voices of this test.
  const page = render(
    <MemoryRouter>
      <ReadAloud text={text} isNew={isNew} />
      <ReadAloud text="Another answer." />
    </MemoryRouter>,
  )
  return {
    ...page,
    press: (name: string) => userEvent.click(screen.getAllByRole('button', { name })[0]!),
  }
}
const said = () => device.said.map((sentence) => sentence.text)
const last = () => device.said.at(-1)!

beforeEach(() => {
  stopReading()
  localStorage.clear()
  changeVoiceSettings({ isOn: true, isAutomatic: false, mayUseInternet: false, speed: 1 })
  device.said = []
  device.voices = [voice('en-IN'), voice('hi-IN', false)]
  device.dispatchEvent(new Event('voiceschanged'))
})

describe('reading aloud', () => {
  it('reads one sentence after the other and then stops', async () => {
    const { press } = show('One. Two.')
    await press('Listen')
    expect(said()).toEqual(['One.'])
    expect(screen.getByText('1 of 2', { exact: false })).toBeVisible()
    last().onend!()
    expect(said()).toEqual(['One.', 'Two.'])
    last().onend!()
    await expect.poll(() => screen.getAllByRole('button', { name: 'Listen' }).length).toBe(2)
  })

  it('pauses, and goes on with the same sentence', async () => {
    const { press } = show('One. Two. Three.')
    await press('Listen')
    last().onend!()
    await screen.findByText('2 of 3', { exact: false })
    await press('Pause')
    expect(said()).toEqual(['One.', 'Two.'])
    await press('Continue')
    expect(said()).toEqual(['One.', 'Two.', 'Two.'])
    await press('Stop')
    expect(screen.getAllByRole('button', { name: 'Listen' })).toHaveLength(2)
    expect(said()).toHaveLength(3)
  })

  it('changes the speed at once and keeps it for the next answer', async () => {
    const { press } = show('One. Two.')
    await press('Listen')
    await press('Speed 1×')
    expect(last()).toMatchObject({ text: 'One.', rate: 1.25 })
    await press('Stop')
    await press('Listen')
    expect(last().rate).toBe(1.25)
  })

  it('reads only one answer at a time, and none after the page was left', async () => {
    const { press, unmount } = show('One. Two.')
    await press('Listen')
    await press('Listen')
    expect(said()).toEqual(['One.', 'Another answer.'])
    expect(screen.getAllByRole('button', { name: 'Listen' })).toHaveLength(1)
    const before = device.cancelled
    unmount()
    expect(device.cancelled).toBeGreaterThan(before)
    expect(said()).toHaveLength(2)
  })

  it('asks before a voice from the internet gets the text', async () => {
    const { press } = show('यह एक सूची है।')
    await press('Listen')
    expect(
      screen.getByText(/The Hindi voice of this browser works over the internet/),
    ).toBeVisible()
    expect(said()).toEqual([])
    await press('Use this voice')
    expect(said()).toEqual(['यह एक सूची है।'])
    expect(last().voice?.name).toBe('hi-IN')
  })

  it('says when the browser has no voice for the language', async () => {
    const { press } = show('এটি একটি তালিকা।')
    await press('Listen')
    expect(screen.getByText(/This browser has no Bengali voice/)).toBeVisible()
    expect(said()).toEqual([])
  })

  it('says when a voice does not work', async () => {
    const { press } = show('One.')
    await press('Listen')
    last().onerror!()
    expect(await screen.findByRole('alert')).toHaveTextContent(/does not work on your device/)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeVisible()
  })

  it('starts by itself only for a new answer and only when the person chose that', () => {
    const first = show('One.', true)
    expect(said()).toEqual([])
    first.unmount()
    changeVoiceSettings({ isAutomatic: true })
    show('Two.').unmount()
    expect(said()).toEqual([])
    show('Three.', true).unmount()
    expect(said()).toEqual(['Three.'])
    // A voice from the internet still needs a yes first.
    show('यह एक सूची है।', true)
    expect(said()).toEqual(['Three.'])
  })

  it('shows nothing in a browser without voices or when it is switched off', () => {
    changeVoiceSettings({ isOn: false })
    expect(show('One.').container).toBeEmptyDOMElement()
    changeVoiceSettings({ isOn: true })
    device.voices = []
    device.dispatchEvent(new Event('voiceschanged'))
    expect(show('One.').container).toBeEmptyDOMElement()
  })
})
