# Work

## W-1 Fix the two broken external links on the AI economy report (issue #282)

```yaml
phase: "1"
where: "public/research/ai-economy/"
done_when: "The weekly link check lists no Broken links for /research/ai-economy/, and issue #282 is closed."
verify: ["! rg -q 'openai-light-balance-sheet-ipo-scrutiny|ie_data.xls' public/research/ai-economy/"]
```

The weekly external-link check found two 404s on the AI economy report: a TNW article and the Shiller data spreadsheet. Replace each with a live or archived source that backs the same claim, or drop the claim. It covers no requirement yet: requirements wait on Q-1.

## W-2 Stop every fragment's page.css being inlined into every Fuwari page

```yaml
phase: "1"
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
where: "CLAUDE.md"
done_when: "CLAUDE.md's Commands section has one line per check:* script in package.json, saying what it checks, whether CI runs it, and what it needs (a build, Chrome, internet)."
verify: ["bash -c 'for s in $(jq -r \".scripts|keys[]\" package.json | rg \"^check:\"); do rg -qF \"$s\" CLAUDE.md || { echo \"missing $s\"; exit 1; }; done'"]
```

Undocumented today: check:cwv, dates, frontmatter, links, mobile, navigation, report-history, seo, syntax, visual, voice, bundle, sprite. Read each script's header and presubmit.yml; write one plain line each. Don't touch any other rule in CLAUDE.md. It covers no requirement yet: requirements wait on Q-1.

## W-5 Backfill decision records for choices already made in code

```yaml
phase: "1"
size: "M"
where: "docs/site/records/"
done_when: "decisions.md has a D record, with its PR, for each of: MDX as the default post format (#277), the fragment format for standalone pages, dev/next as a local-only branch, Kokoro neural-only Listen with no browser voice, one integration PR to master, CI cancelling superseded PR runs only (#292), Draft pages not shipped. arta sdlc check passes."
verify: ["arta sdlc check"]
```

The design doc records almost none of the choices the code already embodies. Write each as a short decision (context, choice, alternatives rejected) from the PR and the code. Facts only; never invent a reason the PR does not give, and leave the vision to Q-1. It covers no requirement yet: requirements wait on Q-1.

## W-6 Refresh the risks page from recent incidents

```yaml
phase: "1"
size: "S"
where: "docs/site/records/risks.md"
done_when: "risks.md has a K record for each live risk seen since November: admin merges on red (#288, #289), fragment CSS leaking into every page (fixed by #291, so closed), and any other risk the history shows. Each has likelihood, impact and the mitigation in place. arta sdlc check passes."
verify: ["arta sdlc check"]
```

Read the merged PRs since 2026-11-01 and the CI history; record risks that still apply, and close the ones a merged fix removed. It covers no requirement yet: requirements wait on Q-1.

## W-7 Review the PRs landed since #286 and file what they missed

```yaml
phase: "1"
size: "M"
needs: ["W-17", "W-18"]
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
done_when: "A test file feeds check-public-leaks.mjs one fixture per rule (home path, ../ escape, private host, IP, personal email, token, EXIF in an image) plus clean fixtures, and asserts each is caught or passes; pnpm test:leaks runs it and presubmit runs that script."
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
where: "package.json, pnpm-lock.yaml"
done_when: "pnpm audit --prod reports no high or critical advisory, or each remaining one is listed in the PR with why it cannot be bumped; the build and every presubmit check stay green."
verify: ["pnpm build"]
```

Patch and minor bumps only; a major bump (Astro, Svelte, Tailwind) becomes its own work item with arta sdlc found. It covers no requirement yet: requirements wait on Q-1.

## W-11 Find and remove dead code

```yaml
phase: "1"
size: "M"
where: "src/, scripts/"
done_when: "A dead-code pass (knip or ts-prune plus rg for each hit) lists unused components, utilities, scripts and CSS; the ones with no reference anywhere are removed in one change; pnpm build and pnpm astro check pass."
verify: ["pnpm astro check", "pnpm build"]
```

Fuwari ships pieces this site never uses. Keep anything Pages CMS, a script, a workflow or a standalone page loads by name; when unsure, keep it and say so in the log. It covers no requirement yet: requirements wait on Q-1.

## W-12 Run the fast check scripts in CI that CI skips

```yaml
phase: "1"
size: "M"
priority: "high"
needs: ["Q-4"]
where: ".github/workflows/presubmit.yml"
done_when: "Every check:* and test:* script is either run by presubmit.yml or named in a decision record with why not (needs internet, too slow, local-only); Presubmit stays green."
```

Several checks (check:frontmatter, check:dates, check:syntax, check:seo, test:voice, test:merge-guard among them) may exist but never run in CI. Diff package.json against presubmit.yml and add the deterministic ones to verify or test. It covers no requirement yet: requirements wait on Q-1.

## W-13 Prune the design-system baseline

```yaml
phase: "1"
size: "S"
where: "scripts/design-system-baseline.json"
done_when: "After pnpm build, check:design-system reports no baseline entry that no longer fires; stale entries are deleted; the remaining entries per owner (EcoSimulation, Brev, site) are counted in the log, and site-owned ones are filed with arta sdlc found."
verify: ["pnpm build", "pnpm check:design-system"]
```

