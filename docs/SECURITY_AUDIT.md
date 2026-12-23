# Security audit: version 0.11

**Date:** 23 December 2026. **Checked:** all code, database files and settings of version 0.10.

**How:** the code was read in full. Suspected weaknesses were then tried out on a test copy that uses the real database rules and backend functions. Nothing was attacked on the live website.

**What this is not:** an independent review, or a promise that nothing else is wrong. The people who built the project also checked it.

"Fixed" means that the weakness is closed in version 0.11. For findings 1 to 10 and 12 a test repeats the attack. For 11 the browser test reads the headers. Number 13 is a setting. The live website has the fixes from the moment version 0.11 is published.

## Findings

| #   | Issue                                               | Category              | Severity | File in version 0.10                                         | Status |
| --- | --------------------------------------------------- | --------------------- | -------- | ------------------------------------------------------------ | ------ |
| 1   | Practising first revealed the answers of a test     | 1 Access control      | High     | `migrations/…000400_actions.sql:24`                          | Fixed  |
| 2   | Test questions were readable before the clock began | 1 Access control      | Medium   | `migrations/…000300_learning.sql:292`, `:310`                | Fixed  |
| 3   | A picture path could lead into another folder       | 2 Object access       | Medium   | `functions/assist/handler.ts:352`                            | Fixed  |
| 4   | Deleting an account could run forever               | 24 Overuse            | Medium   | `functions/account/handler.ts:18`                            | Fixed  |
| 5   | Failed AI requests did not count                    | 24 Overuse            | Medium   | `migrations/…000500_ai_control.sql:121`                      | Fixed  |
| 6   | Ordinary actions had no limits                      | 8 Tokens, 24 Overuse  | Medium   | `migrations/…000400_actions.sql:302`                         | Fixed  |
| 7   | A missing setting opened the backend to every site  | 21 CORS               | Medium   | `functions/_shared/http.ts:67`                               | Fixed  |
| 8   | The last working administrator could leave          | 3 Roles               | Low      | `migrations/…000550_services.sql:168`                        | Fixed  |
| 9   | A long text could freeze the page                   | 25 Slow text patterns | Low      | `src/components/ui/Markdown.tsx:15`                          | Fixed  |
| 10  | Requests were read before their size was checked    | 24 Overuse            | Low      | `functions/_shared/http.ts:100`                              | Fixed  |
| 11  | Security headers were wider than needed             | 18 Settings           | Low      | `vercel.json:11`                                             | Fixed  |
| 12  | Old sessions and drafts stayed after a change       | 6 Sessions            | Low      | `src/features/auth/AuthPages.tsx:323`, `AttemptPage.tsx:105` | Fixed  |
| 13  | Build steps could change without notice             | 26 Dependencies       | Low      | `.github/workflows/ci.yml:15`                                | Fixed  |

There were no critical findings. Numbers 1, 2, 3 and 5 to 9 were proven by trying them out. Numbers 4 and 10 to 13 were found by reading the code. Files under `migrations/` and `functions/` are in the folder `supabase/`.

### Details

1. **Evidence:** a student opened a class test as an ordinary practice quiz, handed it in empty, read the right answers, and then took the real test. **Impact:** marks of class tests could not be trusted. **Solution:** only the owner of a quiz can open it outside an assignment.
2. **Evidence:** a member of a class could read the questions through the database address before pressing Start, and hints came with the questions. **Impact:** more time than allowed, and help during a test. **Solution:** questions are readable only after the attempt has begun, and hints only after it was handed in.
3. **Evidence:** the backend opened the path that the browser had saved, also one with `../` in it. **Impact:** someone who knew the random folder and file names of another person could have had that picture read out. **Solution:** the database accepts only paths inside the person's own folder with a fixed form, and the backend checks again.
4. **Evidence:** the loop that deletes files asked for the same list again when it found a folder. **Impact:** the deletion would not finish and would use up the backend's time. **Solution:** the loop walks through folders and has an upper limit.
5. **Evidence:** 30 requests a minute were accepted as long as they failed. **Impact:** the daily limit could be passed, which costs money with a paid AI service. **Solution:** failures count per minute, and too many of them pause the person for the day.
6. **Evidence:** 300 wrong class codes and 300 new conversations were accepted without a pause. **Impact:** guessing codes and filling the database. **Solution:** limits in the database, for example 20 class codes an hour, 100 conversations, 60 pictures and 20 reports a day.
7. **Evidence:** without `ALLOWED_ORIGINS` every website was allowed. The live project has this setting, so it was not open. **Impact:** one forgotten setting would have removed a protection. **Solution:** without the setting, nothing is allowed.
8. **Evidence:** with one active and one suspended administrator, the active one could delete the account. **Impact:** nobody could manage the website. **Solution:** only active administrators count.
9. **Evidence:** 40,000 characters without a closing bracket took 0.4 seconds, and the time grew with the square of the length. **Impact:** only the person's own browser. **Solution:** a search that reads the text once.
10. **Evidence:** up to 4 MB was read for every action, and a kind of question could be named many times. **Impact:** wasted memory and AI tokens. **Solution:** reading stops at the limit, large bodies are only for administrators who import scans, and repeated kinds are ignored.
11. **Evidence:** the page was allowed to contact any Supabase project. **Impact:** if someone ever managed to run a script on the page, sending data away would have been easier. **Solution:** the policy starts with "nothing" and names each address. More headers were added.
12. **Evidence:** resetting a password left other devices logged in, deleting an account needed no recent log-in, and unfinished quiz answers stayed in the browser. **Impact:** a stolen session survives, or the next person on a shared computer sees something. **Solution:** a reset ends all other sessions, deletion needs a log-in from the last half hour, and logging out clears the browser.
13. **Evidence:** the steps that run on GitHub were named by version. **Impact:** a taken-over version could run other code. **Solution:** they are named by their exact content.

