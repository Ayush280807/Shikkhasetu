# ShikkhaSetu

> Every student deserves a teacher who never gives up.

[![CI](https://github.com/Ayush280807/Shikkhasetu/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Ayush280807/Shikkhasetu/actions/workflows/ci.yml)
[![Security](https://github.com/Ayush280807/Shikkhasetu/actions/workflows/security.yml/badge.svg?branch=main)](https://github.com/Ayush280807/Shikkhasetu/actions/workflows/security.yml)

**ShikkhaSetu ("bridge of learning") is a free learning website for university students in West Bengal, India.** It brings together the syllabus of a course, important questions with answers for each paper, and an AI tutor that explains step by step in Bengali, Hindi or English.

**Open it: https://shikkhasetu-learn.vercel.app** (the syllabi and questions need no account)

![The home page: a yellow taxi drives over a bridge in Kolkata at sunset, below the words "Every student deserves a teacher who never gives up."](docs/images/home.jpg)

## Why it exists

Syllabi are spread over many PDFs, good explanations are mostly in English, and help from a private tutor costs money. ShikkhaSetu puts the official syllabus, practice and patient explanations in one place, in the language a student thinks in.

## What you can do with it

| You are            | You can                                                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A visitor          | Find your university, course and semester, read the papers and their units, and revise with important questions and answers                                                                                                                                |
| A student          | Ask the tutor, who gives a hint before the solution. Turn a photo of a question into text. Take practice sets and timed tests. Upload old question papers and see which topics came up how often. Follow your progress, which counts only finished quizzes |
| A teacher          | Open classes that students join with a code, set quizzes, worksheets and assignments, mark them, and see which topics a class finds hard                                                                                                                   |
| The platform owner | Manage people, syllabi, questions, news sources, AI models and their budget, and read an activity log                                                                                                                                                      |

|                                                                                                     |                                                                                                        |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| ![Two questions of the paper Mathematics-IA with their answers and formulas](docs/images/paper.jpg) | ![The page Important questions, with a search and a choice of universities](docs/images/questions.jpg) |
| Questions with answers, sorted by marks                                                             | Six universities have syllabi so far                                                                   |

## In numbers

Counted in the live database on 30 December 2026. The page [Universities](https://shikkhasetu-learn.vercel.app/universities) always shows the current state.

| What                                                   | Number |
| ------------------------------------------------------ | ------ |
| Universities of West Bengal listed                     | 62     |
| Courses listed                                         | 1,964  |
| Courses with a syllabus, at 6 universities             | 148    |
| Papers in these syllabi                                | 4,902  |
| Important questions, which cover 4,842 of these papers | 5,253  |

The six are MAKAUT (36 B.Tech streams), Bankura University, the University of Calcutta, the University of Kalyani, West Bengal State University and the West Bengal University of Health Sciences. Every syllabus links to the official document it comes from. The rest follow group by group: see the [coverage](docs/WEST_BENGAL_ACADEMIC_COVERAGE.md).

## What you should know first

- **The important questions are not past papers and no prediction of an exam.** They were written with the help of AI from the published syllabi, and no teacher has checked them yet.
- **No syllabus has been compared with its document by a second person yet.** The website marks each one as not verified.
- **AI answers can be wrong.** The tutor says when it has no document to rely on.
- The AI runs on a free plan, which is enough for about 200 to 300 answers a day for everybody together.
- Students must be 18 or over. Menus are in English. The answers of the tutor come in all three languages.

## How it works

```mermaid
flowchart LR
  you([Student or teacher]) --> site["Website<br/>React, on Vercel"]
  site --> auth["Login<br/>Supabase Auth"]
  site --> db[("Database<br/>Postgres with access rules")]
  site --> fn["Server functions<br/>Supabase Edge Functions"]
  fn --> db
  fn --> control["Limits, budget<br/>and choice of model"]
  control --> ai["AI service<br/>Groq"]
```

- **The database is the rulebook.** Who may see or change something is decided in Postgres with Row Level Security, not by hiding buttons.
- **Only the server functions know the AI key.** They check the login, the limits and the budget before each question.
- **Public pages are finished HTML.** They appear before any script has run, and search engines can read them.

More in the [architecture](docs/ARCHITECTURE.md) and in [from question to answer](docs/AI_ENGINE.md).

| Part      | Built with                                                          |
| --------- | ------------------------------------------------------------------- |
| Website   | React 19, TypeScript, Vite, Tailwind CSS, React Query, GSAP, KaTeX  |
| Backend   | Supabase: Postgres, Auth, Storage, Edge Functions                   |
| AI        | Open models at Groq. Another provider can be chosen in the settings |
| Tests     | Vitest, a real Postgres inside the test (PGlite), Playwright, axe   |
| Published | Vercel, with checks by GitHub Actions                               |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.18 or newer. No account and no key is needed.

```powershell
git clone https://github.com/Ayush280807/Shikkhasetu.git
cd Shikkhasetu
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. You see the public pages. Without a database there is no login and there are no papers. To connect your own, copy `.env.example` to `.env.local` and follow the [deployment guide](docs/DEPLOYMENT_GUIDE.md).

| Command                 | What it does                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm test`              | Tests of the pages, the database rules and the server functions                                                                                  |
| `npm run test:journeys` | Uses the whole product in Google Chrome as a student, a teacher and an administrator, with a database on your computer and a stand-in for the AI |
| `npm run build`         | The finished website in `dist/`                                                                                                                  |

All other commands are in the [developer handbook](docs/DEVELOPER_HANDBOOK.md).

## Where things are

| Folder                 | What is in it                                                        |
| ---------------------- | -------------------------------------------------------------------- |
| `src/`                 | The website. Each part of the product has a folder in `src/features` |
| `supabase/migrations/` | The database: tables, access rules, and all syllabi and questions    |
| `supabase/functions/`  | The server functions: tutor, marking, documents, voice, news, jobs   |
| `content/`             | The syllabi and questions as plain text, with their sources          |
| `tests/`               | Tests of the database, the AI, whole user journeys and load          |
| `scripts/`             | Tools: build, backup, search for secrets, browser check              |
| `docs/`                | The guides below                                                     |

## Security

Private data is protected by access rules in the database, passwords are stored only as salted hashes, and the team needs two-step verification. Every change is searched for keys, weak packages and insecure patterns. What was tested and what is still open is in the [security report](docs/SECURITY_REPORT.md).

**Found a weakness?** Please do not open a public issue. [SECURITY.md](SECURITY.md) says how to report it privately.

## Documentation

**Start here:** [Project overview](docs/PROJECT_OVERVIEW.md) · [Project status](docs/PROJECT_STATUS.md) · [Changelog](CHANGELOG.md)

<details>
<summary><b>All guides</b></summary>

| Read this                                                  | To learn                                                  |
| ---------------------------------------------------------- | --------------------------------------------------------- |
| [Developer handbook](docs/DEVELOPER_HANDBOOK.md)           | Every command, and where to change things                 |
| [Deployment guide](docs/DEPLOYMENT_GUIDE.md)               | How to put it online, step by step                        |
| [Architecture](docs/ARCHITECTURE.md)                       | How the parts fit together, and why                       |
| [Frontend guide](docs/FRONTEND_GUIDE.md)                   | Pages, data loading and design system                     |
| [Backend guide](docs/BACKEND_GUIDE.md)                     | Functions and secrets                                     |
| [Database guide](docs/DATABASE_GUIDE.md)                   | Tables, rules and changes                                 |
| [AI engine](docs/AI_ENGINE.md)                             | From question to answer, models and costs                 |
| [Knowledge base](docs/RAG_AND_KNOWLEDGE_BASE.md)           | How documents are searched and cited                      |
| [Adding documents and datasets](docs/DATASET_INGESTION.md) | Permission, upload, review                                |
| [Languages](docs/MULTILINGUAL_SYSTEM.md)                   | How the answer language is chosen                         |
| [Learning memory](docs/MEMORY_SYSTEM.md)                   | What is remembered, and the student's control             |
| [Coverage](docs/WEST_BENGAL_ACADEMIC_COVERAGE.md)          | Which universities have what                              |
| [Syllabus for each batch](docs/CURRICULUM_VERSIONING.md)   | How a student's syllabus is chosen                        |
| [Question papers](docs/PYQ_ANALYSIS_SYSTEM.md)             | How old papers are read and compared                      |
| [University news](docs/UNIVERSITY_NEWS_SYSTEM.md)          | Sources, reviews, notifications                           |
| [Voice](docs/VOICE_INTERACTION.md)                         | Speaking and listening                                    |
| [Owner's guide](docs/OWNER_ADMIN_PANEL.md)                 | Running the platform                                      |
| [Security guide](docs/SECURITY_GUIDE.md)                   | Who can see what, and protections                         |
| [Security report](docs/SECURITY_REPORT.md)                 | Version 0.16: what was found, fixed and is still open     |
| [Security review](docs/SECURITY_REVIEW.md)                 | Version 0.12                                              |
| [Security audit](docs/SECURITY_AUDIT.md)                   | The first audit                                           |
| [When something goes wrong](docs/INCIDENT_RESPONSE.md)     | Leaked keys, stolen accounts, visible data                |
| [Backup and recovery](docs/BACKUP_AND_RECOVERY.md)         | Saving the database, and bringing it back                 |
| [Testing report](docs/TESTING_REPORT.md)                   | What was tested, with real results                        |
| [Load testing](docs/LOAD_TESTING.md)                       | What was measured, and how to test a staging project      |
| [Scalability plan](docs/SCALABILITY_PLAN.md)               | Limits and next steps                                     |
| [Release report](docs/RELEASE_REPORT.md)                   | Everything that changed in version 0.11, and what is open |
| [Third-party tools](docs/THIRD_PARTY.md)                   | Tools and typefaces from others, with their licences      |

</details>

## Help and corrections

Found a wrong answer or a mistake in a syllabus? Open an [issue](https://github.com/Ayush280807/Shikkhasetu/issues) with the link of the page and, if you can, the official source. Teachers who want to check questions of their subject are especially welcome: use the [contact page](https://shikkhasetu-learn.vercel.app/contact).

## Who makes it, and may I use the code?

ShikkhaSetu is made by [Ayush Shaw](https://github.com/Ayush280807). It is an independent student project and is not affiliated with MAKAUT or any other university. The syllabi belong to their universities.

No licence has been chosen for the code yet, so please ask before you reuse it. Tools and typefaces from others keep [their own licences](docs/THIRD_PARTY.md).
