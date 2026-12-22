# Frontend guide

## Where things live

| Path                     | Purpose                                              |
| ------------------------ | ---------------------------------------------------- |
| `src/main.tsx`           | Starts the app and loads fonts                       |
| `src/app/routes.tsx`     | The list of pages. Start here                        |
| `src/app/RootLayout.tsx` | Header, footer and focus handling around every page  |
| `src/components/ui/`     | Small reusable pieces: button link, badge, container |
| `src/components/layout/` | Header, footer, logo and shared navigation links     |
| `src/features/<name>/`   | Everything for one feature, including its tests      |
| `src/styles/index.css`   | Design tokens and base styles                        |

**Rule of thumb:** code used by one feature stays in that feature's folder. Move it to `components/` only when a second feature needs it.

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

1. Create `src/features/<name>/<Name>Page.tsx` and call `usePageTitle('...')` in it.
2. Add it to `src/app/routes.tsx`, copying the `lazy` pattern used by `/roadmap`.
3. Add a test, and add the path to `scripts/browser-check.mjs`.
