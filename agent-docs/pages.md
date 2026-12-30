# Pages, reports and what may be committed

Folder layout: `structure.md`. Leak rule: `../CLAUDE.md`.

## Repo contents: shipped output only (CRITICAL)

Site source, posts and images. For each report or playground: only built files (`index.html`, minified JS, WASM, CSS, fonts, page-loaded data, thumbnails). Also the SDLC doc in `docs/site/`: edit, check and publish with `arta sdlc` from `docs/site/`; never built into the site.

Not allowed: experiment, game or simulation sources (Rust, Python, TypeScript, generators, notebooks, build scripts), model weights, raw datasets, logs, debug output, unminified bundles when a minified build exists, duplicate artifact versions.

Build in the owning repo, copy only the compiled result, record the project name and build hash in the PR (never a local path). Strip source maps and unused assets; gzip-friendly formats; ask before anything over 1 MB; large models load from their public host at runtime. Before adding a file, ask whether the live page needs it at runtime. Audit `public/` for unreferenced files now and then.

## Rules

- The build injects the navbar and license footer; never hand-roll them. Standalone pages set `<html data-theme>` (light default); the navbar mounts on `<html>` before `<body>`.
- Every report, playground, idea page and exported page uses the design system (`public/design-system/`; guide https://ningsuhen.github.io/design-system/). Start from the scaffold, never from scratch.
- Page shell (the shell writes it for fragments; self-contained pages write it by hand): `<meta charset="utf-8">` and viewport meta first in `<head>`; `rd.css` linked or inline (`research.css` is a frozen alias); `<body class="rd-body">`; content in `rd-container` (872px / 54.5rem). `rd-container--wide` (73rem; fragment `"width": "wide"`) only when needed, with a comment why. Colors only via `--rd-*`. Never pick a theme from the OS or add a toggle: the injected toggle sets `data-theme`.
- Title and page heading: `· created YYYY-MM-DD · updated YYYY-MM-DD`. No host-runtime dependence; no external requests (self-contain fonts); user navigation creates real history entries.
- Math and citations: KaTeX pre-rendered into `rd-equation`, `rd-theorem`, `rd-proof`, `rd-refs`. State caveats and unvalidated results on the page.
- Diagrams: Mermaid pre-rendered to inline SVG with `public/design-system/mermaid/` (`themeCSS` on `--rd-*`, so light and dark both work). Color nodes by role: `actor`, `compute`, `memory`, `control`, `data`, `external`, plus `good`, `warn`, `bad` (Okabe-Ito `--rd-cat-*`). Never ship the Mermaid runtime or its default theme.
- Standalone pages: no iframes. Swup must not intercept standalone links (`src/layouts/Layout.astro`, `src/utils/standalone-utils.ts`).
- Comments: reports, playgrounds and ideas get a click-to-load giscus section from the injector (same repo and category as posts). Nothing loads from giscus.app before a click; opt out with `<meta name="rd-comments" content="off">`.
- Icons: Lucide (`<svg class="rd-icon"><use href="#i-name"/></svg>`). No emoji or glyph arrows as UI icons.
- `check:design-system` (CI): known violations sit in `scripts/design-system-baseline.json` with an owner (EcoSimulation, Brev, site). New violations fail. Delete an entry in the same PR once it stops firing. Never add an entry to get green: fix it, or document `<meta name="ds-allow">`. Re-exports from EcoSimulation or Brev must pass before they land.
- Before a PR: `pnpm build && CHROME_PATH=<chrome-headless-shell path> pnpm check:standalone` must pass.
