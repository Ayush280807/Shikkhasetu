# Project status

**Updated:** 23 December 2026, version 0.11.0

**Version 0.11 is finished and tested, but not published yet.** It waits for the owner's decision. The live site still shows version 0.10. What changed is in the [release report](RELEASE_REPORT.md).

The website is live at https://shikkhasetu-learn.vercel.app and connected to its database. **Anyone can read the important questions of all 36 MAKAUT B.Tech streams.** Log-in works. Two things still keep students out: the **email sender** (new students need a confirmation email) and the **AI key** (without it the tutor says that it is not connected). Both are free, and only the owner can add them.

## Completed and tested

"Tested" means with the project's test server and a stand-in for the AI. What was also checked on the live site is in [TESTING_REPORT](TESTING_REPORT.md).

- **Important questions:** 3,879 questions for 2,490 papers in 36 streams, by admission year and semester, with 1, 5 and 15 marks as in the end-semester paper. Search, print, points for a good answer, a full answer by the AI, and reports. Administrators can correct them and mark them as checked
- **Public site:** landing page with sample lesson, About, Features, Contact, Privacy, Terms. All public pages are finished HTML with descriptions for search engines
- **Accounts:** registration, log-in, two-step verification, password rules and leaked-password check, page guards, roles, separate setup for students and teachers, suspended accounts
- **Student:** dashboard, tutor with four modes, Snap & Learn, practice, timed tests, results, progress, history, subjects, classes, assignments, reports, settings, data export, account deletion
- **Teacher:** application, classes, join codes, assignments, questions with AI drafts, quizzes, printable worksheets, submissions, feedback, corrected marks, class performance, resources, announcements
- **Administrator:** overview with figures and system state, switches for the AI, registration and teacher applications, a page for every person (roles, own AI limit, suspension, log-out everywhere, help with lost access, deletion), teacher approval, all classes, academic structure, documents, important questions, question bank with CSV import, AI service and models with a test button, limits and budget, usage, content reports, activity log with export, notice
- **AI engine:** Groq or OpenAI, a backup model, limits, budget, streaming, document search with citations, three languages, optional memory
- **Database:** Row Level Security on every table, and limits for ordinary actions
- **Design:** dark and light theme, own layout for phones, search with Ctrl+K

## Blocked: needs an account, key or decision

| #   | What                                   | Who and where                                                                                      | Cost   |
| --- | -------------------------------------- | -------------------------------------------------------------------------------------------------- | ------ |
| 1   | **Email sender**                       | Owner, in Supabase. Deployment guide, step 3                                                       | Free   |
| 2   | **Groq key**                           | Owner, in Supabase. Step 4                                                                         | Free   |
| 3   | **Two-step verification of the owner** | The account is administrator. The admin area opens after switching this on in Settings and privacy | -      |
| 4   | **Checking the important questions**   | Teachers of each stream. Until then every paper shows that nobody has checked it                   | -      |
| 5   | **Syllabus verification**              | A person compares each version with the official source                                            | -      |
| 6   | **Google sign-in** (optional)          | Owner, in Google Cloud. Step 3                                                                     | Free   |
| 7   | **Bengali and Hindi review**           | Fluent readers check the website's text and real answers                                           | -      |
| 8   | **Legal review** of privacy and terms  | A qualified person                                                                                 | Varies |
| 9   | **Staging project and load test**      | A second Supabase project                                                                          | Free   |

## Known issues and limits

- **The important questions are not past papers**, and nobody can know the exam. They were written with AI help from the names of the papers in MAKAUT's course lists. About 650 calculated answers were worked out again by a script. All other facts still need a teacher.
- **Real AI quality is unknown.** Speed, marking accuracy, reading handwriting, and Bengali and Hindi quality have never been measured with a real model.
- **The free AI plan is small:** about 100 answers a day from each model, shared by everyone. See [AI_ENGINE](AI_ENGINE.md).
- **The free document search understands English only.**
- **Unit-by-unit syllabus text** exists for three CSE (AI & ML) subjects only. For other papers the tutor knows the name and the topics of the important questions.
- **Students admitted in 2026** find only the papers of their first year, because the later years have not been added.
- **Autonomous colleges** can have their own course structure. The lists follow MAKAUT's.
- **Emails, password reset by email and Google sign-in** have not been tested from start to finish, because they need the steps above.
- **No syllabus is verified.** Official pages write some codes and names differently. The differences are noted in the admin area.
- **The 18 starting practice questions** are AI-written drafts. Students cannot see them until a person approves them, so practice from the bank starts empty. Practice written by the AI needs the key.
- **No documents are loaded**, so the tutor cannot cite anything yet.
- Menus are in English only.
- Documents are processed only while an administrator keeps the page open.
- Search engines see corrected papers only after the next deployment, because the finished pages are made during the build.
- The free Supabase plan pauses after a week without use and has no backups.
- Vercel's free Hobby plan is only for personal, non-commercial use.

## Next actions

1. Turn on two-step verification, then open the admin area.
2. Add the email sender and the Groq key, then test every model in the admin area.
3. Ask real questions in three languages and adjust.
4. Ask teachers to check the most used question sets, starting with your own stream.
5. Add documents, create staging and run the load test.
6. Invite a small group of students.
