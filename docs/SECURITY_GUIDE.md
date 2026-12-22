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

## Protections

- New accounts are always students. Teachers need approval. The first administrator is made by hand in the Supabase dashboard.
- Functions are closed by default. A test proves that visitors cannot call any, and that users cannot call the backend's own.
- A suspended account loses access at once, even with a valid session.
- Files are in private buckets with size and type limits. Each student can reach only their own folder.
- Pictures are redrawn before upload, which removes hidden details such as location.
- AI keys exist only as function secrets. The website contains only the public Supabase key.
- AI output is shown as Markdown without raw HTML. Links and formulas cannot run code.
- Security headers in `vercel.json`: Content Security Policy, no framing, no content sniffing, strict referrers, limited permissions.
- After log-in, people are sent only to addresses inside this website.
- Text in documents, pictures and answers is treated as material, not as instructions to the AI. This lowers the risk of prompt injection, but cannot remove it.

## If a key leaks

1. **Revoke it first** in the provider's dashboard. 2. Create a new one and save it as a function secret. 3. Check usage and billing. 4. Remove it from wherever it leaked.

## Still to do before a public launch

- Turn on leaked-password protection, if the Supabase plan offers it, and set up an email sender of your own.
- Turn on two-step verification for the GitHub, Vercel, Supabase and OpenAI accounts.
- Ask a qualified person to review the privacy policy and terms, including India's data protection law. This project makes no legal compliance claims.
- Get an independent security review.
