# Security report: version 0.16

**Date:** 29 and 30 December 2026. **Checked:** the code of the website and the functions, all database rules, the settings of Supabase, GitHub and Vercel, the packages, and the published website.

**What this is not:** an independent review, or a promise that nothing can happen. No website is completely safe. The people who built the project also checked it.

Every finding has one of these states: **Fixed and tested** · **Fixed but not independently tested** · **Partially mitigated** · **Not fixed** · **Requires external configuration or subscription features**.

## 1. The architecture as it was found

| Part            | What it does                                                                                              | Where secrets are            |
| --------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Website         | React, finished pages on Vercel. No server of its own                                                     | None. Two public values only |
| Accounts        | Supabase Auth: passwords as bcrypt hashes, two-step verification, passes that are renewed every hour      | At Supabase                  |
| Database        | PostgreSQL with access rules on every table, and checked functions for everything important               | At Supabase                  |
| Seven functions | AI tutor, question papers, news, voice, accounts. One entrance checks website, login, second step, limits | Secrets of the functions     |
| AI              | Groq, through the functions. The browser never talks to it                                                | Secrets of the functions     |

This structure is sound and was kept. No second login system was added, and no feature was removed.

## 2, 3 and 21. What was found, how serious it was, and its state

| #   | Finding                                                                                                                             | Severity | State                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | After logging out, a copied pass still opened the person's own records in the database for up to an hour                            | Medium   | **Fixed and tested.** The database checks the login itself with every request, also for files                                                               |
| 2   | A login never ended by itself, also not in the team                                                                                 | Medium   | **Fixed and tested.** 30 days without use, 12 hours in the team, 30 minutes in the browser of the team                                                      |
| 3   | No backups. The free plan has none                                                                                                  | High     | **Partially mitigated.** An encrypted backup exists and was restored and compared. It has to be started by hand, and it holds no files                      |
| 4   | Direct connections to the database were open to every address and allowed without encryption. A password protected them             | Medium   | **Fixed and tested.** No address is allowed any more, and encryption is required. From outside, the server answers "address not in tenant allow_list"       |
| 5   | Nobody noticed when a password, an address or the second step of an account changed                                                 | Medium   | **Fixed and tested** in the activity log. The emails are **fixed but not independently tested**, because no real email has been proven yet                  |
| 6   | Reached limits left no trace, so an attack stayed invisible                                                                         | Low      | **Fixed and tested**                                                                                                                                        |
| 7   | The code on GitHub was not searched for insecure patterns, and weak packages were not reported                                      | Low      | **Fixed and tested.** The first search found 2 places. Neither could be used for an attack, and both were repaired                                          |
| 8   | The main branch on GitHub could be overwritten or deleted                                                                           | Medium   | **Fixed and tested.** The rule "Protect main" refuses overwriting and deleting. Ordinary changes stay possible                                              |
| 9   | Packages could run programs on the computer while they are installed                                                                | Low      | **Fixed and tested.** None of ours needs it                                                                                                                 |
| 10  | Vercel offered our files to scripts of every website                                                                                | Low      | **Fixed and tested** on the live website                                                                                                                    |
| 11  | There was no written plan for an emergency, and no address for reports                                                              | Low      | **Fixed but not independently tested.** [Plan](INCIDENT_RESPONSE.md), [SECURITY.md](../SECURITY.md)                                                         |
| 12  | The registration page did not say why no email comes to an address that already has an account                                      | Low      | **Fixed and tested.** It does not reveal whether the address has one                                                                                        |
| 13  | Supabase could refuse leaked passwords by itself                                                                                    | Low      | **Partially mitigated.** Our website checks this. Somebody who calls Supabase directly can skip it. Supabase's own check **requires subscription features** |
| 14  | Failed logins are not in our own activity log                                                                                       | Low      | **Requires subscription features.** Supabase counts them, slows them down and shows them in its logs for one day                                            |
| 15  | Robots could register accounts                                                                                                      | Low      | **Requires external configuration:** a free CAPTCHA key of the owner. An email address must be confirmed, and one network address has limits                |
| 16  | The pass is kept in the storage of the browser, because the website has no server of its own. A script of an attacker could read it | Low      | **Partially mitigated.** The Content Security Policy allows no foreign scripts, AI text is shown without HTML, and a stolen pass now ends with the login    |
| 17  | Instructions hidden in a document can influence an answer of the AI                                                                 | Low      | **Partially mitigated.** This cannot be removed completely. The AI has no tools and sees no records of others                                               |
| 18  | A key of the AI service was once written into a chat                                                                                | Medium   | **Requires external configuration:** the owner deletes it at Groq and saves a new one. It is not in the code or its history                                 |

