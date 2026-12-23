# Changelog

## 0.11.0 - 2026-12-23

Safer, faster, and with a new design. Details are in the [release report](docs/RELEASE_REPORT.md).

- **Security:** 13 weaknesses found and closed, see the [security audit](docs/SECURITY_AUDIT.md). The most important one: answers of a class test could be seen by practising it first.
- **Admin area:** a page for every person with roles, own AI limit, suspension, logging out everywhere and deletion. Switches that pause the AI, new accounts or teacher applications. Figures over time, state of the system, all classes, activity log with filters and export.
- **Design:** "a study desk at night" with a light theme, a menu for phones, and search with Ctrl+K.
- **Speed:** public pages are finished during the build and appear before any script has run.
- **Search engines:** own title, description, main address and preview picture for every paper, a sitemap and a real "not found" page.
- **Limits** for ordinary actions, such as wrong class codes, new conversations and pictures.
- Fixed: more than 25 bugs, for example a timer that followed the device's clock, lost questions in the tutor, forgotten filters, and links that sent visitors to the log-in page.
- Charts no longer need an extra library.

## 0.10.0 - 2026-12-23

Connected to its database, with important questions for every stream.

- Important questions for 36 MAKAUT B.Tech streams: 2,490 papers and 3,879 questions with 1, 5 and 15 marks. Open to everyone, with search, printing and the points a good answer needs. Not checked by teachers yet.
- Full answers to 5-mark and 15-mark questions, written by the AI in three languages and saved for everyone.
- Admin pages to correct important questions, choose their papers and mark them as checked.
- Supabase is connected: accounts and log-in work on the live site.
- Two-step verification, required for administrators. Stronger password rules and a check for leaked passwords.
- Groq's free plan as the AI service, with a backup model, and OpenAI as a one-button change. A test button for every model. The key still has to be added.
- Students of every stream can register, and the dashboard and progress pages work for papers without a unit list.
- The question bank lists the subjects that have drafts to check.
- Fixed: the website named the wrong time for the daily limit. It starts again at midnight, Indian time.

## 0.9.0 - 2026-12-23

The complete product, built and tested, but not yet connected to a live database or AI key.

- Accounts with email or Google, password reset, roles, and a separate setup for students and teachers.
- Student area: AI tutor with four modes, Snap & Learn, practice, timed tests, results, progress, history, subjects, classes, settings with data export and account deletion.
- Teacher area: classes, assignments, question writing with AI drafts, quizzes, printable worksheets, submissions, marking, class performance.
- Admin area: users, teacher approval, academic structure, documents, question bank with CSV import, AI settings and budget, usage, reports, activity log, notice.
- AI engine with limits, a monthly budget, streaming, document search with citations, three languages and optional memory.
- Database with Row Level Security on every table.
- MAKAUT pilot syllabus (not verified) and 18 draft questions (not reviewed).
- About, Features, Contact, Privacy and Terms pages. The roadmap page was replaced by Features.
- Database, access-rule, AI and full browser journey tests, and documentation for every part.

## 0.1.0 - 2026-12-22

Phase 1: foundation.

- React, TypeScript, Vite and Tailwind project with linting, formatting and CI.
- Design system using the ShikkhaSetu brand colours, with Bengali and Hindi fonts.
- Responsive landing page with a working binary search lesson in three languages (pre-written, no AI).
- Roadmap page, "page not found" page and error recovery page.
- Unit, component and real-browser tests, including accessibility checks.
- Vercel configuration with security headers. First deployed on 2026-12-23.
