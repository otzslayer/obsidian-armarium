# Coding standards

Read during review. Rules a tool can check live in tests or config instead: the core-module import boundary is enforced by `test/core/core-boundary.test.ts`, types by `npm run typecheck`.

## Domain rules live in the core module

A rule about books, reading status, dates, ratings or quotes belongs in `src/core/`. Svelte components and Obsidian adapters import it from there and only decide how to show it.

- Flag a UI or adapter file that restates a domain rule as its own literal, e.g. a form that computes which reading statuses carry `start_date`/`end_date` while `Armarium.registerBook` computes the same thing separately. The two copies drift: one gains a status, the other doesn't.
- Pure presentation stays in the UI: labels, field order, which inputs are visible.

## Source adapters interpret, the core decides

A metadata source adapter (`src/sources/`) turns one source's response format into `SourceBook`. The core module decides what any source's book must satisfy.

- In the adapter: reading that source's own encoding, e.g. splitting YES24's `goodsSortNm` or role markers in `author`, filtering YES24 products that are not print books.
- In the core: rules every source must follow, e.g. which category list is allowed, whether a note gets a YES24 attribution, ISBN duplicate checks.
- Flag a rule that a second source (Google Books, Open Library) would have to copy into its own adapter. That copy is the drift the section above warns about.
- When a `SourceBook` field comment fixes a format (a date shape, a language code), the core checks that format before the value reaches a book note. Flag a new field or a changed comment whose format only adapters uphold: e.g. #5 first shipped `publishedDate` documented as YYYY-MM-DD while two adapters returned `1999`.

## One source for sizes shared by CSS and TS

When a Svelte component's CSS and a TS calculation both depend on a size (a box height, a padding, a ratio), the TS constant is the source and the component passes it to CSS as an inline CSS variable, e.g. `BOOK_BOX` in `src/ui/synthetic-spine.ts` reaching `Bookshelf.svelte` as `--height`.

- Flag a number written both as a TS constant and as a CSS literal, or a CSS literal a TS calculation silently assumes. A comment linking the two does not count: the copies still drift.
- Sizes only the CSS uses (gaps, borders, theme spacing) stay in the stylesheet.
