# Architecture

```
Browser (React)
  |-- Vercel                   the website: finished pages, scripts, pictures
  |-- Supabase Auth            sign-up, log-in, sessions
  |-- Supabase Postgres        almost everything, through Row Level Security
  |-- Supabase Storage         private buckets: uploads, documents
  `-- Supabase Edge Functions  only what needs a secret or the AI
        tutor    streamed answers
        assist   write questions, mark answers, read pictures, answer important questions
        ingest   prepare documents for search
        account  delete an account, and help people who cannot get in
          `-- AI control unit -> provider adapter -> Groq (or OpenAI)
```

## Main ideas

- **The database is the rulebook.** Access rules, marking, limits and budgets are enforced in Postgres. The website and the functions cannot skip them.
- **The browser talks to the database directly** for ordinary reading and writing. This keeps the backend small.
- **Steps that must happen together are database functions**, for example submitting a quiz: check the time, mark it, update progress.
- **AI providers are replaceable.** Model names, prices and the provider are rows in `ai_models`, edited in the admin area. Keys are function secrets.
- **Public pages are finished before anyone asks for them.** `npm run build` writes them as complete HTML, with the streams and papers from the database. They appear before any script has run, and search engines can read them. React then takes over the same page.

## Decisions

| Decision                                              | Reason                                                                                                                                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Finished HTML from our own build script               | A framework that draws pages on a server would cost more and add parts to secure. Everything behind log-in stays in the browser                                                  |
| A paper has one main address                          | The same paper belongs to many streams. Search engines are told which address counts, so 4,050 addresses become 2,754 pages. Papers of two universities are never the same paper |
| Groq's free plan first, OpenAI as a one-button change | The pilot costs nothing. The free plan has a backup model, because its daily limits are small                                                                                    |
| Free search model `gte-small` inside Supabase         | No extra key or cost. It understands English only; OpenAI's search model handles Bengali and Hindi                                                                               |
| Important questions are open to everyone              | Students can revise without an account, and the AI is not needed to read them                                                                                                    |
| Codes in addresses have hyphens for `/` and `.`       | A slash would divide the address, and a dot looks like the end of a file name                                                                                                    |
| Official documents are linked, not copied             | Only papers, units, hours and topics are taken over. The text belongs to the university                                                                                          |
| One question set can serve many papers                | 516 sets cover 4,036 papers. A correction reaches every stream at once                                                                                                           |
| Documents are prepared in small batches               | Edge Functions have short time and memory limits. The admin page asks for one batch at a time, and work can always continue                                                      |
| PDF text is extracted in the admin's browser          | It costs nothing and avoids the function limits. Only scanned pages use the AI                                                                                                   |
| Limits are counted in the database                    | They hold on every server and cannot be skipped by calling the database directly                                                                                                 |
| React Router 7, TypeScript 6                          | Newer versions need a newer Node.js or are not supported by the linting tools yet                                                                                                |
| Tests run Postgres inside the test process            | The development PC cannot run Docker comfortably. The real SQL, rules and functions are still tested                                                                             |

## More detail

- A question to the tutor, step by step: [AI_ENGINE](AI_ENGINE.md)
- Tables and rules: [DATABASE_GUIDE](DATABASE_GUIDE.md)
- Functions and secrets: [BACKEND_GUIDE](BACKEND_GUIDE.md)
- Who can see what: [SECURITY_GUIDE](SECURITY_GUIDE.md)
