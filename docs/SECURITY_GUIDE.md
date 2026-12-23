# Security guide

## Who can do what

| Data                             | Student          | Teacher                         | Administrator                       |
| -------------------------------- | ---------------- | ------------------------------- | ----------------------------------- |
| Conversations, notes, pictures   | Own              | No                              | No. Only text that someone reported |
| Quiz results                     | Own              | Only work for their own classes | No                                  |
| Correct answers                  | After submitting | Own questions and the bank      | Bank and shared drafts              |
| A student's own AI questions     | Own              | No                              | No                                  |
| Names                            | Own              | Students in their classes       | All users, with email addresses     |
| Roles, account status            | No               | No                              | Yes, but not their own. Logged      |
| Syllabus, documents, AI settings | Read approved    | Read approved                   | Yes. Changes are logged             |

These rules are enforced by Row Level Security and checked database functions, and tested in `tests/database/`. Hiding a button is never the protection.

What was checked and fixed for version 0.11 is in the [security audit](SECURITY_AUDIT.md).

## What administrators can do

| Power                                                                              | Limits                                                                                                                     |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Pause the AI, new accounts or teacher applications                                 | Checked by the database, so it works at once and for everyone                                                              |
| Give and remove roles, suspend, log out everywhere, set an AI limit for one person | Never on their own account. One active administrator always remains                                                        |
| Confirm an email address, remove a lost authenticator, delete an account           | Needs a log-in from the last half day. Deleting needs the typed email address, and the person must not be an administrator |
| See accounts, figures and the activity log                                         | Never passwords, conversations, pictures or answers. Only text that someone reported                                       |

Every one of these steps is written to **Admin > Activity log** with the person who did it.

## Passwords

- Passwords are kept by Supabase Auth, never in our own tables. It stores only a **bcrypt hash**: 60 characters that cannot be turned back into the password, whatever its length.
- Each hash contains its own random salt, so two people with the same password have two completely different entries. This was checked on the live project on 23 December 2026 with two temporary accounts, which were deleted afterwards.
- Hashing is stronger than encryption here: there is no key that could unlock the passwords, so nobody can read them, not even the owner.
- A password needs at least 10 characters with a capital letter, a small letter and a number. The website also refuses passwords from known data leaks. For this it sends only the first five characters of a one-way fingerprint to Have I Been Pwned, never the password.
- Changing a password needs a recent log-in, and resetting it ends all other sessions. Changing an email address must be confirmed at both addresses.
- **Two-step verification** with an authenticator app is open to everyone and required for administrators. The database checks it, so it cannot be skipped by calling the API directly.

## Protections

- New accounts are always students. Teachers need approval. The first administrator is made by hand in the Supabase dashboard.
- Functions are closed by default. A test proves that visitors can call only the two that read important questions, and that users cannot call the backend's own.
- Visitors can read the lists of streams and papers, the important questions and the public notice. Everything else is closed to them.
- A suspended account loses access at once, even with a valid session.
- The questions of a class test open only when the student starts, and its answers only after it was handed in. Nobody can try it out first.
- The database limits how often each person can do something, for example 20 class codes an hour and 100 conversations a day. Programs cannot skip this.
- Deleting your own account needs a log-in from the last half hour.
- Files are in private buckets with size and type limits. Each student can reach only their own folder.
- Pictures are redrawn before upload, which removes hidden details such as location.
- Every website address except our own is refused by the backend. Without that setting it refuses all of them.
- AI keys exist only as function secrets. The website contains only the public Supabase key.
- AI output is shown as Markdown without raw HTML. Links and formulas cannot run code.
- Security headers in `vercel.json`: a Content Security Policy that starts with "nothing" and names each allowed address, no framing, no content sniffing, strict referrers, no access to camera, microphone or location.
- Logging out removes unfinished answers and drafts from the browser.
- After log-in, people are sent only to addresses inside this website.
- Text in documents, pictures and answers is treated as material, not as instructions to the AI. This lowers the risk of prompt injection, but cannot remove it.

**Supabase's own security check** (Advisors in the dashboard) shows no errors. It warns about database functions that signed-in people can call and that run with extra rights: 31 in version 0.10, and 38 with version 0.11. This is intended: each one checks who is calling, and a test proves it for all of them.

## If a key leaks

1. **Revoke it first** in the provider's dashboard. 2. Create a new one and save it as a function secret. 3. Check usage and billing. 4. Remove it from wherever it leaked.

## Still to do before a public launch

- Set up an email sender of your own. See the deployment guide, step 3.
- Turn on two-step verification for the GitHub, Vercel, Supabase, Groq and Google accounts. Whoever controls these controls the website.
- If robots register accounts, turn on CAPTCHA protection in Supabase. The registration form needs a small addition first.
- Ask a qualified person to review the privacy policy and terms, including India's data protection law. This project makes no legal compliance claims.
- Get an independent security review.
