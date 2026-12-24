# Developer handbook

Run every command in a terminal opened in `C:\dev\shikkhasetu`. In VS Code: **Terminal > New Terminal**.

| Command                 | What it does                                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm install`           | Downloads the packages. Run once, and again when `package.json` changes                                                                                                 |
| `npm run dev`           | Starts the site for development. Stop it with Ctrl+C                                                                                                                    |
| `npm test`              | Runs the frontend, database, access-rule and AI tests                                                                                                                   |
| `npm run test:journeys` | Uses the whole product in a real browser as a student, teacher and administrator                                                                                        |
| `npm run test:browser`  | Checks the public pages of the production build. Run `npm run build` first. `SITE_URL` checks a website, `SITE_FOLDER` another folder                                   |
| `npm run test:secrets`  | Looks for keys in all files, the built website and the Git history                                                                                                      |
| `npm run test:load`     | Lets invented students use the test server. See [load testing](LOAD_TESTING.md)                                                                                         |
| `npm run test:pages`    | Measures the work of every page with 2,000 invented students. Takes about six minutes                                                                                   |
| `npm run typecheck`     | Finds type mistakes                                                                                                                                                     |
| `npm run lint`          | Finds risky code patterns                                                                                                                                               |
| `npm run format`        | Tidies code layout                                                                                                                                                      |
| `npm run build`         | Creates the production site in `dist/`, with every public page as finished HTML. With the values of `.env.local` this includes the papers: about 2,500 pages and 100 MB |
| `npm run docs:pdf`      | Rebuilds the milestone PDF from the Markdown files                                                                                                                      |

No account or key is needed for any of them. Without `.env.local`, the site runs but says that accounts are not open.

On a PC with little memory, run these one at a time.

## Where to find things

You need Node.js 22.18 or newer, because the browser tests run TypeScript directly.

| I want to change…                            | Look in                                                    |
| -------------------------------------------- | ---------------------------------------------------------- |
| A page                                       | `src/app/routes.tsx` shows which file it is                |
| What the tutor is told                       | `supabase/functions/tutor/prompt.ts`                       |
| Which language it answers in                 | `supabase/functions/_shared/language.ts`                   |
| Who may see or change something              | `supabase/migrations/`, and its tests in `tests/database/` |
| AI models, prices, limits, budget            | The admin area. No code needed                             |
| Notice, closed registration, pause of the AI | The admin area. No code needed                             |
| Security headers and redirects               | `vercel.json`                                              |
| Text for search engines                      | `head` of the page, and `src/prerender.tsx`                |
| Subjects, units and topics                   | The admin area. No code needed                             |
| Important questions                          | The admin area. No code needed                             |

## How the tests work without Supabase

`tests/support/` starts a real Postgres inside the test, applies our migrations, and puts a small copy of Supabase's web API in front of it. `site.ts` serves the built website and follows `vercel.json`, so headers, redirects and missing pages are tested as well. The real website, rules and functions run against it. `fakeProvider.ts` replaces the AI company with fixed text. None of this is part of the website or the deployed functions.

## Before each commit

Run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run test:journeys`. GitHub runs the same checks on each push to `main` and each pull request.

## Secrets

Never put a password or API key in code, chat or a commit. This repository is public. If a key ever leaks, revoke it in the provider's dashboard first, then clean up.

## Common problems

| Problem                                           | Fix                                                                                                              |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm` is blocked by PowerShell's execution policy | Use `npm.cmd` instead, for example `npm.cmd run dev`                                                             |
| Port 5173 is in use                               | Vite picks another port. Use the address it prints                                                               |
| A browser test can't find a browser               | Install Chrome or Edge                                                                                           |
| "Accounts are not open yet"                       | The two `VITE_` values are missing, or the site was not rebuilt after adding them                                |
| The tutor gives only library answers              | The key is missing or the free limit is used up. Admin > AI settings shows the reason (deployment guide, step 4) |
| Supabase does not answer                          | A free project pauses after a week. Open its dashboard and press Restore                                         |
