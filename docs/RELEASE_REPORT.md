# Release report: version 0.11

**Date:** 23 December 2026. Compared with version 0.10, which is commit `194ac64`.

## 1. Summary

The existing website was checked, repaired and redesigned. Nothing was rebuilt from zero, and all content and features are still there.

| Area          | Before                                      | Now                                                              |
| ------------- | ------------------------------------------- | ---------------------------------------------------------------- |
| Security      | 13 weaknesses, one of them serious          | All 13 closed                                                    |
| Administrator | Lists and settings, no switches             | Full control panel: people, roles, content, AI, limits, switches |
| Design        | Light and plain                             | Dark design of its own, with a light theme and a phone layout    |
| Speed         | 52 to 81 of 100 points on a simulated phone | 93 to 100 points, 100 on a computer                              |
| Search        | One empty page for every address            | 1,459 finished pages with title, description and preview picture |
| Tests         | 167 automatic tests, 18 journeys            | 254 automatic tests, 23 journeys                                 |

**Ready for:** visitors, and a first small group of students, as soon as the owner has added the email sender and the AI key.

**Not ready for:** a large public launch. Nobody has measured the AI's real answers, the content has not been checked by teachers, and no independent person has reviewed the security.

## 2. The architecture as it was found

React website on Vercel, Supabase for accounts, database, files and four backend functions, Groq or OpenAI for the AI. The structure is sound and was kept:

- **Good:** access rules inside the database, secrets only in the backend, limits and a budget for the AI, tests against a real Postgres.
- **Weak:** some rules had gaps, ordinary actions had no limits, every page was empty until the scripts had run, and the main script held code that most pages do not need.

## 3 to 6. Security

The [security audit](SECURITY_AUDIT.md) has every finding with place, evidence, impact and solution, and all 30 checks.

- **Found:** 1 high, 6 medium, 6 low. None critical.
- **Fixed:** all 13.
- **Pending:** what needs the live website, a real key or another person. See section 16.
- **Not applicable:** prices, quantities, payments, coupons, template injection, forged requests with cookies, WebSockets.

## 7. Modified files

| Folder                     | Files                                                                                                                                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project                    | `package.json`, `package-lock.json`, `vercel.json`, `index.html`, `eslint.config.js`, `README.md`, `CHANGELOG.md`, `.github/workflows/ci.yml`                                                                        |
| `src/app`, `src`           | All files, `main.tsx`                                                                                                                                                                                                |
| `src/components`           | `QuestionGenerator`, `SubjectPicker`, `layout/` (AppLayout, Footer, Header, Logo), `ui/` (Badge, Button, ButtonLink, Container, Markdown, Page, RichText, feedback, fields)                                          |
| `src/features/student`     | All pages, `academics.ts`                                                                                                                                                                                            |
| `src/features/teacher`     | ClassesPages, QuestionEditor, QuestionShelf, QuizPages                                                                                                                                                               |
| `src/features/admin`       | AcademicPage, DocumentPages, PeoplePages, QuestionBankPage, QuestionSetPages, UsagePage                                                                                                                              |
| Other features             | `auth/` (AuthPages, AuthProvider, RequireUser, TwoStep), `exam/` (ExamPages, exam), `landing/` (LandingPage, SampleLesson), `public/` (LegalPages, PublicPages)                                                      |
| `src/lib`, `src/styles`    | `csv.ts`, `data.ts`, `format.ts`, `supabase.ts`, `index.css`                                                                                                                                                         |
| `supabase/functions`       | `_shared/control.ts`, `_shared/http.ts`, `_shared/serve.ts`, `account/`, `assist/`, `tutor/` handlers                                                                                                                |
| `tests`, `scripts`, `docs` | `ai/pipeline`, `database/important-questions`, `database/security`, `journeys/run`, `support/api`, `support/database`, `browser-check.mjs`, `docs-pdf.mjs`, and every document that describes something that changed |

**Removed:** `scripts/journeys.mjs` (now part of `tests/journeys/run.ts`), `OperationsPages.tsx` (split into one page per topic), `AcademicBackdrop.tsx` (old decoration), `usePageTitle.ts` (now `Head.tsx`).

## 8. New files