No critical weakness was found. In particular, no way was found to read the records of another person, to get a role, or to reach a secret key.

## 4 to 6. Files

**Inspected:** all functions and their shared code, all 37 earlier database changes, the pages of the login, the settings and the control panel, the workflows, the settings of Vercel and Supabase, every file for keys, and the complete history.

**Changed for security:**

| Part      | Files                                                                                                                                                                 |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website   | `src/lib/data.ts`, `src/lib/loginStore.ts`, `src/features/auth/`, `src/features/admin/` (security page, activity log, texts), `src/components/layout/AppLayout.tsx`   |
| Settings  | `vercel.json`, `supabase/config.toml`, `package.json`, `package-lock.json`                                                                                            |
| Functions | `supabase/functions/_shared/provider.ts`                                                                                                                              |
| GitHub    | `.github/workflows/ci.yml`                                                                                                                                            |
| Tests     | `tests/support/`, `tests/database/`, `tests/ai/units.test.ts`, `tests/journeys/run.ts`, `tests/load/run.ts`, `scripts/browser-check.mjs`, `scripts/check-secrets.mjs` |

**New:** `supabase/migrations/20261229000100_logins_and_warnings.sql`, `tests/database/logins.test.ts`, `src/features/auth/AuthPages.test.tsx`, `scripts/backup.mjs`, `scripts/push-database.mjs`, `.github/workflows/security.yml`, `.github/dependabot.yml`, `.npmrc`, `SECURITY.md`, `public/.well-known/security.txt`, and three guides.

The new look of the website is part of the same release. It changes no rule and no login.

## 7. Passwords

Kept as they were, because they are sound. Supabase Auth stores a **bcrypt hash** with its own random salt. Two people with the same password have different entries, and nobody can turn one back into the password. On 29 December 2026 the live database was checked again: every account has such a hash, and all are different. Ten characters with capital letter, small letter and number are required, known leaked passwords are refused by the website, and a reset ends all other logins.

## 8. Logins

New: ended logins stop at once, old logins end by themselves, warnings by email, entries in the log. Unchanged: confirmed addresses, two-step verification for everyone and required for the team, a fresh login for dangerous actions, the same answer whether an address exists or not.

## 9. Who may do what

Unchanged and checked again. New accounts are always students. Teachers need an approval, administrators can only be made by the owner, and the owner is fixed in the settings of the server. The table is in the [security guide](SECURITY_GUIDE.md).

## 10 to 12. Supabase, access rules and files

- All 63 tables have access rules, and so has every file. No rule was opened. The central check behind them became stricter: it now asks for a living login.
- New in the database: the check of the login, a timer for old logins, three triggers for changes of accounts, a note for reached limits, and more figures for the security page. Nothing was deleted.
- The three file stores stay private, with limits for size and type.
- The security adviser of Supabase: 77 notes, the same as before. 70 are about functions that people can call and that check the caller themselves, 6 about closed tables that need no rule, and 1 about the check of leaked passwords, which needs a paid plan.

## 13. GitHub

- **New rules:** `main` cannot be overwritten or deleted. Known weaknesses and malware in packages are reported, and GitHub suggests the repair. Weaknesses can be reported privately.
- **New workflow "Security":** searches the code for insecure patterns, checks weaknesses and signatures of all packages, and looks at packages that a pull request adds. It runs with every change of `main` and every Monday.
- **Already there:** the search for keys and the refusal of changes that contain one. No collaborators, workflows may only read, every action has a fixed version, and foreign contributors need an approval.
- **The first search of the code** reported two places: a comparison of an address that only the settings of the server contain, and a file that could change while the search for keys reads it. Both were repaired right away, and GitHub now shows 0 open findings.

## 14. Vercel

- Only two values are stored there, both public. Old versions of the website can be opened only by the owner.
- Headers: a strict Content Security Policy, HTTPS only, no framing, no access to camera or location. New: files are offered only to our own address.
- **Vercel's rules forbid load tests and attacks on its free plan.** So none was made against the published website.

## 15. AI

Keys only in the functions. Limits for each minute, day and month, a budget, and an own limit for one person. Documents, papers and pictures are treated as material and not as instructions. The AI has no tools. **Prompt injection cannot be ruled out completely.**

## 16. Packages

0 known weaknesses, and all signatures are valid. Updated: `vite` 8.4.6, `katex` 0.19.4, `marked` 18.4.5, `@tanstack/react-query` 5.109.0, `lucide-react` 1.96.0, `typescript-eslint` 8.79.0. The next large versions of TypeScript, the Noto fonts and the Node types were left out, because they fix no weakness.

