## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Git workflow

- Start every new feature on a new branch cut from `main` (`<type>/<short-description>`, e.g. `feat/manual-registration`).
- When the work is done, commit on that branch, merge it into `main` locally (no pull request), then push `main`.

## Checks

- `npm run check` runs what CI runs: format check, typecheck and build, unit tests, then the smoke test against the built `main.js`. `npm test` alone skips the smoke test.
- To see a Svelte screen without Obsidian, run `npm run preview` (serves `preview/` on http://localhost:8123 with fixed sample data) and screenshot it: `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --user-data-dir=<scratch dir> --window-size=1200,1100 --virtual-time-budget=3000 --screenshot=<out.png> http://localhost:8123/`. `preview/index.html` only imitates the Obsidian theme variables the components use, so final colors and spacing still need the dev vault.
