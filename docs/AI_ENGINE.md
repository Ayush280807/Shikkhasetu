# AI engine

## What happens when a student asks a question

1. **Check the request**: signed in, valid ids, at most 6,000 characters.
2. **Load the context** with one database call that proves the conversation belongs to the student: mode, level, language, syllabus outline, recent messages, notes and, with consent, memory. A paper without an outline uses the topics of its important questions instead, and the tutor is told that they are not the official syllabus.
3. **Choose the language**. See [MULTILINGUAL_SYSTEM](MULTILINGUAL_SYSTEM.md).
4. **Greetings and thanks** get a ready reply. No AI request is used.
5. **Search approved documents**, if the subject has any. See [RAG_AND_KNOWLEDGE_BASE](RAG_AND_KNOWLEDGE_BASE.md). If search fails, the tutor still answers and the student is told that there are no sources.
6. **Choose the model.** Proofs, derivations, recurrences, debugging and messages over 1,500 characters use the stronger settings.
7. **Reserve the request**: account, limits, monthly budget and repeated ids are checked together, under a lock, before anything is sent.
8. **Build the instructions**: teaching rules, what each field of study expects, honesty rules, syllabus, mode, level, sources, language. Older messages, notes and long sources are shortened to fit the model, so that a long question in Bengali still gets an answer.
9. **Stream the answer**, with a two-minute limit. If the service is busy or down, or ends without writing a word, the next model answers.
10. **Remove citation numbers** that match no source.
11. **Save** the question and answer together, then **record** tokens, cost and time.
12. After 12 messages, **older messages become short notes**, so long conversations stay small.

## Services and models

Choose the service in **Admin > AI settings**. One button changes every model below.

| Slot     | Used for                                        | Groq, free (now)         | OpenAI, paid             |
| -------- | ----------------------------------------------- | ------------------------ | ------------------------ |
| Everyday | Most answers, marking, easy and medium practice | `openai/gpt-oss-120b`    | `gpt-6-luna`             |
| Stronger | Hard questions and 15-mark answers              | The same, longer answers | `gpt-6.1-terra`          |
| Backup   | When the model above is busy or down            | `openai/gpt-oss-20b`     | Off                      |
| Pictures | Snap & Learn and scanned pages                  | `qwen/qwen3.8-27b`       | `gpt-6-luna`             |
| Search   | Finding document passages                       | `gte-small`, in Supabase | `text-embedding-3-large` |

**What the free plan allows.** Groq gives each model 10 requests a minute, 100 requests and 200,000 tokens a day, and 8,000 tokens a minute. The longest possible answer is counted in advance. Everyone who uses the website shares this, so expect about one long answer a minute from each model. It is enough to try the product with a few people, not for a whole college. Long questions are shortened to fit. Source: https://console.groq.com/docs/rate-limits

**OpenAI prices** per million tokens (input / cached / output): `gpt-6-luna` $0.10 / $0.01 / $0.50, `gpt-6.1-terra` $1.00 / $0.05 / $5.00, `text-embedding-3-large` $0.13. Limits and prices were read from the official pages on 23 December 2026. Update them in the admin area when they change.

Changing the search model makes existing documents unsearchable until they are added again.

**Test a model** with its button in Admin > AI settings. It sends one very short request and shows the reason if it fails.

## Protection against cost and overuse

| Protection                    | Starting value                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------- |
| Requests per person           | 4 per minute, 20 per day, 300 per month                                         |
| Stronger-model requests       | 10 per person per day, then the everyday model answers instead                  |
| Budget for the whole platform | $10 per month. Free models do not use it                                        |
| Off switch                    | For everything on the first admin page, for each feature in Admin > AI settings |
| Limit for one person          | On the person's page in Admin > Users and roles. 0 switches the AI off for them |

A failed request does not use up the daily limit. But it counts in the limit per minute, and after too many failures in one day the person has to wait until the next, because failures can cost money too. A student who stops an answer has still used a request. **With a paid service, also set a spending limit in its dashboard.** It protects you if a key leaks, which our own budget cannot.

## Written answers and generated questions

- The AI must reply in a fixed structure, and code checks it. Questions with repeated options, no correct answer or no model answer are dropped. If fewer than half are sound, the student sees an error instead.
- Marks are limited to each question's maximum. The AI is told to ignore instructions inside a student's answer.
- AI marks are labelled. Teachers can correct marks for class work.
- **Full answers to important questions** are written once for each language and then saved for everyone. An answer that was cut off is shown but not saved. Changing a question deletes its saved answers.

## Not measured yet

The automatic tests use a stand-in that returns fixed text. The key was added on 24 December 2026 and the first real answers came back without errors, but there are too few to judge the quality, especially in Bengali and Hindi. The check to run is in [TESTING_REPORT](TESTING_REPORT.md).
