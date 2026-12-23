# Database guide

The database is defined by the files in `supabase/migrations/`, applied in order.

| File                               | Contents                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `…000100_identity`                 | Profiles, roles, teacher applications, preferences, activity log                                          |
| `…000200_academic`                 | Universities to topics, enrolments, documents, chunks, knowledge search                                   |
| `…000300_learning`                 | Conversations, progress, questions, quizzes, classes, assignments, reports                                |
| `…000400_actions`                  | Functions for quizzes, marking, classes, reports and the dashboard                                        |
| `…000500_ai_control`               | AI models, limits, budget, usage records, storage rules, suspended accounts                               |
| `…000550_services`                 | Functions that only the backend may call                                                                  |
| `…000600_pilot_syllabus`           | The MAKAUT pilot syllabus (unverified) and 18 draft questions                                             |
| `…000700_two_step`                 | Two-step verification, enforced for every access rule                                                     |
| `…000750_ai_providers`             | Backup, picture and search models, and the Groq and OpenAI settings                                       |
| `…000800_important_questions`      | Tables, access rules and functions for important questions                                                |
| `…000900_curriculum_and_questions` | 36 programmes, 2,490 papers and 3,879 questions. Written by `scripts/build-content.mjs`                   |
| `…001000_hardening`                | Fixes from the [security audit](SECURITY_AUDIT.md): class tests, limits for ordinary actions, file names  |
| `…001100_admin_panel`              | Switches for the whole site, limits for one person, accounts, figures and system state for administrators |

## Main tables

- **People:** `profiles`, `user_roles`, `teacher_profiles`, `learning_preferences`, `student_enrolments`, `student_subjects`
- **Curriculum:** `universities` > `programmes` > `syllabus_versions` > `subjects` > `units` > `topics`, plus `institutions`
- **Knowledge:** `academic_resources` (one document) > `document_pages`, `document_chunks`; `ingestion_jobs`
- **Learning:** `learning_sessions` > `messages`, `learning_summaries`; `topic_progress`; `uploads`
- **Assessment:** `questions`, `question_answers` (kept apart so students cannot read them), `quizzes`, `quiz_questions`, `quiz_attempts`, `attempt_answers`
- **Important questions:** `question_sets` > `important_questions`; `subject_question_sets` joins sets to papers; `exam_answers` keeps full answers written by the AI
- **Classes:** `classes`, `class_members`, `class_announcements`, `class_resources`, `assignments`, `assignment_submissions`
- **Control:** `ai_models`, `ai_limits`, `ai_allowances` (one person's own limit), `ai_requests`, `platform_settings`, `content_reports`, `activity_logs`
- **Not reachable from outside:** `private.action_counts` counts how often each person did something

## Rules worth knowing

- Every table has Row Level Security. A new table without a policy is closed to everyone.
- The syllabus version is chosen from the **admission year**, not from today's date.
- Editing a syllabus, subject, unit or topic removes its "verified" mark automatically.
- Changing an important question removes the "checked" mark of its set, and deletes its saved full answers.
- Visitors can read universities, programmes, syllabus versions, subjects and important questions. Nothing else is open to them, and they cannot see who checked something.
- An account with an authenticator app counts as signed out until the code was entered. The admin role gives no access without one.
- Editing the text of a document chunk removes it from search until it has been processed and approved again.
- The questions of a class test can be read only after the student has started, and hints only after the test was handed in.
- Ordinary actions have limits too, for example 100 conversations, 60 pictures and 20 reports a day, and 20 class codes an hour. Too many give the error `PT429`.
- A question cannot be deleted while a quiz uses it. A syllabus cannot be deleted while students are enrolled in it.
- Deleting a user deletes everything that belongs to them. AI usage rows stay, without the user.
- Days and months in limits, budgets and reports follow Indian time.

## Change the database

1. Add a new file in `supabase/migrations/` with a later timestamp in its name. After the first deployment, never edit an old one.
2. Enable RLS and add policies for any new table. Grant `execute` on new functions explicitly: nothing is granted by default.
3. Add tests in `tests/database/` for who may and may not use it, then run `npm test`.
4. Apply it to staging, then production, with `npx supabase db push`.
