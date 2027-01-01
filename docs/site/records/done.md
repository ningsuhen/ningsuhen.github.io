# Work

## W-1 Fix the two broken external links on the AI economy report (issue #282)

```yaml
phase: "1"
size: "L"
priority: "medium"
where: "public/research/ai-economy/"
done_when: "The weekly link check lists no Broken links for /research/ai-economy/, and issue #282 is closed."
verify: ["! rg -q 'openai-light-balance-sheet-ipo-scrutiny|ie_data.xls' public/research/ai-economy/"]
```

The weekly external-link check found two 404s on the AI economy report: a TNW article and the Shiller data spreadsheet. Replace each with a live or archived source that backs the same claim, or drop the claim. It covers no requirement yet: requirements wait on Q-1.

## W-2 Stop every fragment's page.css being inlined into every Fuwari page

```yaml
phase: "1"
size: "L"
priority: "medium"
where: "src/layouts/StandaloneShell.astro"
done_when: "After pnpm build, no Fuwari page carries a fragment's page.css, and no page names a Draft fragment."
verify: ["pnpm build", "! rg -q 'data-page=' dist/about/index.html"]
```

Every Fuwari page (posts, about, archive, index) inlines the page.css of every standalone fragment, Drafts included. That costs each page a few KB and names unpublished pages. The import path is unknown: bisect a build to find it. It covers no requirement yet: requirements wait on Q-1.

## W-3 Bring README.md up to date with the repo

```yaml
phase: "1"
size: "S"
priority: "low"
needs: ["W-19"]
where: "README.md"
done_when: "Every command, path and Pages CMS collection README.md names exists in package.json, the tree and .pages.yml; it names pnpm dev:agent for agents; pnpm check:leaks passes."
verify: ["pnpm check:leaks"]
```

README.md says `pnpm check` is the type check and `pnpm preview` is how to preview, and never mentions `pnpm dev:agent` or the fragment scaffolds. Check each line against the code and fix what is wrong; keep it short. It covers no requirement yet: requirements wait on Q-1.

## W-4 Document the 13 check scripts CLAUDE.md does not name

```yaml
phase: "1"
size: "S"
priority: "medium"
where: "CLAUDE.md"
done_when: "CLAUDE.md's Commands section has one line per check:* script in package.json, saying what it checks, whether CI runs it, and what it needs (a build, Chrome, internet)."
verify: ["bash -c 'for s in $(jq -r \".scripts|keys[]\" package.json | rg \"^check:\"); do rg -qF \"$s\" CLAUDE.md || { echo \"missing $s\"; exit 1; }; done'"]
```

Undocumented today: check:cwv, dates, frontmatter, links, mobile, navigation, report-history, seo, syntax, visual, voice, bundle, sprite. Read each script's header and presubmit.yml; write one plain line each. Don't touch any other rule in CLAUDE.md. It covers no requirement yet: requirements wait on Q-1.

## W-5 Backfill decision records for choices already made in code

```yaml
phase: "1"
size: "M"
priority: "medium"
where: "docs/site/records/"
done_when: "decisions.md has a D record with its PR for each choice in the body (MDX posts, fragments, dev/next, Kokoro, integration PR, CI cancel, Drafts). arta sdlc check passes."
verify: ["arta sdlc check"]
```

The design doc records almost none of the choices the code already embodies. Write each as a short decision (context, choice, alternatives rejected) from the PR and the code. Facts only; never invent a reason the PR does not give, and leave the vision to Q-1. It covers no requirement yet: requirements wait on Q-1.

## W-6 Refresh the risks page from recent incidents

```yaml
phase: "1"
size: "S"
priority: "medium"
where: "docs/site/records/risks.md"
done_when: "risks.md has a K record, with likelihood, impact and mitigation, for each live risk since November (admin merges on red, #288/#289) and each other risk the history shows. arta sdlc check passes."
verify: ["arta sdlc check"]
```

Read the merged PRs since 2026-11-01 and the CI history; record risks that still apply, and close the ones a merged fix removed. It covers no requirement yet: requirements wait on Q-1.

## W-7 Review the PRs landed since #286 and file what they missed

```yaml
phase: "1"
size: "M"
priority: "medium"
needs: ["W-17", "W-18", "W-25"]
where: "src/, .github/, scripts/"
done_when: "Each PR merged from #286 to #292 has a short review note in the work log (arta sdlc log) saying what was read and what was found; each real defect is filed with arta sdlc found, or the note says none."
```

These merged on green with no review (D-27 allows it). Read each diff against CLAUDE.md's rules: leaks, the design system, the voice rules for #287, the CI rules for #292. Report defects, not style. It covers no requirement yet: requirements wait on Q-1.

## W-8 Unit tests for the leak checker's rules

```yaml
phase: "1"
size: "M"
priority: "high"
needs: ["Q-4"]
where: "scripts/check-public-leaks.mjs, scripts/"
done_when: "A test file gives check-public-leaks.mjs one fixture per rule plus clean fixtures; pnpm test:leaks runs it and presubmit runs that script."
verify: ["pnpm test:leaks"]
```

The checker guards the CRITICAL no-leaks rule but only its embedded-allowlist path has a test. Fixtures must use fake values (example.com, 192.0.2.x, a made-up home folder), never real ones. It covers no requirement yet: requirements wait on Q-1.

## W-9 Make check:leaks fail on image metadata

```yaml
phase: "1"
size: "S"
priority: "high"
where: "scripts/check-public-leaks.mjs"
done_when: "check:leaks fails on any image under public/ or src/content/ that carries EXIF, XMP or PNG text chunks, and passes on the current tree (strip any it finds)."
verify: ["pnpm check:leaks"]
```

CLAUDE.md bans image metadata, but whether check:leaks reads it is unverified. Check first; if it already does, prove it with a fixture (W-8) and close this. It covers no requirement yet: requirements wait on Q-1.

## W-10 Dependency audit and safe bumps

```yaml
phase: "1"
size: "S"
priority: "medium"
where: "package.json, pnpm-lock.yaml"
done_when: "pnpm audit --prod reports no high or critical advisory, or each remaining one is listed in the PR with why it cannot be bumped; the build and every presubmit check stay green."
verify: ["pnpm build"]
```

Patch and minor bumps only; a major bump (Astro, Svelte, Tailwind) becomes its own work item with arta sdlc found. It covers no requirement yet: requirements wait on Q-1.

## W-11 Find and remove dead code

```yaml
phase: "1"
size: "M"
priority: "medium"
where: "src/, scripts/"
done_when: "A dead-code pass (knip or ts-prune, plus rg per hit) lists unused code; no-reference items are removed in one change; pnpm build and pnpm astro check pass."
verify: ["pnpm astro check", "pnpm build"]
```

Fuwari ships pieces this site never uses. Keep anything Pages CMS, a script, a workflow or a standalone page loads by name; when unsure, keep it and say so in the log. It covers no requirement yet: requirements wait on Q-1.

