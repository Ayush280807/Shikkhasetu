# Project status

**Updated:** 23 December 2026, version 0.9.0

The complete product is built and tested on the development PC. **It is not usable by students yet**, because no database, sign-in service or AI key is connected. Version 0.9 is live at https://shikkhasetu-learn.vercel.app, where the public pages and sample lesson work and registration says that accounts are not open yet.

## Completed and tested

"Tested" means with the project's test server and a stand-in for the AI. See [TESTING_REPORT](TESTING_REPORT.md).

- **Public site:** landing page with sample lesson, About, Features, Contact, Privacy, Terms, and an honest "accounts are not open yet" state
- **Accounts:** registration, log-in, log-out, page guards, roles, separate setup for students and teachers, suspended accounts
- **Student:** dashboard, tutor with four modes, Snap & Learn, practice, timed tests, results, progress, history, subjects, classes, assignments, reports, settings, data export, account deletion
- **Teacher:** application, classes, join codes, assignments, questions with AI drafts, quizzes, printable worksheets, submissions, feedback, corrected marks, class performance, resources, announcements
- **Administrator:** overview, users, teacher approval, academic structure, documents, question bank with CSV import, AI models, limits and budget, usage, content reports, activity log, notice
- **AI engine:** limits, budget, model choice, streaming, document search with citations, three languages, optional memory
- **Database:** Row Level Security on every table

## Blocked: needs an account, key or decision

| #   | What                                    | Who and where                                                             | Cost                                   |
| --- | --------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------- |
| 1   | **Supabase project**                    | Owner signs in at supabase.com. Then steps 1 to 3 of the deployment guide | Free for the pilot                     |
| 2   | **OpenAI key** with a spending limit    | Owner, in the OpenAI dashboard and Supabase secrets. Step 4               | Paid by use. Our budget is $10 a month |
| 3   | **Website settings and Git connection** | Owner, in Vercel. Step 5                                                  | Free                                   |
| 4   | **Google sign-in** (optional)           | Owner, in Google Cloud. Step 3                                            | Free                                   |
| 5   | **Email sender** for many sign-ups      | Owner chooses a service. Supabase's own sender is only for testing        | Often free at a small scale            |
| 6   | **Syllabus verification**               | A person compares it with the official source                             | -                                      |
| 7   | **Bengali and Hindi review**            | Fluent readers check the website's text and real answers                  | -                                      |
| 8   | **Legal review** of privacy and terms   | A qualified person                                                        | Varies                                 |
| 9   | **Staging project and load test**       | A second Supabase project                                                 | Free                                   |

## Known issues and limits

- **Real AI quality is unknown.** Speed, cost, marking accuracy, reading handwriting, and Bengali and Hindi quality have never been measured with a real model.
- **Email messages, password reset by email and Google sign-in** have not been tested end to end, because they need a live Supabase project.
- **The pilot syllabus is not verified.** Official pages write some subject codes and names differently. The differences are noted in the admin area.
- **The 18 starting questions** are AI-written drafts. Students cannot see them until a person approves them, so practice from the bank starts empty.
- **No documents are loaded**, so the tutor cannot cite anything yet.
- Menus are in English only.
- Documents are processed only while an administrator keeps the page open.
- The similarity limit for search (0.3) has not been tuned with real documents.
- Students admitted in 2026 or later cannot join, because their syllabus has not been added.
- The free Supabase plan pauses after a week without use and has no backups.
- Vercel's free Hobby plan is only for personal, non-commercial use.

## Next actions

1. Create the Supabase project and apply the migrations and functions.
2. Add the OpenAI key and the website settings, redeploy, and make the first administrator.
3. Test real questions in three languages and adjust.
4. Verify the syllabus, approve questions and add documents.
5. Create staging and run the load test.
6. Invite a small group of students.