## The 30 checks

| #   | Check                       | Result            | Why                                                                                                                                                        |
| --- | --------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Broken access control       | Fixed: 1, 2       | Every table has access rules and is closed without one. Hidden buttons are never the protection                                                            |
| 2   | Access to others' objects   | Fixed: 3          | Rules compare the owner in every request. Tests try foreign ids                                                                                            |
| 3   | More rights than allowed    | Fixed: 8          | New accounts are students. Only an administrator with two-step verification changes roles, and never their own                                             |
| 4   | Log-in and codes            | Sound             | Supabase Auth: 8-digit codes, valid for one hour, used once, with its own limits. The database asks for the second step                                    |
| 5   | JWT                         | Sound             | The backend asks the log-in server about every token. The browser reads a token only to choose what to show                                                |
| 6   | Sessions                    | Fixed: 12         | One hour for access, new refresh token each time, log-out on all devices. See the accepted risks                                                           |
| 7   | Google sign-in              | Unverified        | It is switched off. The code uses the standard flow with fixed return addresses, but nobody has tried it from start to finish                              |
| 8   | Tokens that can be guessed  | Fixed: 6          | Ids are random. Class codes have 40 random bits, and only 20 tries an hour are possible                                                                    |
| 9   | Changed prices              | Not applicable    | Nothing is sold                                                                                                                                            |
| 10  | Negative quantities         | Not applicable    | Nothing is sold. Marks and limits are checked by the database                                                                                              |
| 11  | False payments              | Not applicable    | There are no payments                                                                                                                                      |
| 12  | Coupons and rewards         | Not applicable    | There are none                                                                                                                                             |
| 13  | SQL injection               | Sound             | Values are never joined into SQL. The one text search removes special signs first                                                                          |
| 14  | Skipping the access rules   | Sound             | Functions with extra rights have a fixed search path and check who is calling. A test tries all of them                                                    |
| 15  | Extra fields in a request   | Sound             | Only named columns can be written. The backend reads only the fields it knows                                                                              |
| 16  | Requests to other servers   | Sound             | The backend contacts only the AI address from its own settings, never an address from a user                                                               |
| 17  | Template injection          | Not applicable    | There is no template engine                                                                                                                                |
| 18  | Wrong settings              | Fixed: 11         | Headers, private storage and plain error messages are tested. The new headers still have to be seen on Vercel itself                                       |
| 19  | Foreign scripts (XSS)       | Sound             | React escapes text, Markdown has no HTML or pictures, links are limited to web and mail addresses, and the policy blocks scripts from elsewhere            |
| 20  | Forged requests (CSRF)      | Not applicable    | Requests carry a token in a header, not a cookie that the browser adds by itself                                                                           |
| 21  | CORS                        | Fixed: 7          | Only the website's own address may use the backend                                                                                                         |
| 22  | Prototype pollution         | Sound             | Objects from outside are never merged into others                                                                                                          |
| 23  | WebSockets                  | Not applicable    | None are used, and no table is published to them                                                                                                           |
| 24  | Overuse                     | Fixed: 4 to 6, 10 | Limits are counted in the database, so they hold on every server. A flood of traffic is the job of Vercel and Supabase, and was not tested                 |
| 25  | Slow text patterns          | Fixed: 9          | The other patterns were read and are harmless                                                                                                              |
| 26  | Dependencies                | Fixed: 13         | `npm audit` finds nothing. The chart library and 35 packages that came with it are gone                                                                    |
| 27  | Settings that leak          | Sound             | The website contains two values, both meant to be public                                                                                                   |
| 28  | Keys that leak              | Sound             | Keys exist only as function secrets. The code, its history and the built website were searched for keys                                                    |
| 29  | Harmful files               | Sound, and 3      | Type, size and first bytes are checked, pictures are redrawn in the browser, and all files are private                                                     |
| 30  | Instructions hidden in text | Reduced           | The AI has no tools and no access to data. It is told to treat texts as material, and its answers are shown as plain text. No method stops this completely |

## Accepted risks

- **The log-in is kept in the browser's storage**, as Supabase does by default for websites without their own server. A script on the page could read it, so the main protection is that no foreign script can run.
- **A stolen access token works for up to one hour**, even after logging out. Suspending an account ends access at once.
- **Robots can try to register.** Supabase limits this. CAPTCHA needs a key from the owner and a small addition to the form.
- **Whoever controls the owner's GitHub, Vercel, Supabase or Google account controls the website.** Two-step verification for these accounts matters more than anything in this code.

## Still open

- An independent security review.
- Everything that needs a real AI key, real emails or Google sign-in.
- The headers and redirects on Vercel itself. They were tested with a local server that follows `vercel.json`.
- Supabase's own security check has to be run again after publishing, because the database gets new functions.
