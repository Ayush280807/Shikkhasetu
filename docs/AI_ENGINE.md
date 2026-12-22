# AI engine

## What happens when a student asks a question

1. **Check the request**: signed in, valid ids, at most 6,000 characters.
2. **Load the context** with one database call that proves the conversation belongs to the student: mode, level, language, syllabus outline, recent messages, notes and, with consent, memory.
3. **Choose the language**. See [MULTILINGUAL_SYSTEM](MULTILINGUAL_SYSTEM.md).
4. **Greetings and thanks** get a ready reply. No AI request is used.
5. **Search approved documents**, if the subject has any. See [RAG_AND_KNOWLEDGE_BASE](RAG_AND_KNOWLEDGE_BASE.md). If search fails, the tutor still answers and the student is told that there are no sources.
6. **Choose the model.** Proofs, derivations, recurrences, debugging and messages over 1,500 characters use the stronger one.
7. **Reserve the request**: account, limits, monthly budget and repeated ids are checked together, under a lock, before any money is spent.
8. **Build the instructions**: teaching rules, honesty rules, syllabus, mode, level, sources, language.
9. **Stream the answer**, with a two-minute limit.
10. **Remove citation numbers** that match no source.
11. **Save** the question and answer together, then **record** tokens, cost and time.
12. After 12 messages, **older messages become short notes**, so long conversations stay cheap.

## Models

| Slot     | Model                    | Used for                                                          | Price per million tokens: input / cached / output |
| -------- | ------------------------ | ----------------------------------------------------------------- | ------------------------------------------------- |
| Everyday | `gpt-6-luna`             | Most answers, pictures, marking, easy and medium questions, notes | $0.10 / $0.01 / $0.50                             |
| Stronger | `gpt-6.1-terra`          | Hard tutor questions and hard practice questions                  | $1.00 / $0.05 / $5.00                             |
| Search   | `text-embedding-3-large` | Finding document passages                                         | $0.13 / - / -                                     |

Prices were read from OpenAI's official pricing page on 23 December 2026. They are stored in `ai_models` and must be updated in **Admin > AI settings** when they change.

## Cost protection

| Protection                    | Starting value                                                 |
| ----------------------------- | -------------------------------------------------------------- |
| Requests per person           | 6 per minute, 40 per day, 600 per month                        |
| Stronger-model requests       | 10 per person per day, then the everyday model answers instead |
| Budget for the whole platform | $10 per month. AI stops when the next request could go over it |
| Off switch                    | One tick box in Admin > AI settings                            |

Failed requests do not count against a student. A student who stops an answer has still used a request. **Also set a spending limit in the OpenAI dashboard.** It protects you if a key leaks, which our own budget cannot.

## Written answers and generated questions

- The AI must reply in a fixed structure, and code checks it. Questions with repeated options, no correct answer or no model answer are dropped. If fewer than half are sound, the student sees an error instead.
- Marks are limited to each question's maximum. The AI is told to ignore instructions inside a student's answer.
- AI marks are labelled. Teachers can correct marks for class work.

## Not measured yet

Everything here was tested with a stand-in that returns fixed text. The quality, speed and real cost of answers, especially in Bengali and Hindi, are unknown until a real key is connected. The check to run is in [TESTING_REPORT](TESTING_REPORT.md).
