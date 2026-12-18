# Work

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
verify: ["rg -q 'sdlc-template:v3' docs/site/sdlc.yaml"]
```

Severity: minor. The checkout of branch sdlc-v3 holds a staged, uncommitted v3 upgrade from 2026-12-11: `sdlc.yaml` (template v3), `AGENTS.md`, `records/risks.md` (K-2 reopened, K-3 cites W-2, K-4 cites D-6) and 11 lines in `verified.jsonl`. Nothing landed, so `arta sdlc check` still warns that v3 makes its rules errors. Finish it there or redo `arta sdlc upgrade --to v3` on integration; do not do both.

## W-59 Repo settings: protection for admins, Enforce HTTPS, secret scanning

```yaml
size: "S"
priority: "high"
needs: ["Q-9"]
covers: ["R-7", "R-1"]
where: "docs/site/records/risks.md"
done_when: "enforce_admins is true on master; plain http redirects to https; the secret-scanning alerts API no longer answers disabled; the Actions token defaults to read; K-1 names this item"
verify: ["test \"$(gh api repos/ningsuhen/ningsuhen.github.io/branches/master/protection --jq .enforce_admins.enabled)\" = true", "gh api 'repos/ningsuhen/ningsuhen.github.io/secret-scanning/alerts?state=open' --jq length"]
```

Severity: major. (1) Q-2 is answered "Yes, enforce for admins", but on 2026-12-14 the setting is still off (`enforce_admins: false`; required checks `check` and `gitleaks`). K-1 stays open until it is on: a red PR can still be merged with the admin override, as #288 and #289 were. (2) GitHub secret scanning is disabled on this public repository (the alerts API answers "Secret scanning is disabled"), so the only secret guards are the local hooks and the CI gitleaks job. (3) The site answers plain HTTP with 200 and no redirect: the Pages setting `https_enforced` is false. (4) Hardening, unused today because every workflow sets its own permissions: the Actions token defaults to write and Actions may approve pull requests. All four are repository settings: an agent changes them only with the owner's click (Q-2 is answered; Q-9 asks for the other two; Q-2 notes the last attempt was refused).

## W-60 Papercuts: Listen consent copy, PR-conflicts startup, merge wording, warnings

```yaml
size: "M"
priority: "low"
covers: ["R-13", "R-14"]
where: "src/components/ListenPlayer.astro, .github/workflows, CLAUDE.md, docs/site/records/decisions.md"
done_when: "Each of the ten findings in the body is fixed or has a decision record saying why not; pnpm build prints no astro-icon warning; a pull_request_target run of PR conflicts starts"
```

Severity: minor. (1) The Listen consent dialog describes "Light: CPU, about 115 MB" (`ListenPlayer.astro:104`) but its button is hidden while the CPU tier is off (`listen-player.ts:629`). (2) Every `pull_request_target` run of PR conflicts is a startup failure, 12 of 12 since 2026-12-05; the 30-minute schedule does the work. (3) CLAUDE.md and D-5 say master merges by squash; #302 to #309 are merge commits. CLAUDE.md also still asks for the retired PR footer. (4) Each build warns that `src/icons` is missing (astro-icon). (5) Three actions still target Node 20. (6) Without a terminal `pnpm dev:agent` detaches and keeps running; CLAUDE.md does not say to stop it with `pnpm astro dev stop`. (7) `deploy.yml` and `visual-baseline.yml` hold write tokens and use `pnpm/action-setup` by tag, not by commit. (8) The LPM playground fetches its 1.5 GB model from a mutable bucket URL and checks only the size; the Listen engine pins a commit and a SHA-256. (9) `check:design-system` ends with "0 page(s)" though it checks the 12 shell pages: it counts only the `public/` pages. (10) `check:kokoro` printed nothing in 7 minutes on 2026-12-14 with the machine under load: rerun it on an idle machine and make it print progress, so a hang and a slow download differ.

## W-61 Public PR text: redact five merged PR descriptions and scan PR bodies

```yaml
size: "M"
priority: "high"
needs: ["Q-7"]
covers: ["R-1"]
where: "scripts/check-public-leaks.mjs, scripts/merge-pr.sh, .github/workflows/presubmit.yml"
done_when: "PRs 62, 73, 76, 79 and 85 pass the leak rules and their old revisions are deleted; a PR whose title or body fails the leak rules fails a CI step; a fixture test covers it"
tags: ["bug"]
repro: "gh pr view 79 --json body --jq .body | rg -c '/Users/' prints a count above 0"
```

Severity: major (leak, low sensitivity, public since October). The no-leaks rule covers PR text, but nothing scans it. A sweep of all 307 PR titles and bodies on 2026-12-14 found five: #79 holds a local absolute path; #62, #73 and #85 quote a scan command whose pattern names a machine and a home-relative folder; #76 holds a home-relative path. Issue bodies, 69 issue comments, 5 review comments, the discussion and 4,853 lines of commit messages are clean. Editing a body leaves the old revision readable until the owner deletes it (Q-7).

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

Severity: minor. Checked on 2026-12-14: one action is pinned to a commit (`actions/github-script` in pr-conflicts.yml); every other `uses:` line names a tag that its owner can move, among them two from outside GitHub: `pnpm/action-setup@v4` and `gitleaks/gitleaks-action@v3`. deploy.yml runs `pnpm/action-setup@v4` in the job that holds `pages: write` and `id-token: write`, so a moved tag could change what the public site serves. dependabot.yml updates npm only, so no update PR would follow a pin. deploy.yml is also on `actions/checkout@v4` while the other workflows are on v6.

## W-64 Research and Ideas cards disagree with the pages they open

```yaml
size: "M"
priority: "medium"
needs: ["W-72"]
covers: ["R-3"]
where: "src/data/research.json, src/data/ideas.json, src/data/playground.json, src/components/EntryCards.astro, src/standalone/*/*/meta.json"
done_when: "Card title, dates and summary come from the page's meta.json, or a CI check fails when they differ; card and page use the same word for the first date"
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
draft: true
```

Severity: minor. `ArchivePanel.svelte` rows have a min height and no vertical padding, so a title that wraps touches the next row: at 1280 px the "LPM: a small model as a function call..." row, at 375 px most rows, which read as one uneven block. A filtered archive (`/archive/?tag=Rust`, `?category=Research`) looks like the full archive with fewer rows: nothing names the filter or clears it; the empty filter state already has a "Show all posts" link.

## W-67 Important numbers post: month and year in seconds are wrong

```yaml
size: "S"
priority: "medium"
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