## 17 and 18. Tests and results

Everything ran on 29 and 30 December 2026. "Locally" means on the development computer, with the real database rules, the real functions and a pretend AI.

| Test                                   | Where           | Result                                                                                                          |
| -------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------- |
| Pages                                  | Locally         | 162 of 162 passed                                                                                               |
| Database and access rules              | Locally         | 251 of 251 passed. 11 are new and repeat the attacks of findings 1, 2, 5 and 6                                  |
| AI and functions                       | Locally         | 280 of 280 passed                                                                                               |
| Whole product in a real browser        | Locally         | 43 of 43 journeys passed                                                                                        |
| All of these on another computer       | GitHub          | Passed                                                                                                          |
| Known weaknesses of packages           | Locally, GitHub | 0                                                                                                               |
| Keys in files and in the whole history | Locally         | None in 709 files and 112,064 lines                                                                             |
| Load, up to 200 invented students      | Locally         | 10,162 requests, no errors. See [load testing](LOAD_TESTING.md)                                                 |
| Load on Supabase itself                |                 | **Not done.** It needs a second project                                                                         |
| Attempts of a stranger                 | Live            | 200 of 200 refused or answered correctly                                                                        |
| Keys in the scripts of the website     | Live            | None in all 98 scripts, and no source maps                                                                      |
| Rules of the live database             | Live            | 214 access rules, 74 triggers, 552 rights on tables and all own functions are the same as in the tested version |
| Direct door to the database            | Live            | Refused from outside, on all three ways                                                                         |
| Public pages, accessibility and motion | Live            | 18 page audits, 396 pages for search engines, 71 links, keyboard and motion passed                              |
| First run of the timer for old logins  | Live            | 30 December, 00:43 Indian time: succeeded, 2 of 3 logins ended                                                  |
| Ended login with a real account        | Live            | **Not done**, because it needs the password of a person. The same rule was tested locally and is active live    |
| Real emails                            | Live            | **Not done.** Somebody has to register with a second address                                                    |

In the first run, the browser check failed at one place. It expected the list of universities, which is empty when the website is built without the live records. The check was corrected, not the website.

## 19. State of the publication

| Place    | State                                                                                                                                     |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub   | Version 0.16.0 on `main`                                                                                                                  |
| Supabase | All 38 changes of the database are applied. Warning emails are on, the settings of the email sender were not touched. Functions published |
| Vercel   | Version 0.16.0 with 5,126 finished pages at https://shikkhasetu-learn.vercel.app, built from `main`                                       |

No account, conversation or record was deleted or changed. The timer ended 2 logins that were too old, as intended. Both accounts are still there.

## 20. Remaining risks

- The accounts of the owner at GitHub, Vercel, Supabase, Groq and Google control everything. Two-step verification there matters more than any line of code.
- Backups depend on somebody making them.
- How many students the platform can serve at once has not been measured on Supabase. See [load testing](LOAD_TESTING.md).
- No independent person has checked the security, and nobody has reviewed the legal texts.
- Findings 13 to 18 above.

## 21. What only the owner can do

1. **Delete the old AI key** at https://console.groq.com/keys, create a new one, and save it in Supabase > Edge Functions > Secrets as `AI_COMPATIBLE_API_KEY`. The AI pauses for the minute in between.
2. **Two-step verification** for GitHub, Vercel, Supabase, Groq and Google.
3. **Register once with a second address.** This proves the emails, which nobody has received yet.
4. **`npm run backup` every week**, and a copy on another disk.
5. Optional: a free CAPTCHA key against robots. A paid plan of Supabase for its check of leaked passwords, daily backups and longer logs.
6. For the large load test: a second, free Supabase project in an organisation of its own. See [load testing](LOAD_TESTING.md).

## 22. Backup and recovery

The live database was saved right before the change, on 29 December 2026 at 23:44 Indian time. The file was restored into an empty database and compared: **101,066 records in 67 tables and 2 accounts, all equal.** Supabase itself makes no backups on the free plan. Uploaded files are not in the backup; at that time there were none. How it works is in [backup and recovery](BACKUP_AND_RECOVERY.md).

## 23. How to undo this release

Website: promote the deployment of version 0.15.0 from 26 December in Vercel. There are two of version 0.16.0, so "the one before" is not it. Functions: publish the version before. Database: a new migration. The commands are in [backup and recovery](BACKUP_AND_RECOVERY.md#undo-a-release).
