# Backend guide

Four Supabase Edge Functions live in `supabase/functions/`. Each has an `index.ts` that connects it to Supabase, and a `handler.ts` with the logic. Handlers use only standard web features, so tests can run them without Supabase.

| Function  | Body                                                                                                                                     | Result                                                   |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `tutor`   | `session_id`, `message`, `request_id`                                                                                                    | A stream of `text` events, then `done` (or `error`)      |
| `assist`  | `action: generate_questions`, `request_id`, `subject_id`, `topic_id`, `kinds`, `count`, `difficulty`, `language`, `make_quiz`, `minutes` | The new question ids, and the quiz id if asked for       |
| `assist`  | `action: grade_attempt`, `attempt_id`                                                                                                    | Marks written answers                                    |
| `assist`  | `action: read_image`, `request_id`, and `upload_id` or (admins) `image`                                                                  | `text`, `unclear_parts`                                  |
| `ingest`  | `resource_id`                                                                                                                            | Processes one batch. `worked: false` means nothing to do |
| `account` | `confirm: "DELETE"`                                                                                                                      | Deletes the caller's files and account                   |

Shared code is in `_shared/`: `http` (CORS, sign-in check, size limits, errors), `control` (limits, budget, usage log, time limit), `provider` (AI companies), `language`, `chunk` and `serve` (the only file that reads secrets).

## Rules

- The functions use a key that skips Row Level Security, so **every query must be limited to the signed-in user**, or go through a database function that checks.
- Every AI call goes through `generate`, `generateJson` or `embed` in `control.ts`. Never call a provider directly.
- Errors for people are `AppError` with a clear message. Anything else is logged and shown as a general message.
- `request_id` makes repeated requests safe: the same id is never charged twice.

## Secrets

Set these in **Supabase > Edge Functions > Secrets**, never in code, chat or Vercel.

| Name                                              | Needed | Purpose                                               |
| ------------------------------------------------- | ------ | ----------------------------------------------------- |
| `OPENAI_API_KEY`                                  | Yes    | The AI provider                                       |
| `ALLOWED_ORIGINS`                                 | Yes    | Your website address. Other websites are then refused |
| `AI_COMPATIBLE_BASE_URL`, `AI_COMPATIBLE_API_KEY` | No     | Another provider that offers an OpenAI-compatible API |

Supabase provides its own address and keys to the functions automatically.
