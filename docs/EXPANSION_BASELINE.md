# Expansion for West Bengal: starting point and plan

State on 23 December 2026, before the first change. This is the comparison point for the final
review. What was built afterwards is in [PROJECT_STATUS](PROJECT_STATUS.md) and
[CHANGELOG](../CHANGELOG.md).

## Architecture as found

| Part       | What it is                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------ |
| Website    | React 19, TypeScript, Vite, Tailwind. Static files on Vercel, public pages finished as HTML during the build             |
| Accounts   | Supabase Auth: email and password (bcrypt), confirmation by email, authenticator app                                     |
| Database   | Supabase Postgres 17 in Mumbai with pgvector. 47 tables, all with Row Level Security                                     |
| Backend    | Four Edge Functions: `tutor`, `assist`, `ingest`, `account`. Only they hold keys                                         |
| AI         | One adapter for OpenAI and one for services that copy its format, such as Groq. Search model `gte-small` inside Supabase |
| Files      | Two private buckets: `uploads` (pictures of students) and `documents` (administrators)                                   |
| Tests      | 94 unit, 86 database, 74 backend, 23 journeys in a real browser, accessibility and search-engine checks                  |
| Automation | GitHub Actions runs every check on each push to `main`. Vercel is not linked to GitHub                                   |

Version 0.10 is live. Version 0.11 is finished and tested, but not published.

## Features

| Feature                                                                       | State                                                               |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Registration, login, two-step verification, password reset                    | Working                                                             |
| Student, teacher and administrator areas                                      | Working                                                             |
| Important questions: 36 MAKAUT B.Tech branches, 2,490 papers, 3,879 questions | Working, content not reviewed by a teacher                          |
| Syllabus chosen by admission year                                             | Working for MAKAUT, but not explained to the student                |
| Quizzes, classes, assignments, progress, history                              | Working                                                             |
| Snap & Learn, document search with sources                                    | Working in tests, needs the AI key                                  |
| AI tutor                                                                      | Partial: no key on the live project, so it cannot answer there      |
| Administration, activity log, AI limits                                       | Working, every administrator has the same power                     |
| Processing of long documents                                                  | Partial: only while the administrator's page is open                |
| Other universities                                                            | Partial: tables exist, only MAKAUT has data, colleges are free text |
| Load test                                                                     | Partial: a script exists, no test environment                       |
| Owner, reviewer role                                                          | Missing                                                             |
| Previous year papers, analysis, practice from them                            | Missing                                                             |
| News, monitoring, notifications                                               | Missing                                                             |
| Voice                                                                         | Missing                                                             |
| Import of academic data from files, maintenance mode, feature switches        | Missing                                                             |
| Broken features                                                               | None found                                                          |

## Security baseline

Protections that must not become weaker:

1. Row Level Security on every table. Nothing is granted by default.
2. 38 functions with extra rights can be called by signed-in people. Each checks its caller, and a
   test reads the list from the database so that a new one cannot be forgotten.
3. The administrator role works only after two-step verification, in the database and the backend.
4. New accounts are always students. Nobody can change their own roles.
5. Keys exist only as secrets of the backend. The website contains only the public key.
6. Private files: a person reaches only their own folder.
7. Limits per person for AI requests, uploads, reports and codes, and a monthly budget.
8. Content Security Policy without foreign scripts.

Requires a security review because of the new features:

- Every administrator can appoint further administrators. There is no owner above them.
- The activity log cannot be changed through the website, but the backend's key could change it.
- Fetching news pages is new and could be misused to reach internal addresses.
- Uploaded papers and web pages are foreign text that the AI will read.

## Two official registers of universities

| Source                                                                                                      | Result                                                                                     |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [Higher Education Department, Government of West Bengal](https://banglaruchchashiksha.wb.gov.in/statistics) | 31 state-aided, 6 specialised, 1 deemed, 11 private, 8 central universities and institutes |
| [University Grants Commission](https://www.ugc.gov.in/universitydetails/university)                         | 55 entries: 38 state, 11 private, 5 deemed, 1 central                                      |

One UGC entry, the Bengal Engineering and Science University, is historical: it became IIEST Shibpur
in 2014. So 54 universities are current in both registers together.

## Limits of the services in use

| Service              | Limit that matters                                                                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Groq without payment | About 100 requests a day for each model, 8,000 tokens a minute. Everyone shares them                                                                  |
| Supabase Free        | 500 MB database, 1 GB files, 60 database connections, 500,000 backend calls a month, 150 seconds per call, pause after a week without use, no backups |
| Vercel Hobby         | For personal, non-commercial use                                                                                                                      |

500 active students at once cannot be served by the free AI plan. The website itself can serve them.

## Plan

| Phase     | Work                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------ |
| 2         | Move to the new repository. Owner from `OWNER_ADMIN_EMAIL`, reviewer role, log that nobody can change                    |
| AI        | Several models behind each other, general and syllabus questions, real help from the question bank when no model is free |
| 3         | Universities from the two registers, colleges, terms other than semesters, versions with rules, import from files        |
| 4         | Monitoring with change detection, search filtered by university and syllabus version                                     |
| 5 and 6   | Question papers: private uploads, reading, correction, counted analysis, practice                                        |
| 7         | News with review, notifications in the website                                                                           |
| 8         | Voice input and reading aloud                                                                                            |
| 9         | Owner's panel                                                                                                            |
| 10 and 11 | Load tests, security comparison, documents, final report                                                                 |

## Needed from the owner

1. The Groq key as the secret `AI_COMPATIBLE_API_KEY`.
2. `OWNER_ADMIN_EMAIL` as a secret, and two-step verification for that account.
3. Permission before anything is published. Everything above is first built and tested locally.
4. A second Supabase project for load tests, because production must not be used.
