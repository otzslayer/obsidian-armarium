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

- `npm run check` runs what CI runs: format check, typecheck and build, unit tests, then the smoke test against the built `main.js`. `npm test` alone skips the smoke test. `git push` runs `npm run check` first through a `simple-git-hooks` pre-push hook, so a red check blocks the push.
- To see a Svelte screen without Obsidian, run `npm run preview:shot -- <out.png> [WIDTHxHEIGHT] [SCALE]`: it renders `preview/` (fixed sample data) once in headless Chrome and exits. Pass a SCALE such as 3 to judge thin bars, borders or shadows. `npm run preview` keeps a live server on http://localhost:8123 instead. `preview/index.html` only imitates the Obsidian theme variables the components use, so final colors and spacing still need the dev vault.
