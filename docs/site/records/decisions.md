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

No PR in this repo made this choice; it is the owner's working rule. Every change merges into the project's local integration branch and is pushed; the only PR is opened from that branch to master. After pushing, check whether the previous integration PR already merged and open a new one if so. `master` is protected. The integration PR merges with a merge commit, never a squash (W-60, 2026-12-18): integration lives on after each merge, and a squash would leave it with commits master does not have, so every next PR would conflict. #302 to #311 already merged this way; `pnpm merge-pr` now does too.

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

## D-8 public/ ships only files with a named reason

```yaml
date: "2026-12-08"
instead_of: "deleting the files a plain reference check cannot prove"
options:
  - name: "Delete everything check:orphans cannot prove a page loads"
    rejected_because: "18 files are kept on purpose — convention-loaded assets, draft-page sources, regeneration sources, licenses and one unlinked shipped page; deleting them would break the design system, the drafts and the exports"
reopen_if: "a referencing source goes away, or a Draft page is cancelled for good"
```

W-35 audit: all 91 files under `public/` — the 90 files `check:orphans` scans plus `.well-known/tdmrep.json`, which the scan skips as a dot-directory — checked against every text source (`src`, `scripts`, `public`, `.github`, `docs/site`, `astro.config.mjs`), per file: full-path mentions, directory-key matches and resolvable path tokens, each traced to its referencing source. `pnpm check:orphans` reports zero unexplained files; no file is referenced only by `docs/site`. Nothing was removed: the other 73 files are each fetched, imported, linked or inlined by live page code, a build script or a check. The 18 below are kept on purpose; each is named with why.

| File(s) | Why kept |
| --- | --- |
| `.well-known/tdmrep.json` | W3C TDMRep opt-out served at a convention URL; `check:orphans` never scans dot-directories. Cited by `src/chrome/apply.ts` and `LICENSE`. |
| `design-system/catalog.html` | A shipped design-system page (the Control Catalog), in `check:design-system`'s a11y set; nothing links to it — readers reach it by direct URL. |
| `design-system/research.css` | The frozen compatibility alias of `rd.css`: the source self-contained exports inline (guide, CLAUDE.md), and the EcoSimulation page links it. |
| `design-system/mermaid/examples/*.mmd` (3) | Diagram sources: `pnpm render:mermaid` regenerates the SVGs; the README documents them, and `legend.mmd` doubles as a regression view. |
| `design-system/mermaid/examples/*.svg` (3) | The rendered examples; the guide inlines their content, and they stay as the rendered reference beside the sources. |
| `playground/lpm-playground/lpm/tok/QWEN3-LICENSE` | Apache-2.0 license for the vendored Qwen3 `vocab.json`/`merges.txt`; attribution, never loaded. |
| `playground/voice-chat/` (6 files) | Draft-page source, kept per D-7: the source stays in `public/`, the build removes its `dist/` while the entry is `Draft`. |
| `playground/ecosimulation/` (2 files) | Draft-page source, kept per D-7. |

The convention-listed directories (`design-system/`, `tts/`, `favicon/`) were verified file-by-file too: the guide, the listen player, `src/constants/icon.ts` and the build scripts load them. Method: a per-file scratch scan (not committed); `check:orphans` stays the permanent gate.

## D-9 check:a11y stays out of presubmit

```yaml
date: "2026-12-10"
instead_of: "running `check:a11y` in a presubmit shard"
options:
  - name: "Run axe-core in presubmit"
    rejected_because: "it needs Chrome in the runner and sweeps five page kinds in light and dark at two widths; CLAUDE.md lists it as not in CI"
reopen_if: "the owner adds a Chrome-backed shard"
```

`check:a11y` (axe-core WCAG 2.0/2.1 A+AA over home, a post, `/research/`, `/playground/` and a standalone page) runs locally with `CHROME_PATH` or the playwright chromium. Serious and critical findings in site code fail; owner content is only filed. The workflow in `presubmit.yml` does not call it.

## D-10 check:mobile stays out of presubmit

```yaml
date: "2026-12-10"
instead_of: "gating presubmit on the 375 px sweep"
options:
  - name: "Gate CI on the mobile sweep"
    rejected_because: "the check is report-only and has no pass/fail threshold, so a CI run could not fail on it; CLAUDE.md lists it as not in CI"
reopen_if: "the sweep gets a pass/fail budget"
```

`check:mobile` reports layout problems at 375 px for review. It is not part of the presubmit workflow.

