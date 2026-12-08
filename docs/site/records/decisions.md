# Decisions

## D-1 MDX is the default post format

```yaml
date: "2026-11-14"
instead_of: "Markdown only (`index.md`)"
options:
  - name: "Keep Markdown only"
    rejected_because: "the PR gives no reason beyond the change itself; no alternative is recorded there"
reopen_if: "the in-place editor cannot be made to escape `{` and `<` in `.mdx` edits"
```

PR #277. New posts and pages are `.mdx`; existing `.md` posts keep building, and the article HTML of all 15 `.md` posts was byte-identical before and after. `.mdx` runs the same remark/rehype chain as Markdown. `remark-comment` is first in the chain so HTML-comment owner markers keep one syntax in both formats. Scripts find a post's file with `postSource()`, never a hardcoded `index.md`. Pages CMS supports one extension per collection, so "Projects" creates MDX posts (source editor, because rich text would mangle components and drop markers) and "Projects (Markdown)" edits the older posts and cannot create new ones. Known follow-up from the PR: the editor extension must escape a bare `{` or `<` in `.mdx` edits.

## D-2 Standalone pages are fragments rendered by one shell

```yaml
date: "2026-10-25"
instead_of: "self-contained `public/<kind>/<slug>/index.html` pages with the chrome injected at build"
options:
  - name: "Self-contained page plus injected chrome (the old path)"
    rejected_because: "the PRs do not give a reason; the old path stays for legacy pages and shares `applyChrome()` with the shell, so the two cannot drift"
reopen_if: "a page needs markup or scripts the fragment contract forbids"
```

PRs #176 and #189. A fragment (`src/standalone/<kind>/<slug>/`: `meta.json`, `body.html`, optional `page.css` and `page.js`) supplies content only; `StandaloneShell.astro` renders the navbar, hero, tabs, comments and footer, at `/research/<slug>/`, `/playground/<slug>/` and `/ideas/<slug>/`. The chrome pipeline was extracted from `standalone-header.ts` into `src/chrome/apply.ts`, and the extraction was proven a pure refactor by diffing `dist/`. Contract v1 is enforced by a dependency-free validator, `check:export` (#189): body is content only (no `html`, `head`, `iframe`, executable scripts or chrome markers), `page.css` is at most 4 KB with every selector prefixed by the page's `data-page`, and `page.js` exports `init`. Legacy self-contained pages still ship as-is; `split-fragment` (#203) migrates one.

## D-3 `dev/next` is a local-only mirror of master

```yaml
date: "2026-10-24"
instead_of: "previewing merged work on whatever branch is checked out"
options:
  - name: "Push dev/next to origin or use it as a PR base"
    rejected_because: "the pre-push guard refuses it; the PR gives no further reason"
reopen_if: "the dev server stops needing a checkout that tracks master"
```

PR #37. `dev/next` mirrors `origin/master` so the always-on dev server previews merged work. `pnpm sync` fast-forwards it to `origin/master`, never pushes, and deletes local branches already merged; it refuses to move if `dev/next` has local commits. A pre-push guard refuses any push of `dev/next` (`pnpm test:hooks` covers it; #280 made the test detect the guard by its message). It is never a PR base. `pnpm merge-pr <n>` squash-merges and then syncs (it refuses a red PR, #213).

## D-4 Listen speaks with the neural voice only

```yaml
date: "2026-11-14"
instead_of: "a neural voice with a browser (Web Speech) fallback and a voice picker"
options:
  - name: "Keep the browser-voice fallback"
    rejected_because: "the owner asked for the neural voice only (PR #271: \"as asked\"); no further reason is recorded"
reopen_if: "readers without WebGPU matter enough to bring a fallback back"
```

PR #271. Removed: the voice-source picker, "Use browser voice", "Switch to browser voice" and the Web Speech engine. The player shows only where WebGPU exists; a cancelled download or failed start says why and plays nothing. Trade-off stated in the PR: browsers without WebGPU (Firefox, older Safari) get no Listen player.

## D-5 One integration PR per project, opened to master

```yaml
date: "2026-11-22"
instead_of: "one PR per task"
options:
  - name: "A PR per task"
    rejected_because: "the owner's rule of 2026-11-22 forbids it; no further reason is recorded"
reopen_if: "the owner changes the rule"
```

No PR in this repo made this choice; it is the owner's working rule. Every change merges into the project's local integration branch and is pushed; the only PR is opened from that branch to master. After pushing, check whether the previous integration PR already merged and open a new one if so. `master` is protected and merged by squash.

## D-6 CI cancels superseded PR runs only, never master runs

```yaml
date: "2026-12-02"
instead_of: "`cancel-in-progress` on every event"
options:
  - name: "Cancel on every event"
    rejected_because: "a push to master could cancel an in-flight master run (gitleaks)"
  - name: "Cancel `visual-baseline.yml` runs"
    rejected_because: "each run regenerates and pushes the baseline, so a cancelled run would leave it stale"
reopen_if: "the owner changes the CI concurrency rule of 2026-11-28"
```

PR #292, applying the owner's CI concurrency rule of 2026-11-28. In `presubmit.yml`, `cancel-in-progress` is true only for `pull_request` events. `visual-baseline.yml` and `pr-conflicts.yml` use `cancel-in-progress: false`.

## D-7 Draft standalone pages are not shipped

```yaml
date: "2026-10-25"
instead_of: "shipping a Draft page with `noindex`"
options:
  - name: "Ship the page with noindex"
    rejected_because: "a noindex page still ships its design-system violations, its bundle and its URL; the page is not needed at runtime, so it is not built"
reopen_if: "a Draft page must be reviewable at a live URL"
```

PR #143. A `Draft` entry in `research.json`, `playground.json` or `ideas.json` marks a page unshipped. The `astro:build:done` hook removes its `dist/` folder before Pagefind runs, and the sitemap and Swup standalone list skip it. Dev still serves it for the owner's review. The browser checks skip Draft pages; `check:leaks` still scans their source. `pnpm test:drafts` runs in CI. First used for EcoSimulation, then voice-chat (#238).

## Script coverage: check:* and test:* against presubmit.yml

W-28. Checked with `rg` against `.github/workflows/presubmit.yml` (no workflow edited, nothing run). 37 rows: 25 `check:*`, 12 `test:*` — every `check:*` and `test:*` script in package.json.

| Script | Presubmit | Reason |
| --- | --- | --- |
| check:syntax | run (`check:syntax` step) | — |
| check:frontmatter | run (`front matter` step) | — |
| check:thumbnails | run (`thumbnails` step) | — |
| check:export | run (`export` step) | — |
| check:source-map | run (after build) | — |
| check:markers | run (after build) | — |
| check:voice | run (after build) | — |
| check:links | run (after build) | — |
| check:seo | run (`seo` step) | — |
| check:leaks | run (`leaks` step) | — |
| check:orphans | run, chained in `check:syntax` | — |
| check:navigation | run (`ci-check.sh`) | — |
| check:theme | run (`ci-check.sh`) | — |
| check:listen | run (`ci-check.sh`) | — |
| check:dates | run (`ci-check.sh`) | — |
| check:cwv | run (`ci-check.sh`) | — |
| check:standalone | run (`ci-check.sh`) | — |
| check:report-history | run (`ci-check.sh`) | — |
| check:design-system | run (`ci-check.sh`) | — |
| check:visual | run (`ci-check.sh`) | — |
| check:bundle | not run | the standalone `--check` is no CI step; CI covers freshness via `check:design-system` (bundle-fresh) |
| check:sprite | not run | the standalone `--check` is no CI step; CI covers freshness via `check:design-system` (sprite-fresh) |
| check:mobile | not run | local-only: report-only 375 px sweep, no CI step |
| check:kokoro | not run | needs internet and a real browser; excluded from `pnpm check` |
| check:a11y | not run | local-only: axe-core over a built site, needs Chrome (CHROME_PATH or playwright chromium), no CI step |
| test:tts | run (`unit tests` step) | — |
| test:drafts | run (`unit tests` step) | — |
| test:markers | run (`unit tests` step) | — |
| test:voice | run (`unit tests` step) | — |
| test:dates | run (`unit tests` step) | — |
| test:design-system | run (`unit tests` step) | — |
| test:pr-conflicts | run (`unit tests` step) | — |
| test:leaks-embedded | run (`unit tests` step) | — |
| test:split-fragment | run (`unit tests` step) | — |
| test:hooks | run (`unit tests` step) | — |
| test:merge-guard | run (`unit tests` step) | — |
| test:leaks | not run | `test-leak-rules.mjs` has no presubmit step; run by hand (`pnpm test:leaks`) |
