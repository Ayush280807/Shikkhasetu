# Speaking and listening

A student can speak a question instead of typing it, and let an answer be read aloud, in English, Bengali and Hindi.

**State:** implemented, **not fully tested**, and **switched off** until the owner switches it on.

| Part                     | Tested                                                                            | Not tested                                                                                                |
| ------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Recording in the browser | In Chrome with an artificial microphone, on a computer and in the size of a phone | A real microphone, a real phone, Firefox, Safari                                                          |
| Sending, limits, privacy | With the real backend and a stand-in for the speech service                       | -                                                                                                         |
| Turning speech into text | -                                                                                 | **Everything:** accuracy in Bengali, Hindi and English, accents, mixed sentences, noise. It needs the key |
| Reading answers aloud    | Which sentence is read by which voice, pausing, going on                          | How the voices sound. Each device has its own, and some have none for Bengali                             |

So the website does not advertise voice input anywhere, and nobody should promise it before the test below.

## Speaking

1. The student presses the microphone. The first time, a page explains what happens with the recording, and asks for agreement.
2. Only then the browser asks for the microphone. A red sign, the time and the loudness show that it records. It ends after 60 seconds, when the student stops it, or as soon as the page goes to the background.
3. The recording goes to our backend and from there to the speech service. The text comes back into the field.
4. **The student reads and corrects the text, and sends it.** Nothing is asked automatically.

The language is the one the student chose for answers. It can be changed next to the microphone, or be left to the service.

When the service is busy, switched off or without a key, the page says that voice input is not available and that typing works. Typing always works.

## Listening

The button "Listen" under an answer uses the voices of the student's own device and browser. No AI service is involved, and it costs nothing. The student can pause, stop, choose a voice for each language and the speed. Formulas are read in words where that is possible, and a program is announced but not read.

Some browsers use voices over the internet. They send the text to the maker of the browser. The student is asked before the first use of such a voice.

## Privacy

- Nothing records without a press on the button, and never in the background.
- **The recording is not stored:** not in the database, not in the files, not in a log. It exists only in memory during one request. The database keeps the date, the length and the cost.
- The recording goes to the service whose key the owner entered, and nowhere else. The page names it. Groq writes that it does not keep requests by default, that it may log them for up to 30 days when it looks into errors or suspected abuse, and that its computers are in the United States. The owner can switch on "Zero Data Retention" there. Sources: [Groq, your data](https://console.groq.com/docs/your-data), read on 24 December 2026.
- The agreement can be withdrawn in Settings. After that the backend refuses recordings.

## Limits

| What          | Limit                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| One recording | 60 seconds and 1 MB. The first bytes must be those of a recording                 |
| One person    | 6 recordings a minute, 60 a day, 20 minutes a day. They do not count as questions |
| Everybody     | The monthly budget of the owner, and the limits of the speech service, see below  |

Groq's free plan allows for each of the two voice models 10 recordings a minute, 100 a day, and 7,200 seconds a day. **All students share this.** Paid, an hour of speech costs $0.04 to $0.11. Source: [Groq, rate limits](https://console.groq.com/docs/rate-limits) and [speech to text](https://console.groq.com/docs/speech-to-text), read on 24 December 2026. Groq's page does not name Bengali and Hindi, it only says "multilingual".

## Before you switch it on

1. Add the AI key. See the [deployment guide](DEPLOYMENT_GUIDE.md).
2. **Admin > AI settings:** test both voice models.
3. Speak at least ten sentences in each language, also mixed ones such as "Binary search টা কীভাবে কাজ করে?", with technical words, with another accent, in a noisy room, on a computer and on a phone. Note how many words were right.
4. Switch on **Voice input** on the settings page only when the result is good enough. It can be switched off there at any time.

## Files

`src/features/voice/` (website), `supabase/functions/voice/` (backend), migration `20261224000300_voice.sql`. Tests: `tests/ai/voice.test.ts`, `speech.test.ts`, `player.test.tsx`, and two journeys.