## W-12 Run the fast check scripts in CI that CI skips

```yaml
phase: "1"
size: "M"
priority: "high"
needs: ["Q-4", "W-28"]
where: ".github/workflows/presubmit.yml"
done_when: "Every check:* and test:* script is either run by presubmit.yml or named in a decision record with why not (needs internet, too slow, local-only); Presubmit stays green."
```

Several checks (check:frontmatter, check:dates, check:syntax, check:seo, test:voice, test:merge-guard among them) may exist but never run in CI. Diff package.json against presubmit.yml and add the deterministic ones to verify or test. It covers no requirement yet: requirements wait on Q-1.

## W-13 Prune the design-system baseline

```yaml
phase: "1"
size: "S"
priority: "medium"
where: "scripts/design-system-baseline.json"
done_when: "After pnpm build, check:design-system reports no stale baseline entry; stale entries are deleted; remaining entries are counted per owner, site-owned ones filed with arta sdlc found."
verify: ["pnpm build", "pnpm check:design-system"]
```

CLAUDE.md requires an entry that stops firing to be deleted; nobody has swept the file since the fragment migration. It covers no requirement yet: requirements wait on Q-1.

## W-14 Accessibility pass on the five page types

```yaml
phase: "1"
size: "M"
priority: "medium"
where: "src/"
done_when: "axe-core over home, a post, /research/, /playground/ and one standalone page reports no serious or critical site-code violation; runs as check:a11y with a test plan in its header."
verify: ["pnpm build", "pnpm check:a11y"]
```

No accessibility check exists. Fix violations in site components and layouts; violations inside an owner's post text or an exported page get filed for their owner, not edited. It covers no requirement yet: requirements wait on Q-1.

## W-15 Remove worktrees and branches already merged

```yaml
phase: "1"
size: "S"
priority: "low"
where: "(local worktree folder, read-write on git only)"
done_when: "Every worktree whose branch is merged into master, with no uncommitted change and no open process, is removed with its local branch; the log lists what was kept and why."
```

About 30 worktrees sit in that folder, most from merged PRs. Never remove one with uncommitted changes or a stash naming it; never git reset --hard; never touch dev/next or integration. It covers no requirement yet: requirements wait on Q-1.

## W-16 Scan git history for leaks and tell the owner

```yaml
phase: "1"
size: "S"
priority: "high"
where: "(history, read-only)"
done_when: "gitleaks and an rg sweep over full history run; the owner gets one question (arta sdlc ask) with counts and commit ids only; nothing is rewritten."
```

CLAUDE.md: history-only leaks are reported, never rewritten without the owner's go. Keep the raw findings in .tmp/ (gitignored) and never put a found value in the doc, a commit or a PR. It covers no requirement yet: requirements wait on Q-1.

## W-17 W-15 names a local worktree folder; check:leaks fails on docs/

```yaml
size: "S"
priority: "medium"
where: "docs/site/records/work.md"
agent: "claude"
done_when: "W-15 names no local folder, and pnpm check:leaks passes on docs/."
```

## W-18 Voice rewrite #287 changed first-person posts with no owner confirm marker

```yaml
size: "S"
priority: "medium"
where: "src/content/posts/"
agent: "claude"
done_when: "Each block #287 changed from we or the report to I or my carries an owner confirm marker; pnpm check:markers lists them."
```

## W-19 check:leaks scans docs/site/dist; skip docs/*/dist in SCAN_DIRS

```yaml
size: "S"
priority: "medium"
where: "scripts/check-public-leaks.mjs"
agent: "claude"
done_when: "pnpm check:leaks skips docs/*/dist and passes with the doc built locally."
```

## W-20 Bump tar to 8.x or drop it: 20 high pnpm audit advisories via astro-icon

```yaml
size: "M"
priority: "medium"
where: "package.json, pnpm-lock.yaml"
agent: "claude"
done_when: "pnpm audit --prod shows no high advisory from tar or extract-zip, or the remaining ones are recorded with why; pnpm build passes."
```

## W-21 D-47: compress the project's agent docs (CLAUDE.md, skills, prompts)

```yaml
size: "L"
priority: "medium"
where: "CLAUDE.md, .claude/"
agent: "claude"
done_when: "Every changed file passes the fleet probe-doc-ab script on haiku and qwen 27b (QWEN_EP=db95); the PR body lists tokens before and after; pnpm check:leaks passes."
```

## W-22 pnpm 10 and dependency hygiene: overrides, audit advisories, unused deps

```yaml
size: "L"
priority: "medium"
where: "package.json, pnpm-lock.yaml, pnpm-workspace.yaml, .github/, scripts/"
agent: "claude"
done_when: "packageManager is pnpm 10; pnpm why katex and lodash show the override versions; pnpm audit --prod has no high advisory and each moderate one is fixed or recorded with why; pnpm build passes."
```

## W-23 Orphan audit: remove unreferenced public/ files; add check:orphans to CI

```yaml
size: "L"
priority: "medium"
where: "public/, scripts/, package.json"
agent: "claude"
done_when: "pnpm check:orphans passes and runs in the verify job; every removed file is listed in the PR body; pnpm build and pnpm check:links pass."
```

## W-24 CLAUDE.md Commands has no line for check:a11y or check:orphans; W-4's done-when loop (one line per check:* script) fails on both

```yaml
size: "S"
priority: "medium"
where: "CLAUDE.md"
```

## W-25 PR #287 merged without owner voice confirmation

```yaml
size: "M"
priority: "medium"
where: "src/content/posts/"
```

## W-28 Audit which check:* and test:* scripts CI never runs, and record why

```yaml
size: "S"
priority: "medium"
where: ".github/workflows/presubmit.yml, package.json, scripts/"
done_when: "decisions.md has one row per check:*/test:* script: run in presubmit.yml, or not run with the reason (needs internet, too slow, local-only). Rows are checked against presubmit.yml with grep, and no workflow file is edited"
```

## W-29 Fix serious and critical axe findings the a11y check reports in site code

```yaml
size: "M"
priority: "medium"
where: "src/components, src/layouts, src/standalone (not owner content)"
agent: "claude"
done_when: "check:a11y reports no serious or critical finding in site code on home, a post, /research/, /playground/ and one standalone page; owner-content findings are filed, not fixed"
```

## W-30 Fix 375 px overflow the mobile sweep reports in site code

```yaml
size: "M"
priority: "medium"
where: "src/layouts, src/styles, src/standalone (not owner content)"
agent: "claude"
done_when: "check:mobile reports no horizontal overflow in site code at 375 px on home, a post, /research/, /playground/ and one standalone page"
```

## W-32 Make the deterministic test:* scripts CI skips pass locally, so W-12 can wire them

```yaml
size: "S"
priority: "medium"
where: "scripts/"
agent: "claude"
done_when: "test:dates, test:voice, test:drafts, test:markers and test:design-system each exit 0 locally; any failure is fixed or recorded in decisions.md with its reason"
```

