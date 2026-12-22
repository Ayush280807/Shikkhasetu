# Developer handbook

Run every command in a terminal opened in `C:\dev\shikkhasetu`. In VS Code: **Terminal > New Terminal**.

| Command                | What it does                                                            |
| ---------------------- | ----------------------------------------------------------------------- |
| `npm install`          | Downloads the packages. Run once, and again when `package.json` changes |
| `npm run dev`          | Starts the site for development. Stop it with Ctrl+C                    |
| `npm test`             | Runs the unit and component tests                                       |
| `npm run typecheck`    | Finds type mistakes                                                     |
| `npm run lint`         | Finds risky code patterns                                               |
| `npm run format`       | Tidies code layout                                                      |
| `npm run build`        | Creates the production site in `dist/`                                  |
| `npm run test:browser` | Tests the production build in Chrome or Edge. Run `npm run build` first |
| `npm run docs:pdf`     | Rebuilds the milestone PDF from the Markdown files                      |

On a PC with little memory, run these one at a time. Running the browser and unit tests together caused timeouts on the original 2-core machine.

## Before each commit

Run `npm run format`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. GitHub runs the same checks, plus the browser test, on each push to `main` and each pull request.

## Secrets

Never put a password or API key in code, chat or a commit. This repository is public. If a key ever leaks, revoke it in the provider's dashboard first, then clean up.

## Common problems

| Problem                                           | Fix                                                  |
| ------------------------------------------------- | ---------------------------------------------------- |
| `npm` is blocked by PowerShell's execution policy | Use `npm.cmd` instead, for example `npm.cmd run dev` |
| Port 5173 is in use                               | Vite picks another port. Use the address it prints   |
| `test:browser` can't find a browser               | Install Chrome or Edge                               |
