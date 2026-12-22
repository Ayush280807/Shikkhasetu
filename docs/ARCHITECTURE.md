# Architecture

Only the frontend exists today. Everything marked _planned_ is an approved design, not working code.

```
Browser: React app                          BUILT (Phase 1)
  |-- Supabase Auth, Postgres, Storage      planned (Phase 2)
  `-- Supabase Edge Functions               planned (Phase 4)
        `-- AI control unit
              |-- provider adapter -> AI model
              `-- search over approved documents (Phase 5)

Document worker, separate from the above    planned (Phase 5)
```

## Approved decisions (22 December 2026)

| Decision                                                         | Reason                                                                                                    |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Supabase Edge Functions are the first backend                    | One place for secrets and AI calls, close to the database                                                 |
| Start with GPT-6 Luna, and GPT-6.1 Terra for harder tasks        | Low cost, image input and streaming                                                                       |
| The AI provider stays replaceable                                | Provider and model names are configuration. App code calls our own interface, never a provider's directly |
| Large documents are processed outside student requests           | Edge Functions have strict limits: 2 seconds of CPU time and 256 MB of memory                             |
| Usage limits, budgets and usage logs ship with the AI in Phase 4 | The AI must never be live without cost protection                                                         |
| Document approval ships with search in Phase 5                   | Search must not use unreviewed syllabus content                                                           |

## Document processing

A large PDF must not depend on one Edge Function call. The plan is a job table in the database: each document is split into small, repeatable steps, and a worker picks them up. Whether that worker is a scheduled function handling small batches or a separate service will be decided in Phase 5, after measuring real MAKAUT documents.

## Phase 1 choices

- **Client-rendered React with Vite.** Most of the product sits behind sign-in, where server rendering adds little.
- **React Router 7, not 8.** Version 8 needs Node 22.22; this PC has 22.19.
- **TypeScript 6, not 7.** The linting tools don't support version 7 yet.
- **Supabase, Recharts and Framer Motion are not installed yet.** Each will be added in the phase that first needs it. CSS handles today's animation.
