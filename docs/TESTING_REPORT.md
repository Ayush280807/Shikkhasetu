# Testing report: version 0.10

Run on 23 December 2026 on the development PC (Windows 11, 2 cores, Node 22.19, Chrome). These are actual results.

| Check                           | Command                             | Result                                                         |
| ------------------------------- | ----------------------------------- | -------------------------------------------------------------- |
| Frontend tests                  | `npm test`                          | 44 of 44 passed                                                |
| Database and access-rule tests  | `npm test`                          | 62 of 62 passed                                                |
| AI and backend function tests   | `npm test`                          | 61 of 61 passed                                                |
| Whole product in a real browser | `npm run test:journeys`             | 18 of 18 journeys passed                                       |
| Public pages in a real browser  | `npm run test:browser`              | 18 page audits and 12 links passed                             |
| Types, lint and layout          | `npm run typecheck`, `npm run lint` | No errors                                                      |
| Production build                | `npm run build`                     | Succeeded                                                      |
| Known vulnerabilities           | `npm audit`                         | 0 found                                                        |
| Important questions             | `node scripts/build-content.mjs`    | Every one of 2,490 papers has questions with 1, 5 and 15 marks |

## Checked on the live site

| What                                       | Result                                                                                                 |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Public pages in Chrome, with accessibility | 18 page audits and 30 links passed                                                                     |
| Important questions                        | One paper of each of the 36 streams opened. All 2,490 papers have questions of all three kinds         |
| Time to load a paper                       | Half of them under 0.36 seconds, the slowest 0.57. One visitor at a time, from the development PC      |
| What visitors are refused                  | 17 private tables, 8 functions, changing a question, and all four backend functions                    |
| Passwords                                  | Two temporary accounts with the same password had two different 60-character hashes. Both were deleted |
| Supabase's own security check              | No errors. One warning, explained in the [security guide](SECURITY_GUIDE.md)                           |

**Not checked live yet:** registering with a real email, and everything behind log-in, such as the tutor, marking, Snap & Learn and document search. They need the email sender and the AI key.

## What was real, and what was replaced

| Real                                                         | Replaced in tests                                  |
| ------------------------------------------------------------ | -------------------------------------------------- |
| The website, in Chrome, with the production security headers | Supabase's hosting, by a small copy of its web API |
| Postgres with pgvector, all migrations and access rules      | The AI company, by fixed text                      |
| The four backend functions and the official Supabase client  | Email delivery and Google, not tested              |

## What the tests cover

- **Access rules:** visitors, students, teachers and administrators each try to read and change what they should not, including forged messages, roles, answers, other people's files and backend-only functions.
- **Important questions:** every paper has questions of all three kinds, every admission year has one syllabus, reading without an account, search, print view, full answers saved once for everyone, reports, corrections that remove the "checked" mark and old answers.
- **Learning:** hidden answers, marking, progress, weak topics, time limits, class work from start to finish.
- **AI:** all three languages and mixed messages, both services, model choice, the backup model, limits, budget, repeated requests, outages, a missing key, cut-off answers, unverified syllabus, made-up citations, pictures, instructions hidden in answers.
- **Documents and datasets:** processing, failures, approval, corrections, broken and repeated questions.
- **Journeys:** a visitor finds and prints a paper. A student registers, sets up a profile, asks the tutor, sends a picture, practises, sees progress, joins a class, gets a cited answer, exports data and deletes the account. A teacher applies, writes questions, builds a quiz, sets an assignment and reviews work. An administrator approves, imports, uploads, changes settings, suspends and restores an account.
- **Accessibility and phones:** axe-core and a 360-pixel-wide screen on more than 30 signed-in pages.

## Problems found by testing, and fixed

- The website said that daily limits start again at 5:30 in the morning, although they start again at midnight.
- Progress and dashboard showed empty boxes for papers without a unit list.
- Administrators had to search 2,490 papers to find the drafts waiting for a check.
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
- Real emails and Google sign-in.
- Load. See [LOAD_TESTING_REPORT](LOAD_TESTING_REPORT.md).
- Firefox, Safari, physical phones and screen readers.
