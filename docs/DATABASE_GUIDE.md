# Database guide

The database is defined by the files in `supabase/migrations/`, applied in order. Files that the live database already has are never changed. A correction is a new file.

| File                                    | Contents                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `20261223000100_identity`               | Profiles, roles, teacher applications, preferences, activity log                                                          |
| `…000200_academic`                      | Universities to topics, enrolments, documents, chunks, knowledge search                                                   |
| `…000300_learning`                      | Conversations, progress, questions, quizzes, classes, assignments, reports                                                |
| `…000400_actions`                       | Functions for quizzes, marking, classes, reports and the dashboard                                                        |
| `…000500_ai_control`                    | AI models, limits, budget, usage records, storage rules, suspended accounts                                               |
| `…000550_services`                      | Functions that only the backend may call                                                                                  |
| `…000600_pilot_syllabus`                | The MAKAUT pilot syllabus (unverified) and 18 draft questions                                                             |
| `…000700_two_step`                      | Two-step verification, enforced for every access rule                                                                     |
| `…000750_ai_providers`                  | Backup, picture and search models, and the Groq and OpenAI settings                                                       |
| `…000800_important_questions`           | Tables, access rules and functions for important questions                                                                |
| `…000900_curriculum_and_questions`      | 36 programmes, 2,490 papers and 3,879 questions. Written by `scripts/build-content.mjs`                                   |
| `…001000_hardening`                     | Class tests, limits for ordinary actions and for all changes of a person together, file names                             |
| `…001100_admin_panel`                   | Switches for the whole site, limits for one person, accounts, figures and system state for administrators                 |
| `…001200_always_an_answer`              | Several models behind each other, answers from the library when no model is free, running total of the costs              |
| `…001300_staff_roles`                   | The roles `reviewer` and `owner`                                                                                          |
| `…001400_owner`                         | One owner from the server's settings, rights of reviewers, a log that nobody can change                                   |
| `…001450_owner_settings`                | Maintenance, closing single parts, languages, notifications, limits for question papers                                   |
| `…001500_record_states`                 | The states of a record: imported, unverified, verified, approved, archived                                                |
| `…001600_west_bengal`                   | Sources and reviews for all academic records, a syllabus for each batch, own subjects, coverage                           |
| `…001700_imports`                       | Imports from CSV and JSON files, with a trial and a way back                                                              |
| `…001800_west_bengal_records`           | 62 universities, their colleges and courses. Written by `scripts/build-institutions.mjs`                                  |
| `…001900_question_papers`               | Previous question papers, their questions, and work in the background                                                     |
| `20261224000100_university_news`        | Sources, notices, reviews, notifications, the timer                                                                       |
| `…000200_news_sources`                  | The addresses of the notice pages                                                                                         |
| `…000300_voice`                         | Speech models, agreement to voice input                                                                                   |
| `…000400_owner_overview`                | Statistics, jobs, security page, searching the log, exports                                                               |
| `…000500_speed`                         | Rules that ask once instead of once for each record                                                                       |
| `…000600_papers_of_every_university`    | Units and topics for visitors, papers with their university, the functions that load syllabi                              |
| `…000700_questions_for_more_subjects`   | 1,005 questions for subjects outside engineering. This file and the next three are written by `scripts/build-syllabi.mjs` |
| `…000800_syllabi_calcutta`              | 29 courses of the University of Calcutta                                                                                  |
| `…000900_syllabi_kalyani`               | 17 courses of the University of Kalyani                                                                                   |
| `…001000_syllabi_west_bengal_state`     | 27 courses of West Bengal State University                                                                                |
| `20261225000000_courses_by_year`        | Courses that count in years, and the length of a course from its document                                                 |
| `…000050_bengali_question_words`        | The library search ignores the small words of Bengali questions                                                           |
| `…000100_questions_for_health_and_more` | 369 questions. This file and the next two are written by `scripts/build-syllabi.mjs`                                      |
| `…000200_syllabi_bankura`               | 32 courses of Bankura University                                                                                          |
| `…000300_syllabi_health_sciences`       | 7 courses of the University of Health Sciences                                                                            |