## W-33 Leak checker rule tests without a workflow edit

```yaml
size: "M"
priority: "medium"
where: "scripts/check-public-leaks.mjs, scripts/ (new test file), package.json"
done_when: "One test file gives check-public-leaks.mjs a fixture per rule and clean fixtures, fake values only (example.com, 192.0.2.x); package.json gets test:leaks running it; presubmit.yml untouched"
```

## W-34 Fix serious and critical axe violations in site code

```yaml
size: "M"
priority: "medium"
where: "src/components, src/pages, src/layouts, public/design-system (site code only; owner content filed, not fixed)"
done_when: "pnpm check:a11y exits 0 for site-code violations on home, a post, /research/, /playground/ and one standalone page at 1440 and 375 px, light and dark; any owner-content finding is listed in questions or the item log"
```

## W-35 Audit public/ for unreferenced files (check:orphans)

```yaml
size: "S"
priority: "medium"
where: "public/, scripts/check-orphans*"
done_when: "pnpm check:orphans reports zero unexplained files; each file kept on purpose is named with why in docs/site/records/decisions.md; unused files removed with git rm; pnpm check:standalone passes"
```

## W-36 check:mobile clean across every swept page at 375 px

```yaml
size: "M"
priority: "medium"
where: "scripts/check-mobile.mjs, src/ CSS for pages still overflowing"
done_when: "pnpm check:mobile lists zero horizontal-overflow pages across public/ HTML and shell-rendered standalone pages; fixes are CSS or markup only, no new dependencies"
```

## W-37 Record a CI decision for every check and test script presubmit.yml skips

```yaml
size: "S"
priority: "medium"
where: "docs/site/records/decisions.md, .github/workflows/presubmit.yml (read only)"
done_when: "Each check:* and test:* script not run by presubmit.yml has one decision row saying run in CI (listed as a follow-up needing the workflow scope) or why not (needs internet, too slow, local-only); no workflow file edited"
```

## W-38 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
priority: "medium"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-39 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
priority: "medium"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-40 Remove em dashes from the SDLC pages so arta build is warning-free

```yaml
size: "S"
priority: "medium"
where: "pages"
agent: "claude"
done_when: "rg finds no em dash in docs/site/pages/*.mdx and arta sdlc build prints no em-dash warning"
```

## W-41 Prove test-leak-rules.mjs covers every rule in check-public-leaks.mjs, adding fixtures for any rule it misses (W-8 part 1, no workflow edit)

```yaml
size: "S"
priority: "medium"
where: "scripts"
agent: "claude"
done_when: "each rule id in check-public-leaks.mjs has a passing and a failing fixture in test-leak-rules.mjs, fake values only; pnpm test:leaks passes"
```

## W-42 Add a failing-and-passing fixture test for check-orphans.mjs so the public/ orphan rule is proven, not assumed

```yaml
size: "S"
priority: "medium"
where: "scripts"
agent: "claude"
done_when: "scripts/test-orphans.mjs runs check-orphans.mjs on a temp tree with one orphan and one referenced file: orphan reported, referenced file not; pnpm test:orphans passes; uses fake paths only"
```

## W-43 Prove merge-pr.sh refuses a red PR (K-1 mitigation) with a fixture test, no workflow edit

```yaml
size: "S"
priority: "medium"
where: "scripts"
agent: "claude"
done_when: "a test runs merge-pr.sh against a stubbed gh returning a failing check and asserts non-zero exit without merging; pnpm test:merge-pr passes"
```

## W-44 Unit-test the thumbnail rules in check-thumbnails.mjs (size, 60 KB cap, missing file) with fixtures

```yaml
size: "S"
priority: "medium"
where: "scripts/check-thumbnails.mjs:26-38"
agent: "claude"
done_when: "A test file runs problems() on a missing, non-square, oversized and conforming fixture; pnpm test:thumbnails exits 0 and is wired as a script"
```

## W-46 Classify the 38 Q-3 history-scan commits as fixture, real or address-only, as evidence for the owner

```yaml
size: "S"
priority: "medium"
where: "scripts"
agent: "claude"
done_when: "Q-3 evidence in records/questions.md lists each id as FIXTURE, REAL or ADDRESS, with the rule that matched; no history change; the owner answer stays blank"
```

## W-47 Run check:a11y and fix serious/critical findings in site code

```yaml
size: "M"
priority: "medium"
where: "src/components, src/styles, scripts/check-a11y.mjs"
agent: "claude"
done_when: "pnpm check:a11y exits 0 on a fresh build; owner-content findings are filed, not edited"
```

## W-48 Make RSS feed image and link URLs absolute

```yaml
size: "M"
priority: "medium"
where: "src/pages/rss.xml.ts:43-58 and :133 (md posts render ./img relative); src/utils/content-utils.ts postThumbnailUrl shows image resolution"
done_when: "a unit test of the URL rewriting passes with no build; after a build rss.xml has no relative src or href"
```

## W-49 Speech: do not say version twice; speak a leading minus

```yaml
size: "S"
priority: "medium"
where: "src/scripts/tts/normalize.ts:547 and :746-754; scripts/tts-normalize.test.ts"
done_when: "pnpm test:tts passes new cases: Version v2.1.3 says version once; (-3%) says minus three percent"
```

## W-50 Add tests for speech chunking, pauses and pronunciations; fix what they find

```yaml
size: "M"
priority: "medium"
where: "src/scripts/tts/chunk.ts pauses.ts pronounce.ts; new scripts/tts-chunk.test.ts; package.json test:tts"
done_when: "pnpm test:tts runs the new file and passes, covering budget limits, sentence splitting and per-post override order"
```

## W-51 Search panel: Escape closes it and focus returns to the opener

```yaml
size: "S"
priority: "medium"
where: "src/components/Search.svelte:45-60 and :158-200"
done_when: "a browser check presses Escape and finds the panel closed with focus restored; passes on a fresh build"
```

## W-52 Escape closes the nav menu and display-settings panels on site pages

```yaml
size: "S"
priority: "medium"
where: "src/layouts"
done_when: "a browser check presses Escape and finds both panels closed with focus back on their buttons; passes on a fresh build"
```

## W-53 Clear the 7 moderate pnpm audit advisories (glob, minimatch, css-what; build-time transitive)

```yaml
size: "S"
priority: "medium"
where: "package.json, pnpm-lock.yaml"
done_when: "pnpm audit reports none, or each remaining one is named in a decision record with why; pnpm build and check:standalone pass"
```

## W-54 Repoint the 24 retired Polymarket price-history links on the AI economy report

```yaml
size: "S"
priority: "medium"
covers: ["R-8"]
where: "src/standalone/research/ai-economy/body.html, scripts/check-external-links.mjs"
agent: "claude"
done_when: "No clob.polymarket.com/prices-history link is left in src/ or public/, and scripts/check-external-links.mjs (network run on a fresh build) lists 0 broken links"
verify: ["! rg -q 'clob\\.polymarket\\.com/prices-history' src public", "pnpm -s test:links"]
tags: ["bug"]
repro: "curl -s -o /dev/null -w '%{http_code}' https://clob.polymarket.com/prices-history prints 410"
```

