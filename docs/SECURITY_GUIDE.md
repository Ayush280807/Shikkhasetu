# Security guide

## Who can do what

| Data                                                       | Student                      | Teacher                         | Reviewer                                  | Administrator                                  | Owner                     |
| ---------------------------------------------------------- | ---------------------------- | ------------------------------- | ----------------------------------------- | ---------------------------------------------- | ------------------------- |
| Conversations, notes, pictures, recordings                 | Own. Recordings are not kept | Own                             | Own                                       | Own. Of others only text that someone reported | The same                  |
| Question papers                                            | Own, and shared ones         | The same                        | Also papers that were offered for sharing | The same as a reviewer                         | The same                  |
| Quiz results                                               | Own                          | Also work for their own classes | Own                                       | Own                                            | Own                       |
| Correct answers of tests                                   | After handing in             | Own questions and the bank      | After handing in                          | Bank and shared drafts                         | The same                  |
| Subjects and questions that a student wrote down           | Own                          | Own                             | Own                                       | Own                                            | Own                       |
| Names                                                      | Own                          | Students in their classes       | Own                                       | All accounts, with email addresses             | The same                  |
| Reports about mistakes                                     | Own                          | Own                             | Reports about contents                    | All                                            | All                       |
| Universities, courses, syllabi, documents, sources of news | Read                         | Read                            | Read                                      | Change and verify. Logged                      | The same                  |
| Important questions, notices, shared papers                | Read what is published       | The same                        | Check and publish. Logged                 | The same                                       | The same                  |
| Roles of teachers and reviewers, account status            | No                           | No                              | No                                        | Yes, but not of administrators. Logged         | Yes                       |
| Roles of administrators                                    | No                           | No                              | No                                        | No                                             | Yes, with a recent log-in |
| AI models, budget, platform settings, security page        | No                           | No                              | No                                        | No                                             | Yes                       |
| Activity log                                               | No                           | No                              | Own entries                               | Own entries                                    | All                       |

These rules are enforced by Row Level Security and checked database functions, and tested in `tests/database/`. `isolation.test.ts` holds this table a second time and compares it with what the database really gives. Hiding a button is never the protection.