## Main tables

- **People:** `profiles`, `user_roles`, `teacher_profiles`, `learning_preferences`, `student_enrolments`, `student_subjects`
- **Curriculum:** `universities` > `programmes` > `syllabus_versions` > `subjects` > `units` > `topics`; `institutions` (colleges), `institution_programmes` (which college offers what), `curriculum_transitions` (official rules for a change), `imports` > `import_rows`
- **Knowledge:** `academic_resources` (one document) > `document_pages`, `document_chunks`; `ingestion_jobs`
- **Learning:** `learning_sessions` > `messages`, `learning_summaries`; `topic_progress`; `uploads`
- **Assessment:** `questions`, `question_answers` (kept apart so students cannot read them), `quizzes`, `quiz_questions`, `quiz_attempts`, `attempt_answers`
- **Important questions:** `question_sets` > `important_questions`; `subject_question_sets` joins sets to papers; `exam_answers` keeps full answers written by the AI
- **Question papers:** `past_papers` > `past_paper_pages`, `past_questions`; `question_marks` (saved, finished)
- **News:** `news_sources` > `source_checks`, `news_links`; `news_items`, `news_marks`, `university_follows`, `notifications`, `notification_preferences`
- **Classes:** `classes`, `class_members`, `class_announcements`, `class_resources`, `assignments`, `assignment_submissions`
- **Control:** `ai_models`, `ai_limits`, `ai_allowances` (one person's own limit), `ai_requests`, `platform_settings`, `content_reports`, `activity_logs`, `background_jobs`, `job_runs`
- **Not reachable from outside** (schema `private`): `action_counts` (how often each person did something), `ai_spending` (costs of each month), `ai_rests` (models that need a pause), `owner_config`, `backend` (the server's address for the timer)

## Rules worth knowing

- Every table has Row Level Security. A new table without a policy is closed to everyone.
- The syllabus version follows from the **year in which the batch started**, not from today's date. See [curriculum versions](CURRICULUM_VERSIONING.md).
- Editing a syllabus, subject, unit, topic, university, college or course removes its "verified" mark automatically. Verifying needs an official address.
- What students write down for themselves (own subjects, own papers, own questions) belongs to one person. Administrators do not see it either.
- Changing an important question removes the "checked" mark of its set, and deletes its saved full answers.
- Visitors can read universities, colleges, courses, syllabus versions, subjects, important questions and the public settings. Nothing else is open to them, and they cannot see who checked something.
- An account with an authenticator app counts as signed out until the code was entered. The roles of the team give no access without one.
- The owner's role follows the server's setting `OWNER_ADMIN_EMAIL`. No function on the website can give it.
- Editing the text of a document chunk removes it from search until it has been processed and approved again.
- The questions of a class test can be read only after the student has started, and hints only after the test was handed in.
- Limits give the error `PT429`: 300 changes a minute for one person, and smaller ones for single actions.
- A question cannot be deleted while a quiz uses it. A syllabus cannot be deleted while students are enrolled in it.
- Deleting a user deletes everything that belongs to them. AI usage rows and shared papers stay, without the user. The activity log stays.
- Days and months in limits, budgets and reports follow Indian time.

## Fast rules

Row Level Security runs for every record that a request looks at. So a rule must not call a function for each record. Write `class_id in (select private.classes_taught())` and not `private.teaches(class_id)`. Every reference to another table needs an index. `tests/database/speed.test.ts` checks both.

## Change the database

1. Add a new file in `supabase/migrations/` with a later timestamp in its name. Never edit one that is live.
2. Enable RLS and add policies for any new table, including `Active accounts only`. Grant `execute` on new functions explicitly: nothing is granted by default.
3. Add the table and the function to `tests/database/isolation.test.ts`. It fails until somebody has written down who may use them. Then run `npm test`.
4. Apply it to staging, then production, with `npx supabase db push`.