| Folder                | Files                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `supabase/migrations` | `…001000_hardening.sql`, `…001100_admin_panel.sql`                                                                                                           |
| `src/features/admin`  | HomePage, UserPage, AiSettingsPage, ReportsPage, LogsPage, PlatformSettingsPage, `activity.ts`, `controls.tsx`                                               |
| `src/components`      | Head, AiNotice, `layout/` (CommandMenu, ThemeToggle, `areas.ts`), `ui/` (Charts, CopyButton, Switch, `buttonStyle.ts`)                                       |
| Other features        | `auth/session.ts`, `exam/allPapers.ts`, `landing/` (Bridge, NightDesk)                                                                                       |
| `src/lib`             | `address`, `browserStore`, `entrance`, `glide`, `openDb`, `pageMark`, `platform`, `reloadOnce`, `site`, `theme`, `useDebounced`                              |
| `src`, `scripts`      | `prerender.tsx`, `build.mjs`: finished pages, sitemap and `robots.txt`                                                                                       |
| `public`              | `social.jpg`, app icons, `site.webmanifest`, `theme.js`                                                                                                      |
| `tests`               | `ai/backend-security`, `database/admin`, `database/hardening`, `support/site`, and unit tests next to the code: Head, RichText, academics, admin, robustness |
| `docs`                | `SECURITY_AUDIT.md`, this report                                                                                                                             |

## 9. Packages

- **Removed:** `recharts`, and 35 packages that only it needed. Two small charts of our own replace it.
- **Added:** `@supabase/postgrest-js`. It was already installed as a part of the Supabase client. Public pages now load only this part.
- **Updated:** none. `npm audit` reports no known weakness.

## 10. Bugs corrected

**Crashes and lost work**

- An unknown `?mode=` in the address broke the tutor. Damaged addresses and strange tab names broke other pages.
- A question was lost when a new conversation could not be started.
- The timer of a test followed the clock of the device, so a wrong clock gave more or less time.
- After an update of the website, open tabs could not load their next page.
- Blocked storage or clipboard stopped whole pages.
- Pictures and PDF pages stayed in memory.

**Wrong or silent results**

- Logging out while offline failed without a word. Some admin buttons reported success although nothing had changed.
- Someone who was logged out from another device stayed on a page that no longer worked. Now the page leads to the log-in and back.
- The suggested syllabus was wrong from January to June.
- Links to papers copied inside the app sent visitors to the log-in page.
- The activity log did not say who had done something.
- Lists forgot filters and page when going back. A reported question led to the wrong place.
- "Open original" was stopped by pop-up blockers. A file that could not be deleted was ignored.

**Display and use**

- The header did not show the current page. The address did not change when a filter was set.
- A paper stayed too wide after turning a phone upright.
- Smooth scrolling ignored the setting for less movement.
- Closing the menu with Escape lost the place of the keyboard. The message box of the tutor covered buttons reached by keyboard.
- Unknown addresses answered "found". Each page had two addresses.

## 11. Design

**A study desk at night:** dark blue with one warm lamp. The lamp colour always marks the next step, teal marks what can be opened, and the bridge stands for the name.

- One set of colours, sizes and parts for all pages, in a dark and a light theme.
- Phones have their own bar at the bottom, larger targets and a separate menu. Tables become lists.
- On a computer, search, account and log-out stay in sight. Only the list of pages scrolls.
- Search and jump to any page with Ctrl+K.
- Interactive parts do something real: the binary search lesson, search in papers, marks for revised questions, charts with values, switches that work at once.
- Movement is short, answers an action, and stops when the device asks for less movement.

## 12. Speed

Points of Google's Lighthouse, from 0 to 100. Measured on the development PC with the real papers, on a simulated mid-range phone and on a computer. Each number is the middle one of three to five runs (one run for "before", except for the paper). Single runs on the phone varied between 80 and 100, because the PC was busy at times.

| Page        | Phone, before | Phone, now | Computer, before | Computer, now |
| ----------- | ------------- | ---------- | ---------------- | ------------- |
| Home        | 76            | **93**     | 100              | **100**       |
| All streams | 81            | **97**     | 82               | **100**       |
| One stream  | 68            | **100**    | 92               | **100**       |
| One paper   | 52            | **94**     | 81               | **100**       |

