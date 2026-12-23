# Security guide

## Who can do what

| Data                             | Student          | Teacher                         | Administrator                       |
| -------------------------------- | ---------------- | ------------------------------- | ----------------------------------- |
| Conversations, notes, pictures   | Own              | No                              | No. Only text that someone reported |
| Quiz results                     | Own              | Only work for their own classes | No                                  |
| Correct answers                  | After submitting | Own questions and the bank      | Bank and shared drafts              |
| A student's own AI questions     | Own              | No                              | No                                  |
| Names                            | Own              | Students in their classes       | All users                           |
| Roles, account status            | No               | No                              | Yes, but not their own              |
| Syllabus, documents, AI settings | Read approved    | Read approved                   | Yes. Changes are logged             |

These rules are enforced by Row Level Security and checked database functions, and tested in `tests/database/security.test.ts`. Hiding a button is never the protection.

## Passwords

- Passwords are kept by Supabase Auth, never in our own tables. It stores only a **bcrypt hash**: 60 characters that cannot be turned back into the password, whatever its length.
- Each hash contains its own random salt, so two people with the same password have two completely different entries. This was checked on the live project on 23 December 2026 with two temporary accounts, which were deleted afterwards.
- Hashing is stronger than encryption here: there is no key that could unlock the passwords, so nobody can read them, not even the owner.
- A password needs at least 10 characters with a capital letter, a small letter and a number. The website also refuses passwords from known data leaks. For this it sends only the first five characters of a one-way fingerprint to Have I Been Pwned, never the password.
- Changing a password needs a recent log-in. Changing an email address must be confirmed at both addresses.
- **Two-step verification** with an authenticator app is open to everyone and required for administrators. The database checks it, so it cannot be skipped by calling the API directly.

## Protections

- New accounts are always students. Teachers need approval. The first administrator is made by hand in the Supabase dashboard.
- Functions are closed by default. A test proves that visitors can call only the two that read important questions, and that users cannot call the backend's own.
- Visitors can read the lists of streams and papers, the important questions and the public notice. Everything else is closed to them.
- A suspended account loses access at once, even with a valid session.
- Files are in private buckets with size and type limits. Each student can reach only their own folder.
- Pictures are redrawn before upload, which removes hidden details such as location.
- Every website address except our own is refused by the backend.
- AI keys exist only as function secrets. The website contains only the public Supabase key.
- AI output is shown as Markdown without raw HTML. Links and formulas cannot run code.
- Security headers in `vercel.json`: Content Security Policy, no framing, no content sniffing, strict referrers, limited permissions.
- After log-in, people are sent only to addresses inside this website.
- Text in documents, pictures and answers is treated as material, not as instructions to the AI. This lowers the risk of prompt injection, but cannot remove it.

**Supabase's own security check** (Advisors in the dashboard) shows no errors. It warns about 31 database functions that signed-in people can call and that run with extra rights. This is intended: each one checks who is calling, and a test proves it for all of them.

## If a key leaks

1. **Revoke it first** in the provider's dashboard. 2. Create a new one and save it as a function secret. 3. Check usage and billing. 4. Remove it from wherever it leaked.

## Still to do before a public launch

- Set up an email sender of your own. See the deployment guide, step 3.
- Turn on two-step verification for the GitHub, Vercel, Supabase, Groq and Google accounts. Whoever controls these controls the website.
- If robots register accounts, turn on CAPTCHA protection in Supabase. The registration form needs a small addition first.
- Ask a qualified person to review the privacy policy and terms, including India's data protection law. This project makes no legal compliance claims.
- Get an independent security review.
