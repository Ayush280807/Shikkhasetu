# Architecture

```
Browser (React, served by Vercel)
  |-- Supabase Auth            sign-up, log-in, sessions
  |-- Supabase Postgres        almost everything, through Row Level Security
  |-- Supabase Storage         private buckets: uploads, documents
  `-- Supabase Edge Functions  only what needs a secret or the AI
        tutor    streamed answers
        assist   write questions, mark answers, read pictures
        ingest   prepare documents for search
        account  delete an account
          `-- AI control unit -> provider adapter -> OpenAI (or a compatible provider)
```

## Main ideas

- **The database is the rulebook.** Access rules, marking, limits and budgets are enforced in Postgres. The website and the functions cannot skip them.
- **The browser talks to the database directly** for ordinary reading and writing. This keeps the backend small.
- **Steps that must happen together are database functions**, for example submitting a quiz: check the time, mark it, update progress.
- **AI providers are replaceable.** Model names, prices and the provider are rows in `ai_models`, edited in the admin area. Keys are function secrets.

## Decisions

| Decision                                               | Reason                                                                                                                      |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Client-rendered React with Vite                        | Most of the product sits behind log-in                                                                                      |
| Everyday model `gpt-6-luna`, stronger `gpt-6.1-terra`  | Low cost, with a better model for proofs and hard questions                                                                 |
| Embeddings `text-embedding-3-large` at 1536 dimensions | Handles Bengali and Hindi, and fits pgvector's index limit                                                                  |
| Documents are prepared in small batches                | Edge Functions have short time and memory limits. The admin page asks for one batch at a time, and work can always continue |
| PDF text is extracted in the admin's browser           | It costs nothing and avoids the function limits. Only scanned pages use the AI                                              |
| React Router 7, TypeScript 6                           | Newer versions need a newer Node.js or are not supported by the linting tools yet                                           |
| Tests run Postgres inside the test process             | The development PC cannot run Docker comfortably. The real SQL, rules and functions are still tested                        |

## More detail

- A question to the tutor, step by step: [AI_ENGINE](AI_ENGINE.md)
- Tables and rules: [DATABASE_GUIDE](DATABASE_GUIDE.md)
- Functions and secrets: [BACKEND_GUIDE](BACKEND_GUIDE.md)
- Who can see what: [SECURITY_GUIDE](SECURITY_GUIDE.md)