| Simulated phone               | Before        | Now          | Good is      |
| ----------------------------- | ------------- | ------------ | ------------ |
| Largest text visible (LCP)    | 0.8 to 4.1 s  | 0.9 to 1.0 s | up to 2.5 s  |
| Movement while loading (CLS)  | up to 0.76    | 0            | up to 0.1    |
| Time blocked by scripts (TBT) | 110 to 840 ms | 10 to 300 ms | up to 200 ms |

How fast the website reacts to a tap (INP) can only be measured with real visitors.

What made the difference:

- Public pages are finished during the build, so the text is there before any script.
- The main script is almost a quarter smaller: 118 KB over the network instead of 153.
- The parts for maths load only on pages that contain maths. The database client loads only where accounts are used.
- Pages keep their shape while they load. Long papers draw only what is near the screen.
- Two missing database indexes were added.

## 13. Accessibility

The aim is WCAG 2.2 AA. Public and signed-in pages were checked with axe-core, the contrast in both themes, and ten pages by keyboard. There are no open findings. Such tools find only a part of all problems, and nobody has used the website with a screen reader yet.

- Text has a contrast of at least 5.5 to 1. Every focus is visible and never covered.
- Headings, landmarks, labels, error messages and status messages can be read by software.
- States are never shown by colour alone. Charts also offer their numbers as a table.

## 14. Search engines

- Finished pages for the public pages, 36 streams and 1,414 papers. The other 1,076 addresses of the same papers point to the main one.
- Every page has its own title, description, main address and preview picture. Papers have breadcrumbs.
- `sitemap.xml` with 1,459 addresses, `robots.txt`, and a real "not found" answer.
- Private pages are not listed. Nothing in the descriptions promises exam questions.

## 15. Test results

| Check                                         | Result                                          |
| --------------------------------------------- | ----------------------------------------------- |
| Types, code style, layout of the code         | No errors                                       |
| Unit and component tests                      | 94 of 94 passed                                 |
| Database and access rules                     | 86 of 86 passed                                 |
| Backend functions and AI control              | 74 of 74 passed                                 |
| Whole product in Chrome, four kinds of people | 23 of 23 journeys passed                        |
| Public pages in Chrome, plain build           | Passed                                          |
| Public pages in Chrome, with the live papers  | Passed, except for one expected message (below) |
| Known weaknesses in packages                  | 0                                               |
| Production build                              | Succeeded, 2,539 pages                          |

**The expected message:** the new registration page reads a setting that the live database gets only with this version. That is why the database has to be published first.

What was replaced in the tests, and what was never tested, is in the [testing report](TESTING_REPORT.md).

## 16. Remaining risks

| Risk                                                                                                                                  | Who can remove it                             |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| The owner's account is administrator but has no two-step verification yet. Until then the admin area stays closed, also for the owner | Owner, in Settings and privacy                |
| New students get no confirmation email                                                                                                | Owner: email sender, deployment guide, step 3 |
| The AI answers nothing, and its real quality is unknown                                                                               | Owner: Groq key, then real questions          |
| Important questions are written with AI help and not checked by teachers. Every page says so                                          | Teachers                                      |
| No independent security review, no legal review of privacy policy and terms                                                           | Qualified people                              |
| Behaviour under load is unknown. The free Supabase plan has no backups and pauses after a week without use                            | A second Supabase project, or the paid plan   |
| Firefox, Safari, real phones and screen readers were not used                                                                         | Anyone with such a device                     |
| Google sign-in is switched off and untested                                                                                           | Owner                                         |

The accepted technical risks are in the [security audit](SECURITY_AUDIT.md#accepted-risks).

## 17. Publishing

Follow [Publish a new version](DEPLOYMENT_GUIDE.md#publish-a-new-version): database, functions, preview, website. The order matters. After it:

1. Check the headers, redirects, a wrong address and a paper on the preview, because the rules for Vercel changed a lot.
2. Run the browser test on the live site.
3. Look at Supabase's own security check.
4. Turn on two-step verification and open the admin area.

**If something is wrong:** promote the previous deployment in Vercel. The old website works with the new database and backend: 16 of its 18 journeys passed in such a test, and the test then stopped at an intended change. Two things differ in the old website: a wrong class code gives only a general error, and someone who was suspended has to log out and in again after coming back.

## Assessment

Version 0.11 is ready to publish. It closes every weakness that was found, and all automatic checks pass. That does not make it "completely secure": no checklist can show that. The largest open questions are outside the code: real AI answers, checked content and an independent review.