The weekly External link check went red on master on 2026-12-13 (issue #282): Polymarket retired its price-history endpoint (410; the answer names the successor). Each of the 24 evidence links now points at the successor with the same token and daily buckets; all 23 distinct URLs answer 200. The no-network link check now refuses a link to a retired endpoint, so a re-export cannot bring it back through the PR gate. The EcoSimulation exporter writes these links: its next export must use the successor.

## W-55 Link sweep: probe the full URL and confirm a failure before reporting it

```yaml
size: "M"
priority: "high"
covers: ["R-8"]
where: "scripts/check-external-links.mjs, scripts/check-external-links.test.mjs, scripts/update-link-issue.mjs"
done_when: "The sweep probes each distinct full URL (query kept), confirms a broken or unreachable result with one GET retry, reports a final non-2xx, and fixture tests cover each rule"
verify: ["pnpm -s test:links"]
tags: ["bug"]
repro: "run node scripts/check-external-links.mjs twice on one build: on 2026-12-14 run 1 reported a 404 and run 2 a timeout, on two links that answer 200 to curl"
```

Severity: major. Found while testing W-54. (1) The sweep keys a link by origin and path (`url.origin + url.pathname`), so the query is never sent: the 24 Polymarket links are probed bare, answer 400, and count as ok. (2) Only 404, 410 and 5xx are broken; every other status passes. (3) One HEAD, no retry: two runs on one build each reported a different live link. 5 of the last 7 weekly runs are red, so a real break is hard to tell from noise.

## W-56 Dev preview mirror: make pnpm sync work again (dev/next 99 commits behind)

```yaml
size: "S"
priority: "high"
covers: ["R-14"]
where: "scripts/sync-dev-next.sh, scripts/test-pre-push.sh, .gitignore"
done_when: "pnpm sync fast-forwards dev/next to origin/master while untracked tool files sit in the primary checkout, a fixture test proves it, and a master merge triggers the sync"
verify: ["test \"$(git rev-list --count dev/next..origin/master)\" = 0"]
tags: ["bug"]
repro: "git rev-list --count dev/next..origin/master prints 99"
```

Severity: major. The dev server previews dev/next, which last moved on 2026-11-14 (62af43a); master is at 8956c05. `scripts/sync-dev-next.sh` refuses to move it when `git status --porcelain` of its checkout prints anything, and three untracked tool files sit in the primary checkout (`.fdignore`, `.rgignore`, `.pnpm-store/`). Merges made on GitHub never run the sync either. Also, nothing listens on port 8050 and the LaunchAgent CLAUDE.md names is not installed: restore it or drop the claim. Ignore the tool files or count tracked changes only, and run the sync when master moves.

## W-57 check:leaks: private terms in worktrees, and every tracked file scanned

```yaml
size: "S"
priority: "high"
covers: ["R-1"]
where: "scripts/check-public-leaks.mjs, scripts/test-leak-rules.mjs"
done_when: "check:leaks in any worktree reads the primary checkout's private term file and prints how many terms it applied; it scans every tracked text file except named fixtures; fixture tests cover both"
verify: ["pnpm -s test:leaks"]
tags: ["bug"]
repro: "pnpm check:leaks in the integration checkout ends with (no local denylist)"
```

Severity: major. `check-public-leaks.mjs` looks for `leak-denylist.local.txt` beside the script. The file is gitignored and exists only in the primary checkout, but every change is written and checked in a worktree, and CI has no copy. So the private-term rule runs nowhere a change is checked. Resolve the file through the git common dir. The scan also skips `scripts/`, the rest of `src/`, `.github/`, `.githooks/` and the root config files, all public in the repo. Checked on 2026-12-14 with the list copied into a worktree: the build, every tracked file, PR text and commit messages are clean apart from W-61.

## W-58 Land the v3 template upgrade left staged on the sdlc-v3 branch

```yaml
size: "S"
priority: "medium"
covers: ["R-14"]
where: "docs/site"
done_when: "sdlc.yaml says sdlc-template:v3 on integration, arta sdlc check prints no template warning, and K-2, K-3 and K-4 each cite a W- or D-"
verify: ["rg -q 'sdlc-template:v[3-9]' docs/site/sdlc.yaml"]
```

Severity: minor. The checkout of branch sdlc-v3 holds a staged, uncommitted v3 upgrade from 2026-12-11: `sdlc.yaml` (template v3), `AGENTS.md`, `records/risks.md` (K-2 reopened, K-3 cites W-2, K-4 cites D-6) and 11 lines in `verified.jsonl`. Nothing landed, so `arta sdlc check` still warns that v3 makes its rules errors. Finish it there or redo `arta sdlc upgrade --to v3` on integration; do not do both.

## W-60 Papercuts: Listen consent copy, PR-conflicts startup, merge wording, warnings

```yaml
size: "M"
priority: "low"
covers: ["R-13", "R-14"]
where: "src/components/ListenPlayer.astro, .github/workflows, CLAUDE.md, docs/site/records/decisions.md"
done_when: "Each of the ten findings in the body is fixed or has a decision record saying why not; pnpm build prints no astro-icon warning; a pull_request_target run of PR conflicts starts"
```

Severity: minor. (1) The Listen consent dialog describes "Light: CPU, about 115 MB" (`ListenPlayer.astro:104`) but its button is hidden while the CPU tier is off (`listen-player.ts:629`). (2) Every `pull_request_target` run of PR conflicts is a startup failure, 12 of 12 since 2026-12-05; the 30-minute schedule does the work. (3) CLAUDE.md and D-5 say master merges by squash; #302 to #309 are merge commits. CLAUDE.md also still asks for the retired PR footer. (4) Each build warns that `src/icons` is missing (astro-icon). (5) Three actions still target Node 20. (6) Without a terminal `pnpm dev:agent` detaches and keeps running; CLAUDE.md does not say to stop it with `pnpm astro dev stop`. (7) `deploy.yml` and `visual-baseline.yml` hold write tokens and use `pnpm/action-setup` by tag, not by commit. (8) The LPM playground fetches its 1.5 GB model from a mutable bucket URL and checks only the size; the Listen engine pins a commit and a SHA-256. (9) `check:design-system` ends with "0 page(s)" though it checks the 12 shell pages: it counts only the `public/` pages. (10) `check:kokoro` printed nothing in 7 minutes on 2026-12-14 with the machine under load: rerun it on an idle machine and make it print progress, so a hang and a slow download differ.

## W-62 Write the requirements the checks already enforce

```yaml
size: "M"
priority: "medium"
covers: ["R-1", "R-2", "R-3", "R-4", "R-5", "R-6", "R-7", "R-8", "R-9", "R-10", "R-11", "R-12", "R-13", "R-14"]
where: "docs/site"
done_when: "requirements.mdx is written; each rule CI enforces has an R- record naming its check; every open W- cites its R-; arta sdlc check prints no covers-no-requirement warning for open items"
verify: ["! rg -q 'status: na' docs/site/pages/requirements.mdx"]
```

Severity: minor. The document has no requirement, so none of its items traces to one: each says it waits on Q-1. The vision is the owner's, but the rules the site must keep are already written in CLAUDE.md and enforced by checks: nothing published leaks, drafts never ship, standalone pages conform to the design system, the voice model and a standalone page's comments load only after a click (a post's comments load when the reader scrolls to them), owner markers never reach the build, every published post has a thumbnail, master is never red. Record each as an R- with its check, then point the open items at them.

## W-63 Pin workflow actions to commit SHAs and let dependabot update them

```yaml
size: "S"
priority: "medium"
covers: ["R-7"]
where: ".github/workflows"
done_when: "every uses: line in .github names a commit SHA with its version in a comment; dependabot.yml has a github-actions ecosystem; deploy.yml is on the same checkout major as the rest"
verify: ["! rg -n 'uses: [a-z][^ ]*@v[0-9]' .github/workflows .github/actions", "rg -q 'package-ecosystem: github-actions' .github/dependabot.yml"]
```

Severity: minor. Checked on 2026-12-14: one action is pinned to a commit (`actions/github-script` in pr-conflicts.yml); every other `uses:` line names a tag that its owner can move, among them two from outside GitHub: `pnpm/action-setup@v4` and `gitleaks/gitleaks-action@v3`. deploy.yml runs `pnpm/action-setup@v4` in the job that holds `pages: write` and `id-token: write`, so a moved tag could change what the public site serves. dependabot.yml updates npm only, so no update PR would follow a pin. deploy.yml is also on `actions/checkout@v4` while the other workflows are on v6. It also moves the three Node 20 actions to their current major (D-14).

## W-64 Research and Ideas cards disagree with the pages they open

```yaml
size: "M"
priority: "medium"
needs: ["W-72"]
covers: ["R-3"]
where: "src/data/research.json, src/data/ideas.json, src/data/playground.json, src/components/EntryCards.astro, src/standalone/*/*/meta.json"
done_when: "Card title, dates and summary come from the page's meta.json, or a CI check fails when they differ; card and page use the same word for the first date"
verify: ["pnpm -s check:frontmatter", "pnpm -s check:export"]
draft: true
```

Severity: major (wrong facts on a listing page). Found in the 2026-12-18 end-to-end pass on a fresh build of integration. The card lists copy each page's facts by hand and have drifted: Brev Tree Benchmark card says updated 2026-10-24, its page 2026-11-14; AI Boom Trajectories card 2026-10-24, page 2026-11-21; the decentralized-office idea card is titled "Office tools where the cloud cannot read your files" and started 2026-10-25, its page "Decentralized email and office tools, instead of Google Workspace", created 2026-10-24. The spark-x2-6-4b card and page say "We ran ... collapses to 12%" where the post says "I ran ... drops to 12%". Fix at the source: one copy of the facts (meta.json), not a per-card patch. Repro: compare each entry of `src/data/*.json` with `src/standalone/<kind>/<slug>/meta.json`.

## W-65 Site search: no empty state, junk matches, date-stuffed titles

```yaml
size: "M"
priority: "medium"
covers: ["R-9"]
where: "src/components/Search.svelte, src/integrations/standalone-header.ts"
done_when: "Query xqxqxq9 shows a No results line; standalone result titles carry no dates; the panel looks the same on standalone and Fuwari pages; a browser check covers the empty state"
verify: ["pnpm -s check:navigation"]
draft: true
```

Severity: major (a reader cannot tell a miss from a hit). Navbar search, fresh build, Chrome at 1280 px. (1) Typing `xqxqxq9` lists four pages matched on the lone letter x; `zzzqqq` lists one matched on "Z.,". There is no empty state; the in-document search on reports does say "Nothing matches." (2) Standalone results are titled with the whole document title, for example "AI Boom Trajectories · created 2026-10-17 · updated 2026-11-21". (3) Escape closes the panel but leaves the old query in the field. (4) On standalone pages the same search shows a differently styled panel: smaller type, no padding, and the page shows through under the last result. (5) Result chevrons differ in size from row to row. W-51 (done) covered Escape and focus only.

## W-66 Archive list: wrapped titles collide, and a tag filter shows no label

```yaml
size: "S"
priority: "medium"
covers: ["R-9"]
where: "src/components/ArchivePanel.svelte"
done_when: "At 375 and 1280 px a wrapped archive title keeps the same gap as a one-line row; a tag or category filter names itself and offers Show all posts"
verify: ["pnpm -s check:navigation"]
draft: true
```

Severity: minor. `ArchivePanel.svelte` rows have a min height and no vertical padding, so a title that wraps touches the next row: at 1280 px the "LPM: a small model as a function call..." row, at 375 px most rows, which read as one uneven block. A filtered archive (`/archive/?tag=Rust`, `?category=Research`) looks like the full archive with fewer rows: nothing names the filter or clears it; the empty filter state already has a "Show all posts" link.

## W-67 Important numbers post: month and year in seconds are wrong

```yaml
size: "S"
priority: "medium"
needs: ["Q-10"]
covers: ["R-11"]
where: "src/content/posts/important-numbers-every-programmer-should-know"
done_when: "Time Units gives 1 month as 2,592,000 s and 1 year as 31,536,000 s, after the owner confirms the change"
verify: ["! rg -q '18,144,000|217,728,000' src/content/posts/important-numbers-every-programmer-should-know"]
```

Severity: major (a published number is wrong). Lines 90 and 91 of the post source: 1 month = 18,144,000 s is 30 weeks, and 1 year = 217,728,000 s is twelve of those. 30 days is 2,592,000 s and 365 days is 31,536,000 s. The week line (604,800) is right. The post is the owner's from 2015: confirm with the owner before changing it.

## W-68 UI and docs papercuts from the 12-18 end-to-end pass

```yaml
size: "M"
priority: "medium"
covers: ["R-9"]
where: "README.md, src/components/Footer.astro, src/scripts/tts/listen-player.ts, scripts/new-playground.mjs, src/standalone/playground, src/layouts/StandaloneShell.astro, LICENSE, public/design-system"
done_when: "Each of the ten findings in the body is fixed or has a decision record saying why not; README names the pnpm version package.json pins"
verify: ["! rg -q 'pnpm@9' README.md"]
```

Severity: minor. (1) README says the repo pins pnpm 9.14.4; package.json pins 10.34.9. (2) The default footer has no link to `/license/` (only pages with the license block link it) and writes "All Rights Reserved" where the license block writes "All rights reserved". (3) Listen: the first sentence of a post is highlighted before Play is pressed, which reads as a text selection; after Cancel the line "Nothing downloaded. Press play to choose again." sits flush left with no padding, out of line with the Voice row. (4) Playground pages show the raw slug as eyebrow: "PLAYGROUND · LPM-PLAYGROUND", "PLAYGROUND · BREV-TREE-TRAVERSAL". (5) `new-playground.mjs` scaffolds `width: wide` for every page; the rule is wide only when needed, with a comment why. Its Next line points every caller at the dev server URL on the owner's port, which never serves a worktree. (6) LPM playground: the "WebGPU found" chip and adapter name sit in the middle of the intro paragraph. (7) `og:image` of every live standalone page and of the list pages is the draft fallback thumbnail, though each companion post has its own thumb. (8) Meta description of `/about/` is "About"; `/archive/` and home repeat the title. (9) LICENSE still gives `/ai-economy/` as the example path (now `/research/ai-economy/`), and `/license/` shows the third-party sentence twice. (10) The design-system guide's "Use it" snippet links `research.css`, the frozen alias, not `rd.css`; its h1 carries the dates at heading size and wraps mid-date. Not in W-60.

## W-69 Scaffold TODO text can ship in a published post; scaffolds accept typo flags

```yaml
size: "S"
priority: "medium"
covers: ["R-2"]
where: "scripts/check-frontmatter.mjs, scripts/check-export.mjs, scripts/new-post.js, scripts/new-playground.mjs"
done_when: "check:frontmatter fails a published post holding scaffold TODO text; check:export fails a Live fragment holding it; the scaffolds exit 1 on an unknown flag; fixtures cover each"
verify: ["pnpm -s check:frontmatter", "pnpm -s check:export"]
draft: true
```

Severity: major (placeholder text can reach the public site). 2026-12-18 end-to-end pass. `pnpm new-post zz-e2e-post`, then `draft: false` and a thumbnail: it keeps `description: "TODO: one sentence..."`, `tags: [TODO]` and the body "TODO: write this in your own voice", and check:frontmatter, check:thumbnails, check:voice all pass. The same holds for the TODO summary and body that `new-research`, `new-playground` and `new-idea` write. Separately, `pnpm new-playground --reserach slug "T"` ignores the misspelt flag and scaffolds a playground with exit 0; any unknown `--flag` does the same.

## W-70 Chrome papercuts: 68 KB inline navbar, favicon.ico 404, console noise

```yaml
size: "M"
priority: "medium"
covers: ["R-9"]
where: "src/chrome/navbar.ts, src/integrations/standalone-header.ts, public/, src/components/Search.svelte, src/components/Navbar.astro, CLAUDE.md"
done_when: "No standalone page inlines a data: font or more than 10 KB of navbar script; /favicon.ico answers 200; a page load logs nothing to the console; CLAUDE.md says where check:orphans runs"
verify: ["test -f public/favicon.ico && ! rg -q 'data:font' src/chrome/navbar.ts && ! rg -q 'console.log' src/components/Search.svelte src/components/Navbar.astro"]
```

Severity: minor. 2026-12-18 pass, live site. (1) Each of the 12 standalone pages carries the injected navbar as a 68 KB inline script, 55 KB of it two base64 Roboto faces (`navbar.ts:7`): uncacheable, so every report visit downloads it again. Fuwari pages already ship the same faces as hashed files under `/_astro/`. (2) `/favicon.ico` answers 404 with the 63 KB not-found page. (3) Every page logs three Pagefind debug lines (`Search.svelte:127-152`, `Navbar.astro:107`). (4) CLAUDE.md says check:orphans is not in CI, but CI's check:syntax runs it and its test.

## W-71 pnpm audit: two new semver ReDoS advisories, patched within range

```yaml
size: "S"
priority: "medium"
covers: ["R-7"]
where: "package.json, pnpm-lock.yaml, docs/site/records/decisions.md"
done_when: "pnpm audit lists no semver advisory; pnpm build passes; D-12's count matches what pnpm audit still reports"
verify: ["test \"$(pnpm audit --json | jq '[.advisories[] | select(.module_name==\"semver\")] | length')\" = 0"]
```

Severity: minor (dev-time only). 2026-12-18: `pnpm audit` on integration reports 13 moderate findings; D-12 accepts the glob, minimatch and css-what ones, but two semver ReDoS advisories are new: semver 7 under `@astrojs/ts-plugin` (fixed in 7.8.6) and semver 6 under `@mermaid-js/mermaid-cli` via `@babel/core` (fixed in 6.3.2). Both fixes sit inside the ranges their consumers allow, so a lockfile refresh or a scoped override should clear them, unlike D-12's majors. GitHub also counts 8 open Dependabot alerts on master.

## W-72 Card data has no schema check: a status typo ships a Draft page

```yaml
size: "S"
priority: "medium"
covers: ["R-2"]
where: "src/data, scripts/lib/draft-pages.mjs, scripts/check-frontmatter.mjs"
done_when: "A CI check fails an entry with a status outside Live, Coming soon, Draft, a date that is not a real YYYY-MM-DD, or an href or post that is not an existing page; fixtures cover each"
draft: true
```

Severity: major (an unfinished page can go public). 2026-12-18 end-to-end pass. `draftHrefs()` treats only `status` equal to "draft" (any case) as a draft, and nothing validates `src/data/*.json`. Editing the lpm-research entry to `status: "Drafted"`, `started: "2026-13-45"` and an href with no trailing slash drops `/research/lpm-research/` from the draft list, and check:frontmatter, check:export, test:drafts and check:syntax all still pass. The Pages CMS select limits status, but hand and agent edits do not go through it. W-64 covers cards drifting from meta.json, not this.

## W-73 Feed renders .md posts via markdown-it; math ships as mangled raw TeX

```yaml
size: "S"
priority: "medium"
covers: ["R-8"]
where: "src/pages/rss.xml.ts"
done_when: "Markdown posts use the same Astro render as MDX; dist/rss.xml carries no raw $$ and TeX row breaks survive"
verify: ["test -f dist/rss.xml && ! rg -q '\\$\\$' dist/rss.xml"]
```

feedHtml sends MDX through the Astro container, but sends Markdown through `new MarkdownIt()` on the raw body, which skips remark-math/KaTeX, directives and rehype. Live feed: `important-numbers-every-programmer-should-know` ships `<p>$$ \begin{align*} 2^0 &= 1\ …` (raw TeX; markdown-it collapses each `\\` row break to `\`). With `html: false`, raw HTML or `:say[]` in a future .md post would also leak as escaped text. Fix: render both kinds with `render(post)` through the container.

## W-74 Blocked localStorage breaks banner offset and hue picker

```yaml
size: "S"
priority: "medium"
covers: ["R-9"]
where: "src/layouts/Layout.astro, src/utils/setting-utils.ts"
done_when: "With storage access throwing, the banner offset is set at first paint, the hue picker mounts, and a non-numeric stored hue falls back to the default"
verify: ["pnpm -s check:navigation"]
draft: true
```

Found in code review (browser repro pending; load shed). Theme, navbar, license, doc.js and listen-player wrap storage in try/catch; these two do not. `Layout.astro:139` inline script calls `localStorage.getItem('hue')` first, so a SecurityError (site data blocked) aborts it before `--banner-height-extend` is set: the banner keeps no offset until a resize. `DisplaySettings.svelte` runs `getHue()` at init, so the picker island throws and never mounts. `getHue` also returns NaN for a garbage stored value. Repro: an init script making `localStorage` throw, then load `/`.

## W-75 Leak check misses Tailscale/CGNAT, link-local and IPv6 private IPs

```yaml
size: "S"
priority: "medium"
covers: ["R-1"]
where: "scripts/check-public-leaks.mjs"
done_when: "private-ip also flags CGNAT/Tailscale (100.64/10), link-local v4 (169.254/16), IPv6 ULA (fc00/7) and link-local (fe80/10), each with a canary; dist and sources stay clean"
verify: ["a=100; b=169; u=fd7a; l=fe80; for ip in \"$a.101.102.103\" \"$u:115c:a1e0::1\" \"$b.254.1.2\" \"$l::1\"; do mkdir -p .tmp/v-ip && echo \"<p>host $ip</p>\" > .tmp/v-ip/a.html && ! node scripts/check-public-leaks.mjs .tmp/v-ip >/dev/null || exit 1; done"]
```

Probed per category with one-file fixtures (`.tmp/e2e/leak-probe.sh`): home paths (mac, linux, windows, `~/`), RFC 1918 IPs, loopback ports, `.local`/`.lan`/`ts.net` hosts, emails, `../` links, AWS/GitHub/HF/OpenAI/Anthropic/Slack/JWT/PEM secrets and PNG/JPEG text chunks all fail as they should. Addresses in these ranges pass clean: Tailscale/CGNAT v4, Tailscale IPv6 (fd7a prefix), 169.254 link-local and fe80 link-local. The `private-ip` regex (line 48) covers RFC 1918 only, though the checker already treats `ts.net` hosts as internal. No literal addresses here: the checker scans docs/site.

## W-76 Clear the new audit advisories: parse5 (high) and css-what (moderate)

```yaml
size: "S"
priority: "medium"
covers: ["R-7"]
where: "package.json, pnpm-workspace.yaml, pnpm-lock.yaml, scripts/split-fragment.mjs"
done_when: "pnpm audit reports no parse5 advisory, css-what is cleared or its reason is written in pnpm-workspace.yaml, pnpm split-fragment still runs, and presubmit passes"
verify: ["pnpm audit --json > .tmp/audit.json; jq -e '.advisories' .tmp/audit.json >/dev/null && ! jq -r '.advisories[].module_name' .tmp/audit.json | rg -qx parse5", "rg -q 'css-what' pnpm-workspace.yaml"]
```

`pnpm audit` on 2026-12-21 reports 10 advisories. parse5 7.3.0 (high) is a direct, exact-pinned dependency used only by `scripts/split-fragment.mjs`; the fix is 8.1.1 or later. css-what 6.2.2 (three moderate) is a build-time transitive of svgo; the fix is 8.1.0 or later. The glob and minimatch ones are already accepted (W-22, note in `pnpm-workspace.yaml`). If css-select cannot take css-what 8, say so in that note instead of forcing it.

## W-77 CI: the playwright-env action still runs actions/cache v4 on Node 20

```yaml
size: "S"
priority: "medium"
covers: ["R-7"]
where: ".github/actions/playwright-env/action.yml"
done_when: "The action pins the same actions/cache commit as presubmit.yml and a presubmit run shows no Node 20 warning"
verify: ["! rg -q 'actions/cache@[0-9a-f]+ # v4' .github"]
```

Presubmit on master warns that `actions/cache` v4.3.0 targets Node 20, which the runners force onto Node 24. The workflows already pin v6.1.0; only the composite action was missed, because Dependabot's `directory: /` did not look in `.github/actions/*`. Dependabot was turned off on 2026-12-21 (owner request, PR 327), so action pins are now updated by hand.

## W-78 Scan PR titles and descriptions for leaks in CI

```yaml
size: "M"
priority: "high"
covers: ["R-1"]
where: ".github/workflows/pr-text.yml, scripts/check-public-leaks.mjs, scripts/test-pr-text.mjs, package.json"
done_when: "pr-text runs the leak rules on PR title and body (open, edit, reopen, push), prints rule names only, installs nothing, cancels superseded runs; test:pr-text passes; green on the PR"
verify: ["pnpm -s test:pr-text", "rg -q edited .github/workflows/pr-text.yml"]
```

Split from W-61; needs no owner answer. Own workflow: `presubmit.yml` does not rerun on description edits. Title and body are untrusted: pass them as environment variables, never interpolated into shell. `contents: read` only. Making the check required is a repository setting and needs the owner's yes (not Q-9). Run the rules locally before opening a PR: CI sees the text once it is public.

## W-79 Sync agent installs dependencies under launchd

```yaml
size: "S"
priority: "high"
where: "scripts/lib/ensure-deps.sh, scripts/test-sync-dev-next.sh"
done_when: "ensure_deps finds pnpm through nvm when PATH has none; test:sync covers it and passes; a run with launchd's bare PATH installs"
verify: ["pnpm -s test:sync"]
```

Severity: major (the local preview's dependencies stopped updating). The sync agent runs under launchd with `PATH=/usr/bin:/bin:/usr/sbin:/sbin`; `pnpm` lives under nvm, so `ensure_deps` fails with "command not found" whenever the lockfile changes, and the script still exits 0. Load nvm in the shared helper, as `dev-server.sh` does: no `PATH` line in the plist (it would pin one node version) and no reinstall.

After the merge: check the sync log once for a successful install in the primary checkout.

## W-80 Clear the glob and minimatch audit findings; retire builder leftovers

```yaml
size: "S"
priority: "medium"
where: "pnpm-workspace.yaml, pnpm-lock.yaml"
done_when: "pnpm audit shows no glob, minimatch, domutils or postcss-selector-parser finding; the css-what findings left are explained in pnpm-workspace.yaml; build and browser checks pass in CI on the PR"
verify: ["test \"$(pnpm audit --json | jq '[.advisories[]|.module_name|select(IN(\"glob\",\"minimatch\",\"domutils\",\"postcss-selector-parser\"))]|length')\" = 0"]
```

`glob@^10` forced to 14 (only `stylus` uses it). Advisories published 2026-12-22 added `domutils` (forced to 4.1 past `css-select`) and `postcss-selector-parser` (floor 7.1.8). Audit: only `css-what` is left. Leftover worktrees checked 2026-12-22, nothing to land: Kai's 15 staged files are on master or replaced by newer text (W-56, W-68); Uma's record edits are W-72 (done); sdlc-v3 is the template v3 upgrade (W-58); Faye's 7 files are draft test scaffolds. Nothing was deleted.

## W-82 CI secret scan reads every commit and fails when it reads too few

```yaml
size: "S"
priority: "high"
needs: ["W-81"]
covers: ["R-1"]
where: ".github/workflows/presubmit.yml"
done_when: "the gitleaks job reads every commit in its range, including those brought in by merges, fails when it reads fewer than the range holds, and is green on the integration PR"
verify: ["rg -q \"secret scan unproven\" .github/workflows/presubmit.yml && ! rg -q \"uses: gitleaks/gitleaks-action\" .github/workflows/presubmit.yml"]
```

## W-83 Re-check the three css-what advisories against D-12 (no dependency change)

```yaml
size: "S"
priority: "low"
covers: ["R-7"]
where: "docs/site/records/decisions.md"
done_when: "D-12 records a dated re-check of the three css-what alerts; no dependency changes and the advisories stay until D-12 reopens"
verify: ["rg -q \"Re-checked 2026-12-24 for the three css-what\" docs/site/records/decisions.md"]
```

## W-84 Site CLAUDE.md: list the pr-text workflow and describe the preview server as it really runs

```yaml
size: "S"
priority: "low"
where: "CLAUDE.md"
done_when: "CLAUDE.md names the pr-text workflow in its CI bullet, and its dev server lines say a local service supervisor (name no private tool) runs scripts/dev-server.sh on port 8050, replacing the old LaunchAgent wording, once that port answers"
verify: ["rg -q \"pr-text\" CLAUDE.md"]
```

## W-85 Weekly link check: cite the archived copy of the Reuters data-centre lease article (issue #282)

```yaml
size: "S"
priority: "medium"
where: "src/standalone/research/ai-economy/body.html"
done_when: "The Reuters link in the AI economy evidence ledger points at web.archive.org/web/20250328102540 of the same article, the page's updated date is current, the link checker is unchanged, and pnpm check:leaks passes"
verify: ["rg -q 'web.archive.org/web/20250328102540/https://www.reuters.com/technology/microsoft-pulls-back' src/standalone/research/ai-economy/body.html && ! rg -q 'href=\"https://www.reuters.com/technology/microsoft-pulls-back' src/standalone/research/ai-economy/body.html"]
```

## W-86 Secret scan: read the files git calls binary

```yaml
size: "S"
priority: "high"
covers: ["R-1"]
where: ".githooks/_common.sh, .githooks/pre-commit, .githooks/pre-push, .github/workflows/presubmit.yml, scripts/test-secret-scan.sh, package.json"
done_when: "A made-up key in a file git calls binary (a NUL byte, UTF-16, or marked -diff) is refused by pre-commit, pre-push and the CI scan; a clean binary file and the removal of a key are not refused; the test fails against the old hooks"
verify: ["sh scripts/test-secret-scan.sh"]
verify_on: "linux"
```

## W-87 Publish the site only after master's full check run is green, and run the full checks on integration pushes

```yaml
size: "S"
priority: "medium"
done_when: "A push to master runs the full presubmit and the deploy follows only a green run; an integration push runs the same jobs without adding required status names; the three workflows pass actionlint; a security review passes before it lands."
verify: ["actionlint .github/workflows/deploy.yml .github/workflows/presubmit.yml .github/workflows/full-run.yml && rg -q \"workflow_run.conclusion == 'success'\" .github/workflows/deploy.yml && rg -q \"workflow_run.event == 'push'\" .github/workflows/deploy.yml"]
```

## W-88 Navigation check fails now and then: the /about/ heading sits 10px lower after in-site navigation than on a fresh load

```yaml
size: "S"
priority: "medium"
done_when: "The 10px difference on /about/ is explained and fixed in the page or in the check, and the navigation check passes five runs in a row."
verify: ["node --check scripts/check-navigation.mjs && rg -q getAnimations scripts/check-navigation.mjs"]
```

## W-89 Visual check passes when its baseline fetch fails

```yaml
size: "S"
priority: "medium"
where: ".github/workflows/presubmit.yml"
done_when: "A missing visual-baseline branch still passes; any other fetch failure fails the step"
verify: ["rg -qF 'exit \"$rc\"' .github/workflows/presubmit.yml"]
```

## W-90 Publish step: private preview of the built site, then push those exact files to a target repository

```yaml
size: "M"
priority: "high"
where: "scripts/publish-site.mjs, src/pages/posts"
done_when: "A public-output build has no edit-source meta tag and the default build is unchanged; pack writes the built files and their SHA-256; preview serves exactly those files on this machine only, never port 8050; publish pushes only that hash after the leak check passes, to a target set in an untracked local file; with no target it refuses and changes nothing; tests run against a temporary bare repository"
verify: ["node --test scripts/publish-site.test.mjs"]
```

## W-92 Secret scan fails on a newly created branch

```yaml
size: "S"
priority: "medium"
where: ".github/workflows/presubmit.yml, .githooks/_common.sh, .githooks/pre-push, scripts/test-secret-scan.sh"
done_when: "a push that creates a branch scans that branch's new commits and passes when they are clean; a planted test secret still fails it; the new-branch range is one function, scan_range, that the workflow, the pre-push hook and the test all use"
verify: ["rg -q scan_range .githooks/_common.sh && rg -q scan_range .github/workflows/presubmit.yml && rg -q scan_range scripts/test-secret-scan.sh && sh scripts/test-secret-scan.sh"]
```

A push that creates a branch carries an all-zero `before`, so the job's `before..sha` range cannot be read and the scan fails with nothing wrong. The pre-push hook already handles the same case for an all-zero remote commit: move that into `scan_range` in `.githooks/_common.sh`, which the job already sources, and use it in both places; no new file. In the job, scan the commits the new branch adds over the default branch; when that is empty, or the new branch is the default branch, scan everything reachable from the pushed commit. The range must never come out empty, and the commit-count check stays. This is a guard change: the reviewer reads it for anything it would stop reading.

## W-93 Secret scan reads nothing when a push has no before commit

```yaml
size: "S"
priority: "medium"
where: ".githooks/_common.sh, scripts/test-secret-scan.sh"
done_when: "with an empty before the CI job's scan_range reads at least one commit, as for a new branch; test-secret-scan.sh covers an empty before with a planted key that fails. Latent: no trigger sends an empty before today."
verify: ["sh -c \". .githooks/_common.sh && test -n \\\"\\$(git rev-list -n 1 \\$(scan_range --never-empty \\\"\\\" HEAD origin/master))\\\" && rg -q \\\"empty before\\\" scripts/test-secret-scan.sh && sh scripts/test-secret-scan.sh\""]
```

## W-94 Clear the glob and minimatch advisories published 2026-12-30

```yaml
size: "S"
priority: "medium"
where: "pnpm-workspace.yaml, pnpm-lock.yaml"
done_when: "pnpm audit reports no glob or minimatch finding; css-what stays as D-12 records it; presubmit passes"
verify: ["test \"$(pnpm audit --json | jq '[.advisories[]|select(.module_name==\"glob\" or .module_name==\"minimatch\")]|length')\" = 0"]
```
