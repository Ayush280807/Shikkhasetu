# Testing report

## Version 0.16

Run on 29 and 30 December 2026. All results, also those of the live website and what was **not** tested, are in the [security report](SECURITY_REPORT.md#17-and-18-tests-and-results). In short: 692 automatic tests, 43 journeys in a real browser, 10,162 requests of up to 200 invented students and 200 attempts of a stranger, all as they should be.

The first visit downloads 265 KB from the test server and 307 KB from Vercel, because Vercel packs the same files less tightly. The limit of the check is 300 KB for our own build and 320 KB for the live website.

## Version 0.15

Run on 26 December 2026 on the development PC (Windows 11, 2 cores, Node 22.19, Chrome). These are actual results, and everything ran locally. The figures of version 0.11 are in the [release report](RELEASE_REPORT.md).

| Check                              | Command                 | Result                                                                       |
| ---------------------------------- | ----------------------- | ---------------------------------------------------------------------------- |
| Frontend tests                     | `npm test`              | 158 of 158 passed                                                            |
| Database and access-rule tests     | `npm test`              | 240 of 240 passed                                                            |
| AI and backend function tests      | `npm test`              | Version 0.15.1: 279 of 279 passed                                            |
| Whole product in a real browser    | `npm run test:journeys` | 43 of 43 journeys passed                                                     |
| Known vulnerabilities              | `npm audit`             | 0 found                                                                      |
| Load try with 12 invented students | `npm run test:load`     | Version 0.12: 1,813 requests, no errors. See [load testing](LOAD_TESTING.md) |

No real AI model, speech service, email or hosted project was part of these tests.

In an earlier run of the same day, one journey stopped because the list of reports was still loading after 12 seconds. It did not happen again: not in the next three full runs, and not in 187 repetitions with a busy processor, of which the slowest took 0.7 seconds. The cause is not proven.

In the first full run of version 0.15.1, one journey failed: it looked for the old reply while the full answer was still being written below it. The website worked as designed. The test now waits until the answer is complete, and the next full run passed.

## Checked on the live site, with version 0.15.1

| What                       | Result                                                                                                                                               |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attempts of a stranger     | 172 of 172 refused or answered correctly: private tables, changes, administrator functions, forged logins, file stores, hidden files, other websites |
| Rules in the live database | Row level security on all 63 tables. Visitors can change nothing. All three file stores are private                                                  |
| Names and keys             | No secret key in any version of the code on GitHub. One contributor                                                                                  |
| Records                    | Accounts, enrolments, MAKAUT's papers and all counts are exactly as before                                                                           |
| Public pages in Chrome     | 18 page audits, 396 pages for search engines and 71 links passed                                                                                     |

Not tested yet: a real confirmation email, and real AI answers of this version. Both need a real account.

## Checked on the live site, with version 0.15

| What                   | Result                                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Database update        | All 5 migrations of version 0.14 applied. MAKAUT's papers, the accounts and the profiles of the students are exactly as before    |
| Public pages in Chrome | 18 page audits, 396 pages for search engines and 71 links passed                                                                  |
| New papers             | 45 of the 751 new pages, spread over the whole list, show the units, topics and source that the database holds                    |
| Access                 | Visitors are sent from the study area, the teacher area and the control panel to the log-in page. Nine private tables refuse them |

The pages behind the log-in were tested only with the project's test server. On the live site they need a real account.

## Checked on the live site, with version 0.13

| What                   | Result                                                                                                           |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Database update        | All 5 migrations applied. MAKAUT's 2,490 papers and the profiles of the students are exactly as before           |
| Public pages in Chrome | 18 page audits, 319 pages for search engines and 63 links passed                                                 |
| New papers             | 45 of the 1,340 new pages, spread over the whole list, show the units, topics and source that the database holds |
| Access                 | Visitors can read units and topics, but cannot change them or read private tables                                |
| Speed                  | A paper or a search takes about 0.4 seconds in the database, measured from the development PC                    |

The first release of the day was packed from an old copy of the code and showed wrong headings for a few minutes. The earlier release was put back at once, and the right one followed. Since then the version number is checked before packing. The tutor has not been tried with the new syllabi on the live site, because that needs a log-in.

## Checked on the live site, with version 0.12

| What                   | Result                                                                                   |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| Database update        | All 16 migrations applied. The account, 2,490 papers and 3,879 questions are still there |
| Public pages in Chrome | 18 page audits, 179 pages for search engines and 49 links passed                         |
| Access rules           | Every table has Row Level Security. Five private tables refuse visitors                  |
| Backend                | All seven functions refuse requests without a log-in                                     |
| Timer                  | 28 runs in the first half hour, all successful                                           |

The first check found that the finished pages of the universities had no heading for search engines. This was corrected the same day. Everything behind the log-in, the AI and the reading of news have not been tried on the live site.

## Checked on the live site, with version 0.10

These checks belong to version 0.10.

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
| The backend functions and the official Supabase client       | Email delivery and Google, not tested              |

## What the tests cover

- **Access rules:** visitors, students, teachers and administrators each try to read and change what they should not, including forged messages, roles, answers, other people's files and backend-only functions.
- **Findings of the security audit:** reading a class test early or trying it out first, paths into other folders, wrong class codes without end, failed AI requests without end, too large requests, foreign websites, an old log-in.
- **Administrators:** every switch, own limits, suspension, logging out, help with lost access, deletion, the log, and that nobody else can use any of it.
- **Syllabi of other universities:** every paper has a place in one semester of one batch, a batch never sees the papers of another one, papers of two universities are never mixed, every syllabus names its document and is marked as not verified, patterns add up, MAKAUT's records are unchanged, visitors can read units but not change them.
- **Finished pages:** 150 papers are compared with the database word by word, React takes over without drawing again, titles, main addresses, sitemap, "not found", redirects and security headers.
- **Important questions:** every paper has questions of all three kinds, every admission year has one syllabus, reading without an account, search, print view, full answers saved once for everyone, reports, corrections that remove the "checked" mark and old answers.
- **Learning:** hidden answers, marking, progress, weak topics, time limits, class work from start to finish.
- **AI:** all three languages and mixed messages, both services, model choice, the backup model, limits, budget, repeated requests, outages, a missing key, cut-off answers, unverified syllabus, made-up citations, pictures, instructions hidden in answers.
- **Documents and datasets:** processing, failures, approval, corrections, broken and repeated questions.
- **Journeys:** a visitor finds and prints a paper. A student registers, sets up a profile, asks the tutor, sends a picture, practises, sees progress, joins a class, gets a cited answer, exports data and deletes the account. A teacher applies, writes questions, builds a quiz, sets an assignment and reviews work. An administrator approves, imports, uploads, changes settings, suspends and restores an account.
- **Privacy of the study area:** every page inside needs a login and the right role, read from the list of pages. After the journeys, another student and an administrator try to read the student's rows in every table that names a person.
- **Shared computers:** the login is not in the lasting storage of the browser, a new tab has none, a closed tab that comes back later has none, and 20 minutes without activity end it.
- **Accessibility and phones:** axe-core in the dark colours, contrast in the light ones, and a 360-pixel-wide screen on more than 30 signed-in pages. Ten pages were also walked through by keyboard, and pages of every area were looked at in both themes on a computer, a tablet and a phone.

## Problems found by testing, and fixed

The list for version 0.11 is in the [release report](RELEASE_REPORT.md#10-bugs-corrected). Earlier versions:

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
- Load. See [load testing](LOAD_TESTING.md).
- Firefox, Safari, physical phones and screen readers.