## D-11 check:kokoro stays out of presubmit

```yaml
date: "2026-12-10"
instead_of: "running the Kokoro check in presubmit"
options:
  - name: "Run check:kokoro in CI"
    rejected_because: "it needs internet: the model and the ORT runtime come from Hugging Face; CLAUDE.md keeps it out of `pnpm check`"
reopen_if: "the model and runtime are vendored or cached in CI"
```

`check:kokoro` needs internet access, so it stays out of the offline presubmit run and is run by hand (CLAUDE.md: not in `pnpm check`).

### Script coverage: check:* and test:* against presubmit.yml

W-28. Checked with `rg` against `.github/workflows/presubmit.yml` (no workflow edited, nothing run). 42 rows: 25 `check:*`, 17 `test:*` — every `check:*` and `test:*` script in package.json. W-37 added the CI decision (`run in CI` / `why not`) to each `not run` row.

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
| check:bundle | not run | why not: redundant — `check:design-system` already checks bundle freshness |
| check:sprite | not run | why not: redundant — `check:design-system` already checks sprite freshness |
| check:mobile | not run | why not: local-only — report-only 375 px sweep, no pass/fail gate; see D-10 |
| check:kokoro | not run | why not: needs internet — the 105-355 MB model downloads from Hugging Face; drives a real browser; see D-11 |
| check:a11y | not run | why not: local-only: an axe sweep of five page kinds that needs Chrome in the runner; see D-9 |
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
| test:merge-guard | run (`unit tests` step), also runs `test:merge-pr` | — |
| test:merge-pr | run (`unit tests` step), chained in `test:merge-guard` | — |
| test:leaks | run (`unit tests` step), chained in `test:leaks-embedded` | — |
| test:orphans | run (`script syntax` step), chained in `check:syntax` | — |
| test:thumbnails | run (`thumbnails` step), chained in `check:thumbnails` | — |
| test:links | run (`unit tests` step), chained in `test:dates` (W-54) | — |
| test:feed | run (`unit tests` step), chained in `test:dates` | — |

## D-12 pnpm audit: 7 moderate advisories stay in build-time transitive dependencies

```yaml
date: "2026-12-10"
instead_of: "clearing all 7 moderate `pnpm audit` advisories"
options:
  - name: "Force the patched majors with `pnpm.overrides` (css-what 8, glob 13/14, minimatch 11)"
    rejected_because: "each is a breaking major bump under a consumer that pins an older major — css-select 4/5/6 require css-what 6/7, @rollup/plugin-commonjs 17, shelljs and stylus require glob 7/10, and glob 10 requires minimatch 9 — so the override risks breaking `pnpm build` (not tried) to silence advisories that never reach a browser"
  - name: "Bump the direct dependencies (astro, astro-icon, stylus, @swup/astro) so their trees pull patched transitives"
    rejected_because: "astro is pinned at 7.4.7 and the rest are at versions chosen for the build; a bump is a separate change with its own review, not a fix for shipped code"
reopen_if: "a patched css-what, glob or minimatch lands inside the consumers' existing ranges, or the owner accepts a direct-dependency bump"
```

W-53. `pnpm audit` reports 7 moderate advisories in 3 packages, all transitive build-time dependencies that never ship to the browser and run only on this repository's own trusted content. css-what (3 advisories: selector scope-escape, parser call-stack overflow, serializer call-stack exhaustion) reaches the build through css-select under astro-icon's cheerio, cssnano's svgo and astro's svgo. glob (2: AbortSignal cancellation bypass, absolute-ignore bypass when the root contains braces) and minimatch (2: globparts-amplification denial of service, `escape()` mismatch) reach it through microbundle/@swup and stylus. None has an auto-fix — `fixAvailable` is empty for every one — because each patched version is a major above what the consuming package allows, so `pnpm audit fix` cannot move them. The advisories are denial-of-service, parser-overflow and injection-into-the-consumer flaws triggered by malicious input (crafted selectors, glob patterns or paths), which a build over owner-authored files never sees. Forcing the majors was not tried; it risks the build and changes nothing in the shipped site, so each advisory is recorded here instead of patched. Revisit if a patched release lands within the existing ranges, or the owner accepts bumping astro, astro-icon, stylus or @swup/astro. Re-checked 2026-12-24 for the three css-what alerts GitHub reports: css-what 8.1.0 is ESM-only and no svgo release takes a css-select that accepts it, so the decision stands.

