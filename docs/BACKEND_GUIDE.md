# Backend guide

Four Supabase Edge Functions live in `supabase/functions/`. Each has an `index.ts` that connects it to Supabase, and a `handler.ts` with the logic. Handlers use only standard web features, so tests can run them without Supabase.

| Function  | Body                                                                                                                                     | Result                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `tutor`   | `session_id`, `message`, `request_id`                                                                                                    | A stream of `text` events, then `done` (or `error`)       |
| `assist`  | `action: generate_questions`, `request_id`, `subject_id`, `topic_id`, `kinds`, `count`, `difficulty`, `language`, `make_quiz`, `minutes` | The new question ids, and the quiz id if asked for        |
| `assist`  | `action: grade_attempt`, `attempt_id`                                                                                                    | Marks written answers                                     |
| `assist`  | `action: read_image`, `request_id`, and `upload_id` or (admins) `image`                                                                  | `text`, `unclear_parts`                                   |
| `assist`  | `action: exam_answer`, `request_id`, `question_id`, `language`                                                                           | `answer`, `incomplete`. Saved answers cost nothing        |
| `assist`  | `action: test_model`, `request_id`, `slot` (admins)                                                                                      | `ok`, and `seconds` or the reason                         |
| `assist`  | `action: status` (admins)                                                                                                                | Which AI services have a key. Never the key               |
| `ingest`  | `resource_id`                                                                                                                            | Processes one batch. `worked: false` means nothing to do  |
| `account` | `confirm: "DELETE"`                                                                                                                      | Deletes the caller's files and account                    |
| `account` | `action: delete_user`, `confirm_email` or `remove_two_step`, with `user_id` (admins). Deleting also needs the email address in `confirm` | Helps or removes another person, and writes it to the log |

Shared code is in `_shared/`: `http` (allowed websites, sign-in check, size limits, errors), `control` (limits, budget, usage log, time limit), `provider` (AI companies), `language`, `chunk` and `serve` (the only file that reads secrets).

## Rules

- The functions use a key that skips Row Level Security, so **every query must be limited to the signed-in user**, or go through a database function that checks.
- Every AI call goes through `generate`, `generateJson` or `embed` in `control.ts`. Never call a provider directly.
- `generate` uses the backup model when a service is busy or down, but never after an answer has started.
- An administrator without two-step verification is treated like everyone else.
- Steps that cannot be undone call `requireRecentSignIn`: half an hour for deleting your own account, half a day for administrators.
- Steps that use no AI request but could be repeated without end call the database function `allow_action`.
- Errors for people are `AppError` with a clear message. Anything else is logged and shown as a general message.
- `request_id` makes repeated requests safe: the same id is never charged twice.

## Secrets

Set these in **Supabase > Edge Functions > Secrets**, never in code, chat or Vercel.

| Name                     | Needed | Purpose                                                    |
| ------------------------ | ------ | ---------------------------------------------------------- |
| `ALLOWED_ORIGINS`        | Yes    | Your website address. Without it, every website is refused |
| `AI_COMPATIBLE_BASE_URL` | Yes    | `https://api.groq.com/openai/v1` for Groq                  |
| `AI_COMPATIBLE_API_KEY`  | Yes    | The Groq key                                               |
| `OPENAI_API_KEY`         | No     | Only if you switch to OpenAI                               |

Supabase provides its own address and keys to the functions automatically.
