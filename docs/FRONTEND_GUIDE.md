# Frontend guide

## Where things live

| Path                     | Purpose                                                                         |
| ------------------------ | ------------------------------------------------------------------------------- |
| `src/app/routes.tsx`     | The list of pages and who may open them. Start here                             |
| `src/app/Providers.tsx`  | Data cache and signed-in person, available to every page                        |
| `src/lib/data.ts`        | `load`, `useAction` and `backend`: requests of signed-in pages go through these |
| `src/lib/supabase.ts`    | The database client. Pages behind log-in load it before they open               |
| `src/lib/openDb.ts`      | A small client that only reads what everyone may see. Public pages use it       |
| `src/components/ui/`     | Buttons, fields, messages, cards, lists, charts, Markdown with maths            |
| `src/components/layout/` | Header and footer, menu of the signed-in area, search with Ctrl+K               |
| `src/features/auth/`     | Log-in, registration, password reset, page guard                                |
| `src/features/student/`  | Everything under `/app`                                                         |
| `src/features/teacher/`  | Everything under `/teach`                                                       |
| `src/features/admin/`    | Everything under `/admin`                                                       |
| `src/features/exam/`     | Important questions, for visitors and inside the app                            |
| `src/features/public/`   | About, Features, Contact, Privacy, Terms                                        |
| `src/prerender.tsx`      | Writes the public pages as finished HTML during the build                       |
| `src/styles/index.css`   | Design tokens and base styles                                                   |

**Rule of thumb:** code used by one feature stays in that feature's folder. Move it to `components/` only when a second feature needs it.

## How a page works

1. `useQuery` with `load(...)` reads data. `<Loaded query={...}>` shows the loading, error and "try again" states for you.
2. `useAction` saves something, then refreshes the lists on screen. Show its error with `<ActionError>`.
3. `Page`, `Section`, `Card`, `List` and `Empty` give every page the same look. `Page` also sets the title of the browser tab.
4. Errors from the database become plain sentences in `explain()`. Never show a raw error.

`RequireUser` sends people to the right place, but it is not security. The database refuses the data itself.

`SubjectPicker` asks for a stream, a semester and a paper. Use it wherever someone must choose from all papers.

## Finished pages

`npm run build` opens every public page once and saves the result as HTML. In the browser, `main.tsx` lets React take over that HTML without drawing it again.

- **The first drawing must be the same in the build and in the browser.** So a public page must not use the time, the window size or saved choices while it draws. Read those afterwards, as `useRevised` does in `ExamPages.tsx`.
- Papers are a picture of the database at the time of the build. The browser asks for the newest version right after opening, so readers see corrections at once. Search engines see them after the next deployment.
- Without the two `VITE_` values, the papers are left out and the browser asks for them.

## Design system

The idea is **a printed poster of Kolkata**: flat colours with hard edges, the blue of the river, the yellow of the taxis, the teal of the road signs and the red of the old buildings. Yellow marks what to do next. Teal marks what can be opened. The bridge stands for the name ("Setu" means bridge). The home page tells one drive over the bridge from evening to morning (`Crossing`), and every other public page has its own painted scene (`scenery`).

Colours are defined once, in `src/styles/index.css`. Tailwind turns each into classes, so `--color-surface` gives `bg-surface`. The light colours change the same names, so a page needs no extra code for them. The class `night` gives one box the dark colours on a light page. Printed pages always use the light colours.

**Display:** the colours follow the device until the person chooses light or dark. The text has three sizes. Both are in the menu **Colours and text size** and in the settings, and stay in the browser. `public/theme.js` applies them before the first drawing, and `src/lib/display.ts` changes them. Sizes in `rem` grow with the text, so do not write heights in pixels.

| Token                         | Use                                              |
| ----------------------------- | ------------------------------------------------ |
| `canvas`, `surface`, `raised` | The page, cards, and what is hovered or selected |
| `heading`, `ink`, `muted`     | Text, from strong to quiet                       |
| `line`, `edge`                | Quiet borders, and borders of controls           |
| `accent`, `accent-soft`       | Links, symbols, focus                            |
| `action`, `on-action`         | The main button of a page. Use it once per view  |
| `sun-ink`, `sun-soft`         | Warnings and what comes next                     |
| `danger`, `danger-soft`       | Errors, and buttons that delete                  |
| `mark`                        | Bars in charts                                   |
| `violet`, `leaf`, `rose`      | Tiles that tell the areas apart, never a meaning |

Text has a contrast of at least 5.5 to 1 in both sets of colours, and borders of controls at least 3 to 1. The browser test checks this.

**Movement:** the public pages tell a story while the reader scrolls (GSAP and Lenis). In the study area movement is short and answers something the person did. When the device asks for less movement, every page is complete and still. The licences are in [third party](THIRD_PARTY.md).

**Type:** headings use a wide cut of Anek Latin, body text uses Anek Latin, and Noto Sans covers Bengali and Hindi. Fonts are served from our own site, and browsers download only the scripts a page uses.

**Always mark Bengali and Hindi text** with `lang="bn"` or `lang="hi"`. It sets the right line spacing and helps screen readers pronounce it.

## How the sample lesson works

1. `binarySearch.ts` runs the real algorithm and returns every step.
2. `SampleLesson.tsx` shows one step and asks which half to keep.
3. A right choice moves to the next step. A wrong one shows a hint.
4. `lessonText.ts` holds the wording in three languages.

It uses no AI and saves nothing.

## Add a page

1. Create the page in the right `src/features/` folder and wrap it in `<Page title="...">`.
2. Add it to `src/app/routes.tsx`: `page(...)` if it works with accounts, `openPage(...)` if not.
3. For a public page, also give `Page` a description (`head={{ description: '...' }}`) and add its address to `listed` in `src/prerender.tsx`. Then it becomes a finished page and part of the sitemap.
4. For the menu, add it to `src/components/layout/areas.ts` (signed in) or `navigation.ts` (public).
5. Add a test, or a step in `tests/journeys/run.ts`.
