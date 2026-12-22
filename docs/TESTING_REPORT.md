# Testing report: Phase 1

Run on 22 December 2026, on the development PC (Windows 11, Node 22.19). These are actual results.

| Check                    | Command                | Result                |
| ------------------------ | ---------------------- | --------------------- |
| Unit and component tests | `npm test`             | 24 of 24 passed       |
| Types                    | `npm run typecheck`    | No errors             |
| Lint                     | `npm run lint`         | No errors or warnings |
| Production build         | `npm run build`        | Succeeded             |
| Real-browser test        | `npm run test:browser` | Passed                |
| Known vulnerabilities    | `npm audit`            | 0 found               |

The same real-browser test also passed against the live site, https://shikkhasetu-learn.vercel.app, on 23 December 2026. All checks also passed on GitHub Actions.

## What the tests cover

- **Binary search:** finds every number in the list, handles missing numbers and handles an empty list.
- **Sample lesson:** gives a hint after a wrong choice, moves on after a right one, and keeps progress when the language changes.
- **Pages:** landing, roadmap, unknown address and crash recovery.
- **Mobile menu:** opens, closes with Escape, and closes after navigating.
- **Real browser:** three pages at 375, 768 and 1280 pixels wide. Checks for content wider than the screen, console errors and accessibility problems (axe-core, including colour contrast), with the production security headers on.
- **Links:** every landing page link leads to a real section or page.
- **Keyboard:** the lesson can be completed in Bengali without a mouse.

## Problems found and fixed

- Running all browser pages at once caused timeouts on this 2-core PC. The script now runs two at a time.
- The background drawing crossed the headline on phones. It now appears only on wide screens.

## Not tested

- Firefox, Safari and physical phones.
- Screen readers. Automated tools find only some accessibility problems.
- Bengali and Hindi wording, which needs review by fluent readers.
- Load testing, which is planned for Phase 11.
