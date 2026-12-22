# Testing report: version 0.9

Run on 23 December 2026 on the development PC (Windows 11, 2 cores, Node 22.19, Chrome). These are actual results.

| Check                            | Command                             | Result                                                                             |
| -------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------- |
| Frontend tests                   | `npm test`                          | 38 of 38 passed                                                                    |
| Database and access-rule tests   | `npm test`                          | 46 of 46 passed                                                                    |
| AI and backend function tests    | `npm test`                          | 48 of 48 passed                                                                    |
| Whole product in a real browser  | `npm run test:journeys`             | 15 of 15 journeys passed                                                           |
| Public pages in a real browser   | `npm run test:browser`              | 15 page audits and 12 links passed                                                 |
| Types and lint                   | `npm run typecheck`, `npm run lint` | No errors                                                                          |
| Production build                 | `npm run build`                     | Succeeded. First load about 130 KB, or 190 KB with accounts connected (compressed) |
| Known vulnerabilities            | `npm audit`                         | 0 found                                                                            |
| Backend functions under Deno 2.9 | By hand                             | All four pass type checks. `tutor` answered a real request                         |

## What was real, and what was replaced

| Real                                                         | Replaced in tests                                  |
| ------------------------------------------------------------ | -------------------------------------------------- |
| The website, in Chrome, with the production security headers | Supabase's hosting, by a small copy of its web API |
| Postgres with pgvector, all migrations and access rules      | The AI company, by fixed text                      |
| The four backend functions and the official Supabase client  | Email delivery and Google, not tested              |

## What the tests cover

- **Access rules:** visitors, students, teachers and administrators each try to read and change what they should not, including forged messages, roles, answers, other people's files and backend-only functions.
- **Learning:** hidden answers, marking, progress, weak topics, time limits, class work from start to finish.
- **AI:** all three languages and mixed messages, model choice, limits, budget, repeated requests, outages, cut-off answers, unverified syllabus, made-up citations, pictures, instructions hidden in answers.
- **Documents and datasets:** processing, failures, approval, corrections, broken and repeated questions.
- **Journeys:** a student registers, sets up a profile, asks the tutor, sends a picture, practises, sees progress, joins a class, gets a cited answer, exports data and deletes the account. A teacher applies, writes questions, builds a quiz, sets an assignment and reviews work. An administrator approves, imports, uploads, changes settings, suspends and restores an account.
- **Accessibility and phones:** axe-core and a 360-pixel-wide screen on more than 30 signed-in pages.

## Problems found by testing, and fixed

- Students and visitors could call functions meant only for the backend, because of a PostgreSQL default.
- Teachers with used quizzes could not delete their account.
- A list that was still loading could miss something just saved.
- Administrators could not process documents without a student profile.
- "Get a hint" in Snap & Learn did not send the question.
- Teachers were asked for a semester and admission year.
- Daily limits started at 5:30 in the morning instead of midnight in India.
- Wide tables pushed two admin pages beyond a phone screen.

## Not tested

- **Anything with a real AI model.** After connecting the key, ask at least: a simple and a hard question, one each in Bengali, Hindi, English and mixed, a photo, a question outside the syllabus, and one about official rules. Let a fluent teacher judge the answers.
- A live Supabase project, real emails, Google sign-in.
- Load. See [LOAD_TESTING_REPORT](LOAD_TESTING_REPORT.md).
- Firefox, Safari, physical phones and screen readers.
