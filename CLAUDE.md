## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Git workflow

- Start every new feature on a new branch cut from `main` (`<type>/<short-description>`, e.g. `feat/manual-registration`).
- When `npm run check` passes, commit on that branch, merge it into `main` locally (no pull request), then push `main`. A ticket criterion that needs a manual check in Obsidian holds back only closing the ticket (`docs/agents/issue-tracker.md`), not the merge.

## Releases

Every release carries a changelog. `CHANGELOG.md` follows Keep a Changelog, with Korean group names (추가, 변경, 지원 중단 예정, 제거, 수정, 보안), and CI copies the version's section into the GitHub release body.

1. On a `chore/release-<version>` branch, write the `## [<version>] - <YYYY-MM-DD>` section for plugin users and its compare link at the bottom of the file. Always write it with the `write-korean-doc` skill.
2. Set the version in `manifest.json`, `package.json` and `package-lock.json`, and add it to `versions.json`. `npm run check` fails when the changelog has no section for the `manifest.json` version.
3. Merge and push `main` as above, then push a tag equal to the version, without a `v` prefix.
4. Confirm the body with `gh release view <version>`.

## Checks

- `npm run check` runs what CI runs: format check, typecheck and build, unit tests, then the smoke test against the built `main.js`. `npm test` alone skips the smoke test. `git push` runs `npm run check` first through a `simple-git-hooks` pre-push hook, so a red check blocks the push.
- To see a Svelte screen without Obsidian, run `npm run preview:shot -- <out.png> [WIDTHxHEIGHT] [SCALE] [--pull <title>]`: it renders `preview/` (sample data in `preview/fixtures.ts`) once in headless Chrome and exits. Pass a SCALE such as 3 to judge thin bars, borders or shadows. The shot pulls out the first book; `--pull` picks another book by title, and `--pull ""` pulls out none. `npm run preview` keeps a live server on http://localhost:8123 instead. Headless Chrome lays out no narrower than 500px, so a shot below that width renders the page inside an iframe from `preview/frame.html`; in the live server open http://localhost:8123/frame.html?width=390 for the same view. `preview/index.html` only imitates the Obsidian theme variables the components use, so final colors and spacing still need the dev vault.
