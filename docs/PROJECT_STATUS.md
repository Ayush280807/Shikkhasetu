# Project status

**Updated:** 24 December 2026, version 0.12.0. What changed is in the [changelog](../CHANGELOG.md).

Website: https://shikkhasetu-learn.vercel.app. Version 0.12 was published there on 24 December 2026.

## Implemented and tested

"Tested" means with the project's test server and stand-ins for the AI and for foreign websites. See the [testing report](TESTING_REPORT.md).

- **Important questions:** 3,879 questions for 2,490 papers in 36 MAKAUT B.Tech streams
- **Universities:** all 62 of West Bengal, and a syllabus that follows from the batch. See [coverage](WEST_BENGAL_ACADEMIC_COVERAGE.md)
- **Tutor:** general and syllabus questions in three languages, several models, and answers from the question library when none is available
- **Question papers:** upload, correction, analysis, mock papers, practice, sharing after a review
- **News:** sources, reviews, notifications inside the website
- **Students and teachers:** accounts, dashboard, practice, tests, classes, assignments, progress, history, settings, export, deletion
- **Administration:** owner, administrators, reviewers, imports, AI budget, background work, security page, activity log

## Implemented, but not fully tested

| What                                             | Missing                                                      |
| ------------------------------------------------ | ------------------------------------------------------------ |
| Quality of AI answers, marking and reading scans | The AI key, and real questions in three languages            |
| Voice input. Switched off until then             | The AI key, and a test with real speakers                    |
| Daily look at the notice pages                   | Shown to work only when **Admin > News > Sources** has times |
| Load of 500 to 2,000 students                    | A second Supabase project                                    |

## Only the owner can do this

| #   | What                                                                          | Where                                            |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------ |
| 1   | **Groq key**, as `AI_COMPATIBLE_API_KEY`                                      | [Deployment guide](DEPLOYMENT_GUIDE.md), step 4  |
| 2   | **`OWNER_ADMIN_EMAIL`**, then two-step verification and one visit to `/admin` | Step 4 and [owner's guide](OWNER_ADMIN_PANEL.md) |
| 3   | **Email sender**. Until then new students get no confirmation                 | Step 3                                           |
| 4   | Checking syllabi and questions with teachers                                  | Admin                                            |
| 5   | Legal review of privacy and terms                                             | A qualified person                               |

## Known limits

- The important questions are not past papers. They were written with AI help from the names of the papers, and no teacher has checked them.
- No syllabus is verified, and only MAKAUT has any. Unit-by-unit text exists for three papers.
- The free AI plan answers about 200 to 300 questions a day for all students together.
- The free document search understands English only, and no documents are loaded yet.
- No email or push notifications. Menus are in English only.
- Firefox, Safari, real phones and screen readers have not been tested.
- The free Supabase plan pauses after a week without use and has no backups. Vercel's free plan is only for non-commercial use.
