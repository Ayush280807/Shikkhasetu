# Project status

**Updated:** 23 December 2026
**Now:** Phase 1 is built, tested and live at https://shikkhasetu-learn.vercel.app, and waiting for review. Phase 2 must not start without approval.

## Works today

- Landing page with a sample binary search lesson in Bengali, Hindi and English (pre-written, no AI)
- Roadmap page, "page not found" page and error recovery page
- Design system, automated tests and CI configuration

## Doesn't exist yet

Sign-in, database, dashboards, AI tutor, document search, learning memory, uploads, quizzes, teacher tools and admin panel.

## Phases

| Phase | Scope                                                      | Status          |
| ----- | ---------------------------------------------------------- | --------------- |
| 1     | Foundation, design system, landing page                    | Awaiting review |
| 2     | Supabase, Google sign-in, roles                            | Not started     |
| 3     | Student and teacher dashboards                             | Not started     |
| 4     | AI engine, languages, **rate limits, budgets, usage logs** | Not started     |
| 5     | Document search, **basic document approval**               | Not started     |
| 6     | Learning memory, remaining AI controls                     | Not started     |
| 7     | Snap & Learn                                               | Not started     |
| 8     | Practice and assessment                                    | Not started     |
| 9     | Teacher tools                                              | Not started     |
| 10    | Admin panel                                                | Not started     |
| 11    | Security, performance, load testing                        | Not started     |
| 12    | Deployment and final documentation                         | Not started     |

Bold items were moved earlier, as approved on 22 December 2026.

## Open items

1. **The syllabus for 2025 admission is not verified.** Documents found so far:
   - AI & ML course structure and Semester IV syllabus, both marked 2020-21, on makautexam.net. Subject codes are written differently between the two.
   - Newer files on the same site with "AllSem23" (AI) and "AllSem25" (CSIT) in their names. A search summary describes the CSIT one as a draft effective from 2025-26. Neither has been read yet.
   - Autonomous colleges can publish their own syllabus, so the college matters as well as the year.

   Needed before Phase 5: the student's college, exact branch name and the syllabus their college gave them.

2. **Bengali and Hindi sample text** needs review by fluent readers.
3. **Automatic deployment is not connected.** Pushing to GitHub does not update the live site yet. See the deployment guide.
4. **Node.js** 22.22.2 or newer would allow React Router 8 and the latest jsdom. Not urgent.

## Documents to be written with their phase

DATABASE_GUIDE, BACKEND_GUIDE and SECURITY_GUIDE (Phase 2), AI_ENGINE and MULTILINGUAL_SYSTEM (Phase 4), RAG_AND_KNOWLEDGE_BASE (Phase 5), MEMORY_SYSTEM (Phase 6), LOAD_TESTING_REPORT (Phase 11).