What was checked last is in the [security report](SECURITY_REPORT.md) of version 0.16. Older checks are in the [security review](SECURITY_REVIEW.md) of version 0.12 and the [security audit](SECURITY_AUDIT.md) of version 0.11. What to do in an emergency is in [what to do when something goes wrong](INCIDENT_RESPONSE.md), and how to become the owner in the [owner's guide](OWNER_ADMIN_PANEL.md).

## Powers of the team

| Power                                                                                                   | Limits                                                                                                                 |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Owner: maintenance, closing single parts, pausing the AI or new accounts                                | Checked by the database, so it works at once and for everyone. Log-in, privacy and access rules cannot be switched off |
| Owner: make and remove administrators                                                                   | Only the owner, whose address stands in the settings of the server. The website has no way to change the owner         |
| Administrator: give and remove other roles, suspend, log out everywhere, set an AI limit for one person | Never on their own account, and never on another administrator                                                         |
| Administrator: confirm an email address, remove a lost authenticator, delete an account                 | Needs a log-in from the last half day. Deleting needs the typed email address                                          |
| See accounts, figures and jobs                                                                          | Never passwords, conversations, pictures, recordings or answers. Only text that someone reported                       |

Every one of these steps is written to **Admin > Activity log** with the person who did it, also when it was refused. Nobody can change or delete an entry, not even the server.

## Passwords

- Passwords are kept by Supabase Auth, never in our own tables. It stores only a **bcrypt hash**: 60 characters that cannot be turned back into the password, whatever its length.
- Each hash contains its own random salt, so two people with the same password have two completely different entries. This was checked on the live project on 23 December 2026 with two temporary accounts, which were deleted afterwards.
- Hashing is stronger than encryption here: there is no key that could unlock the passwords, so nobody can read them, not even the owner.
- A password needs at least 10 characters with a capital letter, a small letter and a number. The website also refuses passwords from known data leaks. For this it sends only the first five characters of a one-way fingerprint to Have I Been Pwned, never the password.
- Changing a password needs a recent log-in, and resetting it ends all other sessions. Changing an email address must be confirmed at both addresses.
- **Two-step verification** with an authenticator app is open to everyone and required for the whole team. The database checks it, so it cannot be skipped by calling the API directly.

## Logins

- The browser holds a pass that is renewed every hour. The database checks with **every** request that the login behind it still exists. So logging out, "Log out on all devices", a suspension or a new password end the access at once, also for somebody who copied the pass.
- A login ends by itself, checked every hour by a timer in the database:

| Who                              | Without use | At the latest |
| -------------------------------- | ----------- | ------------- |
| Reviewers, administrators, owner | 12 hours    | 7 days        |
| Everybody else                   | 30 days     | 180 days      |

- In the browser, the team is logged out after **30 minutes** without activity. All open tabs count together.
- **An email goes to the person** when the password, the address or the second step of their account changes. The activity log notes it too, also when it happened outside the website.
- When somebody reaches a limit against overuse, this appears in the activity log. **Admin > Security** shows for the last seven days: new accounts, requests for a new password, changed passwords, second steps switched off, people who reached a limit, and people who used up their AI questions.
- Failed logins are counted and slowed down by Supabase, and appear only in its own logs.

## Protections

- New accounts are always students. Teachers need approval. The owner is the account with the address in the server's setting `OWNER_ADMIN_EMAIL`, after it was confirmed and with two-step verification. The first account to register gets no special rights.
- Functions are closed by default. A test proves that visitors can call only the three that read public records, and that users cannot call the backend's own.
- Visitors can read universities, colleges, courses, lists of papers, the important questions and the public settings. Everything else is closed to them.
- A suspended account loses access at once, even with a valid session.
- The questions of a class test open only when the student starts, and its answers only after it was handed in. Nobody can try it out first.
- The database limits how often each person can do something, from 20 class codes an hour to 300 changes a minute for everything together. Programs cannot skip this.
- Deleting your own account needs a log-in from the last half hour.
- Files are in three private buckets with size and type limits. Each student can reach only their own folder and their own papers.
- Pictures are redrawn before upload, which removes hidden details such as the location.
- Recordings are sent to the speech service only after an agreement, and are never stored. See [voice](VOICE_INTERACTION.md).
- Official websites are read only at approved addresses in the public Internet, and only as their rules allow. See [news](UNIVERSITY_NEWS_SYSTEM.md).
- Every website address except our own is refused by the backend. Without that setting it refuses all of them.
- AI keys exist only as function secrets. The website contains only the public Supabase key. `npm run test:secrets` searches all files, the built website and the Git history on every push.
- AI output is shown as Markdown without raw HTML. Links and formulas cannot run code.
- Security headers in `vercel.json`: a Content Security Policy that starts with "nothing" and names each allowed address, no framing, no content sniffing, strict referrers, no access to camera or location. The microphone is open only for our own pages, and the browser still asks the person first.
- Logging out removes unfinished answers and drafts from the browser.
- **Shared computers:** somebody who unticks **Keep me logged in** has a login only in that browser tab. It ends when the tab is closed, or after 20 minutes without activity. Browsers can bring a closed tab back with what it held, so a login that was left for more than a minute is dropped as well. Within that minute somebody could still bring it back, so logging out stays the safest way. This protects against the next person at the same computer, not against a computer that is itself infected.
- Every page of the study area, for teachers and in the control panel stands behind a check of the login and the role. A test reads the list of pages, so a new one cannot be forgotten. The data itself is protected by the database, not by these checks.
- After log-in, people are sent only to addresses inside this website.
- Text in documents, papers, web pages, pictures and answers is treated as material, not as instructions to the AI. This lowers the risk of prompt injection, but cannot remove it. The AI has no tools, so it cannot act on such text.

**Supabase's own security check** (Advisors in the dashboard) warns about database functions that signed-in people can call and that run with extra rights. There were 31 in version 0.10. Version 0.12 has more, because it does more. This is intended: each one checks who is calling, and a test reads the list from the database, so a new one cannot be forgotten.

**Direct connections to the database** are closed for every address and need encryption. The website, the functions and the dashboard do not use them. `npm run push:database` opens them for one computer while it brings a change to the database.

**Other websites** cannot read our files with a script, because they are offered only to our own address.

**Packages** may not run programs while they are installed (`.npmrc`). GitHub looks for known weaknesses in them and for insecure patterns in the code on every change and every Monday.

## If a key leaks

Follow [what to do when something goes wrong](INCIDENT_RESPONSE.md#a-key-became-public). Revoke the key first, then look for the cause.

## Still to do before a public launch

- Prove that the email sender works, by registering a second address.
- Make a [backup](BACKUP_AND_RECOVERY.md) every week. The free plan has none.
- Turn on two-step verification for the GitHub, Vercel, Supabase, Groq and Google accounts. Whoever controls these controls the website.
- Raise the log-in limit for one network address before a class registers in a computer room. See the [scalability plan](SCALABILITY_PLAN.md).
- If robots register accounts, turn on CAPTCHA protection in Supabase. The registration form needs a small addition first.
- Ask a qualified person to review the privacy policy and terms, including India's data protection law. This project makes no legal compliance claims.
- Get an independent security review.