## D-13 Worktree cleanup archives unsure work and deletes only verifiably-merged branches

```yaml
date: "2026-12-10"
instead_of: "deleting every leftover worktree and branch in one sweep"
options:
  - name: "Delete all leftover worktrees and branches"
    rejected_because: "git cherry shows most task branches carry commits not on integration, so they are not verifiably merged; deleting them would lose unlanded work, and branch-sweep already keeps unmerged and checked-out branches"
  - name: "Archive every dirty worktree on its branch"
    rejected_because: "the pre-commit hook refuses a commit in a worktree whose design-system bundle or Lucide sprite is stale, and refreshing those needs a load-gated build; those worktrees are left in place and reported"
reopen_if: "the owner confirms which branches are squash-merged, or a build refreshes the stale design-system artifacts"
```

W-53 cleanup (owner request 2026-12-10). Removed three idle scratch worktrees — w47-a11y (cherry=0, only untracked node_modules; branch deleted), w2-scratch (a debug rollup plugin writing `.tmp` chunk lists), and `.sdlc-ready-view` (a stale W-28 view already on integration). Archived `ds/settle-report-rules` (brev-header) on its branch with a local tag `archive/ds/settle-report-rules`; its uncommitted comments-width change is not on integration. Left in place and reported: ds-dashboard, brev-arta-export, doc-ai-economy and w10-ai-economy — the hook refuses their archive commits and their uncommitted work differs from integration — plus the thirteen clean worktrees whose branches carry commits not on integration. `branch-sweep` deleted 186 local and 5 remote merged branches and kept the sixteen checked-out ones. The lead's first inventory script was wrong — it ran `git cherry` in the wrong directory and reported 0 unique commits everywhere. `git cherry` compares patch-ids and cannot detect squash-merges, so the reliable check is `gh pr list --state merged --head <branch>`: seven leftover branches' tips matched a merged PR head and were landed (worktree removed, branch deleted) — design/doc-brev-tree-benchmark #262, design/doc-brev-tree-traversal #263, fix/leak-sanitize #267, fix/ui-ds-modernize #255, listen-quiet-load #272, post-voice-rewrite #287, home-pagination-sidebar #285. Four were superseded, tagged `archive/<branch>` locally, then removed: fix/ui-fragments, fix/ui-playground and fix/ui-research sit on a design-system base (c1417e0) not on integration and edit `public/…/index.html` pages already migrated to fragments, while integration's design-system is newer (a global `.rd-figure` sticky rule covers their `.idea-fig` rule); sdlc-leaks' leak-rule test is superseded by integration's longer `test-leak-rules.mjs`, chained through `test:leaks-embedded`.

