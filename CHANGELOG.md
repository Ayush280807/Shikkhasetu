# Changelog

## 0.16.1 - 2026-12-30

- **The picture that appears when somebody shares a link** shows the new look, and no longer names only MAKAUT.
- The page Features names the right number of universities with important questions: MAKAUT and five more.
- The README explains the project to people who see it for the first time, with pictures, numbers and a diagram.

## 0.16.0 - 2026-12-29

A new look with moving pictures, and a complete security check.

**Look**

- **Every page in the style of a poster of Kolkata**, with its own colours, letters and painted scenes: the bridge, the tram, the taxi, the book stalls of College Street.
- **The home page is a drive over the bridge** from evening to morning, moved by scrolling.
- Sections, lists and numbers arrive with a short movement. Devices that ask for less movement show complete, still pages.

**Security**

- **A login that was ended stops working at once.** Before, a copied pass still opened the person's own records for up to an hour.
- **Forgotten logins end by themselves:** after 30 days without use, and in the team after 12 hours. In the browser, the team is logged out after 30 minutes without activity.
- **An email** tells people when the password, the address or the second step of their account changes. The activity log notes it too.
- **Admin > Security** shows what happened to accounts in the last seven days, and the activity log shows who reached a limit.
- **Backups:** `npm run backup` saves the live database in an encrypted file, and proves that it can be restored.
- **Direct connections to the database** are closed and need encryption.
- **GitHub** looks for insecure code and weak packages on every change. Packages may not run programs while they are installed.
- Other websites can no longer read the files of the website with a script.
- New guides: [what to do when something goes wrong](docs/INCIDENT_RESPONSE.md), [backup and recovery](docs/BACKUP_AND_RECOVERY.md), and the [security report](docs/SECURITY_REPORT.md).
- Six of our packages, and what they need themselves, were updated to their newest small version.

## 0.15.1 - 2026-12-26

The AI for every stream. Only the server functions changed.

- **Every field of study:** the tutor is told what a good answer looks like in science, engineering, law, commerce, health, languages and social science, and never to make up a section, a case or a quotation.
- **Study questions about medicine and law** are answered as study questions, without advice to see a professional.
- Fixed: full answers to important questions were written for B.Tech examinations, whatever the course. None had been saved.
- Fixed: when a model ended without writing a word, the student saw an error. Now the next model answers.
- Fixed: many notes together with a long question in Bengali or Hindi could be refused as too long.

## 0.15.0 - 2026-12-26

A clearer, friendlier design, and more protection on shared computers.

- **Log-in and registration:** a new page with the Vidyasagar Setu at night. The password rules are ticked off while typing, and the page says when Caps Lock is on.
- **Shared computers:** without "Keep me logged in", the login ends with the browser tab or after 20 minutes without activity.
- **Dashboard:** the question box first, four coloured ways to start, one next step, and a card for each subject.
- **Menu** in three groups: Learn, Exams and Keep track.
- **Colours and text size:** the colours follow the device, or can be chosen. The text can be made larger on every page.
- **Settings** show how the account is protected, with links to each part.
- **Control panel:** key figures and the state of the system first. People who are waiting stand before content to check.
- **Adding question papers:** each file appears as soon as it is open, and the page says which one it is opening.
- Fixed: shadows stayed black in the light colours.

## 0.14.0 - 2026-12-25

Bankura University and the University of Health Sciences.

- **Bankura University:** 32 four-year courses with 708 major papers, 649 of them with units and topics.
- **University of Health Sciences:** seven courses, listed in full: physiotherapy, operation theatre, critical care, perfusion, physician assistant, medical microbiology and hospital administration.
- **Courses that count in years:** the pages say "Year 2" where a course has no semesters.
- **369 new questions** in 44 sets, mostly for health sciences, geology, forestry, music and social work, and two sets in Bengali.
- **The tutor's search** ignores the small words of Bengali questions, so that a question finds its topic and not every entry with the word "what".
- Nothing of this has been checked by a teacher yet, and the pages say so. The records of the other universities have not changed.

## 0.13.0 - 2026-12-24

Syllabi for the first universities besides MAKAUT.

- **Honours courses of three universities:** the University of Calcutta, the University of Kalyani and West Bengal State University. 73 courses with 1,560 major papers, read from the documents that the universities have published. Each syllabus links to its document.
- **Units and topics** of a paper stand on its page, for everyone. The tutor knows them too.
- **1,005 new questions** for arts, science, commerce and management. They are sorted into short, medium and long, because each university has its own marks.
- **Examination patterns** for nine courses, where the document prints one pattern for all major papers.
- **Choosing a university** on the page of the important questions. Someone who is signed in sees their own first.
- Nothing of this has been checked by a teacher yet, and the pages say so. MAKAUT's records have not changed.

## 0.12.0 - 2026-12-24

For every university of West Bengal.

- **Universities:** 62 universities with their colleges and courses from the official registers. Only MAKAUT has syllabi so far. Every record names its source and shows whether somebody has checked it.
- **A syllabus for each batch:** it follows from the year in which the batch started. A newer syllabus never moves a student by itself. Students of other universities write down their own subjects.
- **The tutor answers general questions too.** Several models stand behind each other. When none can answer, the student gets fitting entries from the question library, with an honest sentence about why.
- **Question papers:** students add old papers, and the website counts what was repeated. Mock papers and practice from real questions. Private, and shared only on request.
- **University news:** notices from approved official pages, reviewed by people, with notifications inside the website.
- **Voice:** speaking a question and listening to an answer. Voice input is switched off until it has been tested with the real service.
- **Owner:** one owner from the server's settings, the reviewer role, maintenance, switches for single parts, a security page, background work, and a log that nobody can change.
- **Imports** of academic records with a trial and a way back, and exports.
- **Security and speed:** limits for all requests of a person together, a search for secrets on every push, 53 new isolation tests, faster access rules, and a load test for a staging project. See the [security review](docs/SECURITY_REVIEW.md) and [load testing](docs/LOAD_TESTING.md).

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