CLAUDE.md requires an entry that stops firing to be deleted; nobody has swept the file since the fragment migration. It covers no requirement yet: requirements wait on Q-1.

## W-14 Accessibility pass on the five page types

```yaml
phase: "1"
size: "M"
where: "src/"
done_when: "axe-core in a headless browser over a built home page, a post, /research/, /playground/ and one standalone page reports no serious or critical violation in site code; the run is a script (check:a11y) with a test plan in its header."
verify: ["pnpm build", "pnpm check:a11y"]
```

No accessibility check exists. Fix violations in site components and layouts; violations inside an owner's post text or an exported page get filed for their owner, not edited. It covers no requirement yet: requirements wait on Q-1.

## W-15 Remove worktrees and branches already merged

```yaml
phase: "1"
size: "S"
priority: "low"
where: "(local worktree folder, read-write on git only)"
done_when: "Every worktree in the repo's worktree folder whose branch is merged into master, has no uncommitted change and no process with a file open in it is removed, and its local branch deleted; the log lists what was kept and why."
```

About 30 worktrees sit in that folder, most from merged PRs. Never remove one with uncommitted changes or a stash naming it; never git reset --hard; never touch dev/next or integration. It covers no requirement yet: requirements wait on Q-1.

## W-16 Scan git history for leaks and tell the owner

```yaml
phase: "1"
size: "S"
priority: "high"
where: "(history, read-only)"
done_when: "gitleaks over the full history and an rg sweep of every past blob for home paths, host names and personal email are run; the result goes to the owner as one question (arta sdlc ask) with counts and commit ids only, and nothing is rewritten."
```

CLAUDE.md: history-only leaks are reported, never rewritten without the owner's go. Keep the raw findings in .tmp/ (gitignored) and never put a found value in the doc, a commit or a PR. It covers no requirement yet: requirements wait on Q-1.

## W-17 work.md W-15 names the worktree folder (lines 177, 178, 181); check:leaks now scans docs/ and its worktree-path rule fails there

```yaml
size: "S"
where: "docs/site/records/work.md"
agent: "claude"
done_when: "W-15 names no local folder, and pnpm check:leaks passes on docs/."
```

## W-18 Voice rewrite #287 changed who speaks in first-person posts (We ran to I ran in spark-x2-6-4b; the report's assumptions to my assumptions in ai-video-for-technical-youtube) with no owner confirm marker, which CLAUDE.md requires

```yaml
size: "S"
where: "src/content/posts/"
agent: "claude"
done_when: "Each block #287 changed from we or the report to I or my carries an owner confirm marker; pnpm check:markers lists them."
```

## W-19 check:leaks scans docs/site/dist (gitignored arta build output), so .art-sync.json (host name) fails every local run and any done whose verify is check:leaks; skip docs/*/dist in SCAN_DIRS

```yaml
size: "S"
where: "scripts/check-public-leaks.mjs"
agent: "claude"
done_when: "pnpm check:leaks skips docs/*/dist and passes with the doc built locally."
```

## W-20 Bump tar to 8.x (major) or drop it: astro-icon pulls @iconify/tools which pulls tar 7 and extract-zip, leaving 20 high advisories in pnpm audit --prod (extract-zip has no patched version)

```yaml
size: "M"
where: "package.json, pnpm-lock.yaml"
agent: "claude"
done_when: "pnpm audit --prod shows no high advisory from tar or extract-zip, or the remaining ones are recorded with why; pnpm build passes."
```

## W-21 D-47: compress the project's agent docs (CLAUDE.md, .claude/ skills, commands and agent prompts): cut what current models do unprompted, merge duplicates, keep project facts, owner decisions, safety rules and incident lessons

```yaml
where: "CLAUDE.md, .claude/"
agent: "claude"
done_when: "Every changed file passes the fleet probe-doc-ab script on haiku and qwen 27b (QWEN_EP=db95); the PR body lists tokens before and after; pnpm check:leaks passes."
```

## W-22 pnpm 10 and dependency hygiene: move to pnpm 10 (overrides into pnpm-workspace.yaml, verified applied), clear or record the 5 moderate pnpm audit advisories, drop unused dependencies

```yaml
where: "package.json, pnpm-lock.yaml, pnpm-workspace.yaml, .github/, scripts/"
agent: "claude"
done_when: "packageManager is pnpm 10; pnpm why katex and lodash show the override versions; pnpm audit --prod has no high advisory and each moderate one is fixed or recorded with why; pnpm build passes."
```

## W-23 Orphan audit: remove files under public/ that no page, fragment or script references, and add pnpm check:orphans to verify so new orphans fail CI

```yaml
where: "public/, scripts/, package.json"
agent: "claude"
done_when: "pnpm check:orphans passes and runs in the verify job; every removed file is listed in the PR body; pnpm build and pnpm check:links pass."
```

## W-26 Write the Architecture and Design pages per D-55 once the owner's vision (Q-1) is answered

```yaml
where: "docs/site/pages/architecture.mdx, docs/site/pages/ui.mdx"
needs: ["Q-1"]
done_when: "architecture.mdx and ui.mdx are written (no longer status: na) and match the overview's Portfolio role and Interfaces sections."
```

Blocked on Q-1 (the owner's vision): both pages stay not-applicable until the vision exists. Once Q-1 is answered, write them to match the overview's Portfolio role and Interfaces.