Second round (2026-12-11): `brev-arta-export`: its uncommitted brev-tree-benchmark findings (newer than integration's copy) landed on integration; branch deleted (merged), worktree removed.
`doc-ai-economy` and `w10-ai-economy`: older snapshots superseded by the ai-economy fragment migration on integration; tagged `archive/design/doc-ai-economy` and `archive/w10-ai-economy-report` locally, worktrees removed.
`ds-dashboard`: its commit is patch-equivalent to the design-system dashboard change already on master; tagged `archive/feat/ds-dashboard` locally, branch and worktree removed.

## D-14 W-60 papercuts: three findings move to their owners instead of being fixed here

```yaml
date: "2026-12-18"
instead_of: "fixing all ten W-60 findings in one item"
options:
  - name: "Bump the Node 20 actions and pin pnpm/action-setup in W-60"
    rejected_because: "W-63 pins every action to a commit SHA; pinning the current major there edits each uses: line once instead of twice"
  - name: "Pin the LPM model URL and add a SHA-256 in the exported page"
    rejected_because: "the page is a built export; the exporter would overwrite a hand edit, and the hash needs a 1.5 GB download"
reopen_if: "W-63 is dropped, or the LPM playground is re-exported without a pinned model"
```

Findings 5 (three actions on Node 20, among them `actions/setup-node@v4` and `actions/cache@v4`) and 7 (`pnpm/action-setup` by tag in the write-token jobs of deploy.yml and visual-baseline.yml) land with W-63: pin each action to the commit of its current major. Finding 8 (the LPM playground fetches its model from a mutable bucket path and checks only the size) belongs to the project that exports the playground: its next export pins the model to a revision and checks a SHA-256, as the Listen engine does. The other seven are fixed in W-60.

## D-15 W-68 finding 7: list pages keep the square site default as og:image; standalone pages take their companion post's thumb

```yaml
date: "2026-12-19"
instead_of: "giving every list page (/research/, /playground/, /ideas/, /archive/, home) a bespoke social image"
options:
  - name: "Use the site banner (2400x690) as the list pages' og:image"
    rejected_because: "social cards center-crop to about 1.91:1, which cuts the banner's right-side focal elements; the square default is a crop of the same illustration and crops cleanly"
  - name: "Use the newest post's thumbnail on each list page"
    rejected_because: "a list page represents the section, not one post; the image would change every publication and misrepresent the section"
reopen_if: "a dedicated square section image is designed, or the owner picks a different social image for list pages"
```

W-68 finding 7. Every live standalone page showed the draft-only default thumbnail as og:image even though its companion post carries its own square thumb. StandaloneShell now resolves the companion post (the data JSON's `post` field) and passes its built thumbnail URL through applyChrome to the social cards; pages without a companion post (lpm-playground) and the legacy injection path keep the default. The list pages have no single companion post, so they keep the square default — a crop of the site banner — as the site-level social image.

## D-16 W-70: navbar inline script accepted at 13.3 KB; fonts cached, CSS inline to avoid a flash

```yaml
date: "2026-12-19"
instead_of: "externalising the navbar CSS to bring the inline script under the item's 10 KB target"
options:
  - name: "Externalise the navbar CSS as a cached file"
    rejected_because: "shadow-DOM CSS cannot load synchronously, so the bar would flash unstyled at first paint; the lead accepted 13.3 KB (down from 68 KB) instead"
reopen_if: "the navbar drops shadow DOM, or the lead accepts a first-load flash for the smaller script"
```

W-70. Serving the two Roboto faces as cached /fonts/*.woff2 files instead of base64 data: URIs cut the inline navbar script from 68 KB to 13.3 KB; the remainder is the navbar's own CSS and JS, kept inline so the shadow-DOM bar renders without a flash. The done_when asked for 10 KB or less; the lead accepted 13.3 KB on 2026-12-19 and left the 3 KB gap as a follow-up rather than take a flash regression.

## D-17 Version 1 scope: finish the four open items; no new features

```yaml
date: "2026-12-21"
instead_of: "keeping the design pages and more CI checks in version 1"
options:
  - name: "A weekly dependency audit in CI"
    rejected_because: "GitHub vulnerability alerts are on, which already watches with no PRs and no CI runs"
  - name: "Run the accessibility check in CI"
    rejected_because: "adds minutes to every run on the day the owner cut CI spend; the local check stays"
  - name: "Keep the architecture and interface pages in version 1"
    rejected_because: "they wait on the vision (Q-1) and the site ships without them"
reopen_if: "the owner writes the vision, turns alerts off, or an accessibility regression reaches the live site"
```

Version 1 is W-59 (settings), W-61 and W-78 (PR text clean and scanned) and W-67 (two numbers). W-26 stays out. Brainstorm, 2026-12-21. Legs: codex failed(spawn) · agy failed(spawn_cap) · claude ok, verdict: build the PR scan and a weekly audit, drop the design pages. One verdict only, so thin. The audit and the accessibility step were dropped by the lead: the brief wrongly said nothing watched dependencies.

## D-18 Version 1 lands in two lanes, with done-tests that cannot pass early

```yaml
date: "2026-12-22"
instead_of: "leaving the done-tests and the version 1 list as they were"
options:
  - name: "Keep the list as it was"
    rejected_because: "the W-61 test read one of five pull requests and the W-80 test named two packages, so both could close while broken"
  - name: "Close version 1 now and move owner-gated items out"
    rejected_because: "the open items are leaks and safety settings"
  - name: "A weekly dependency audit in CI"
    rejected_because: "D-17: GitHub vulnerability alerts already watch"
reopen_if: "the owner leaves the questions unanswered and wants version 1 closed anyway"
```

Version 1 is W-59, W-61, W-67 and W-81, in two lanes that run side by side: site files (W-79, W-80, then W-67 once Q-10 is answered) and live settings or PR text (W-59, W-61; no build). It is finished when master is green and deployed, the settings read back live, pnpm audit shows no unexplained high, and the owner questions are answered. W-26 stays out. Brainstorm, 2026-12-22. Legs: codex failed(spawn_cap) · agy failed(spawn_cap) · claude ok O3. One verdict, so thin. Its weekly audit step was dropped: D-17 stands.
