# Frontend guide

## Where things live

| Path                     | Purpose                                                             |
| ------------------------ | ------------------------------------------------------------------- |
| `src/app/routes.tsx`     | The list of pages and who may open them. Start here                 |
| `src/app/Providers.tsx`  | Data cache and signed-in person, available to every page            |
| `src/lib/data.ts`        | `load`, `useAction` and `backend`: every request goes through these |
| `src/lib/supabase.ts`    | The database client                                                 |
| `src/components/ui/`     | Buttons, fields, messages, cards, lists, Markdown with maths        |
| `src/components/layout/` | Public header and footer, and the frame of the signed-in area       |
| `src/features/auth/`     | Log-in, registration, password reset, page guard                    |
| `src/features/student/`  | Everything under `/app`                                             |
| `src/features/teacher/`  | Everything under `/teach`                                           |
| `src/features/admin/`    | Everything under `/admin`                                           |
| `src/features/exam/`     | Important questions, for visitors and inside the app                |
| `src/features/public/`   | About, Features, Contact, Privacy, Terms                            |
| `src/styles/index.css`   | Design tokens and base styles                                       |

**Rule of thumb:** code used by one feature stays in that feature's folder. Move it to `components/` only when a second feature needs it.

## How a page works

1. `useQuery` with `load(...)` reads data. `<Loaded query={...}>` shows the loading, error and "try again" states for you.
2. `useAction` saves something, then refreshes the lists on screen. Show its error with `<ActionError>`.
3. `Page`, `Section`, `Card`, `List` and `Empty` give every page the same look.
4. Errors from the database become plain sentences in `explain()`. Never show a raw error.

`RequireUser` sends people to the right place, but it is not security. The database refuses the data itself.

`SubjectPicker` asks for a stream, a semester and a paper. Use it wherever someone must choose from all papers.

Heavy parts load only when needed: each page, charts, maths and the PDF reader.

## Design system

Colours are defined once, in the `@theme` block of `src/styles/index.css`. Tailwind turns each into classes, so `--color-navy` gives `bg-navy` and `text-navy`.

| Token     | Hex       | Use                                                                  |
| --------- | --------- | -------------------------------------------------------------------- |
| navy      | `#123B63` | Headings, main buttons                                               |
| teal      | `#167D8D` | Focus outlines, markers                                              |
| teal-deep | `#0F6674` | Teal text. Brand teal is just below the contrast requirement on mist |
| mist      | `#F2F7FA` | Page background                                                      |
| sun       | `#F2B84B` | Highlights. Never use it for text on white                           |

Headings use Plus Jakarta Sans and body text uses Inter. Noto Sans covers Bengali and Hindi. Fonts are served from our own site, and browsers download only the scripts a page uses.

**Always mark Bengali and Hindi text** with `lang="bn"` or `lang="hi"`. It sets the right line spacing and helps screen readers pronounce it.

## How the sample lesson works

1. `binarySearch.ts` runs the real algorithm and returns every step.
2. `SampleLesson.tsx` shows one step and asks which half to keep.
3. A right choice moves to the next step. A wrong one shows a hint.
4. `lessonText.ts` holds the wording in three languages.

It uses no AI and saves nothing.

## Add a page

1. Create the page in the right `src/features/` folder and wrap it in `<Page title="...">`.
2. Add it to `src/app/routes.tsx`, using the `page(...)` helper.
3. Add a test, or a step in `tests/journeys/run.ts`.
