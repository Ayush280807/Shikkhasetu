# Project status

**Updated:** 30 December 2026, version 0.16.1. What changed is in the [changelog](../CHANGELOG.md).

Website: https://shikkhasetu-learn.vercel.app. Version 0.16 was published there on 29 December 2026, and the small corrections of 0.16.1 on 30 December. The [security report](SECURITY_REPORT.md) says what was checked.

## Implemented and tested

"Tested" means with the project's test server and stand-ins for the AI and for foreign websites. See the [testing report](TESTING_REPORT.md).

- **Important questions:** 5,253 questions. They cover 2,490 papers in 36 MAKAUT B.Tech streams and 2,352 papers in 112 courses of 5 other universities
- **Units and topics:** for 2,201 of the 2,412 papers of those universities
- **Universities:** all 62 of West Bengal, and a syllabus that follows from the batch. See [coverage](WEST_BENGAL_ACADEMIC_COVERAGE.md)
- **Tutor:** general and syllabus questions in three languages, several models, and answers from the question library when none is available
- **Question papers:** upload, correction, analysis, mock papers, practice, sharing after a review
- **News:** sources, reviews, notifications inside the website
- **Display:** colours of the device or an own choice, three text sizes, on every page
- **Shared computers:** a login that ends with the browser tab or after 20 minutes without activity
- **Logins:** ended ones stop at once, forgotten ones end by themselves, and the team is logged out after 30 minutes without activity
- **Backups:** an encrypted copy of the live database, restored and compared with every run of `npm run backup`
- **Students and teachers:** accounts, dashboard, practice, tests, classes, assignments, progress, history, settings, export, deletion
- **Administration:** owner, administrators, reviewers, imports, AI budget, background work, security page, activity log

## Implemented, but not fully tested

| What                                             | Missing                                                      |
| ------------------------------------------------ | ------------------------------------------------------------ |
| Quality of AI answers, marking and reading scans | Real questions in three languages, read by teachers          |
| Voice input. Switched off until then             | A test with real speakers                                    |
| Daily look at the notice pages                   | Shown to work only when **Admin > News > Sources** has times |
| Load of 500 to 2,000 students                    | A second Supabase project                                    |

## Only the owner can do this

| #   | What                                                                        | Where                          |
| --- | --------------------------------------------------------------------------- | ------------------------------ |
| 1   | **Test the email sender**. It is set up, but no email has been sent with it | Register with a second address |
| 2   | Checking syllabi and questions with teachers                                | Admin                          |
| 3   | Legal review of privacy and terms                                           | A qualified person             |
| 4   | A backup every week: `npm run backup`                                       | Own computer                   |
| 5   | A new AI key, because the old one was once written into a chat              | Groq, then Supabase            |

The Groq key and the owner's address have been set, and the owner uses two-step verification.

## Known limits

- The important questions are not past papers. They were written with AI help from the published syllabi, and no teacher has checked them.
- No syllabus is verified. Six universities have some. Outside MAKAUT only the major papers are listed, and three papers of MAKAUT have units.
- The free AI plan answers about 200 to 300 questions a day for all students together.
- The free document search understands English only, and no documents are loaded yet.
- No email or push notifications. Menus are in English only.
- Firefox, Safari, real phones and screen readers have not been tested.
- The free Supabase plan pauses after a week without use and makes no backups of its own. Vercel's free plan is only for non-commercial use.
