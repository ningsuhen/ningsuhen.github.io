# Work

## W-54 Repoint the 24 retired Polymarket price-history links on the AI economy report

```yaml
size: "S"
where: "src/standalone/research/ai-economy/body.html, scripts/check-external-links.mjs"
agent: "claude"
done_when: "No clob.polymarket.com/prices-history link is left in src/ or public/, and scripts/check-external-links.mjs (network run on a fresh build) lists 0 broken links"
verify: ["! rg -q 'clob\\.polymarket\\.com/prices-history' src public", "pnpm -s test:links"]
tags: ["bug"]
repro: "curl -s -o /dev/null -w '%{http_code}' https://clob.polymarket.com/prices-history prints 410"
```

The weekly External link check went red on master on 2026-12-13 (issue #282): Polymarket retired its price-history endpoint (410; the answer names the successor). Each of the 24 evidence links now points at the successor with the same token and daily buckets; all 23 distinct URLs answer 200. The no-network link check now refuses a link to a retired endpoint, so a re-export cannot bring it back through the PR gate. The EcoSimulation exporter writes these links: its next export must use the successor. It covers no requirement yet: requirements wait on Q-1.

## W-55 Link sweep: probe the full URL and confirm a failure before reporting it

```yaml
size: "M"
priority: "high"
where: "scripts/check-external-links.mjs, scripts/check-external-links.test.mjs, scripts/update-link-issue.mjs"
done_when: "The sweep probes each distinct full URL (query kept), confirms a broken or unreachable result with one GET retry, reports a final non-2xx, and fixture tests cover each rule"
verify: ["pnpm -s test:links"]
tags: ["bug"]
repro: "run node scripts/check-external-links.mjs twice on one build: on 2026-12-14 run 1 reported a 404 and run 2 a timeout, on two links that answer 200 to curl"
```

Severity: major. Found while testing W-54. (1) The sweep keys a link by origin and path (`url.origin + url.pathname`), so the query is never sent: the 24 Polymarket links are probed bare, answer 400, and count as ok. (2) Only 404, 410 and 5xx are broken; every other status passes. (3) One HEAD, no retry: two runs on one build each reported a different live link. 5 of the last 7 weekly runs are red, so a real break is hard to tell from noise. It covers no requirement yet: requirements wait on Q-1.

## W-56 Dev preview mirror: make pnpm sync work again (dev/next 99 commits behind)

```yaml
size: "S"
priority: "high"
where: "scripts/sync-dev-next.sh, scripts/test-pre-push.sh, .gitignore"
done_when: "pnpm sync fast-forwards dev/next to origin/master while untracked tool files sit in the primary checkout, a fixture test proves it, and a master merge triggers the sync"
verify: ["test \"$(git rev-list --count dev/next..origin/master)\" = 0"]
tags: ["bug"]
repro: "git rev-list --count dev/next..origin/master prints 99"
```

Severity: major. The dev server previews dev/next, which last moved on 2026-11-14 (62af43a); master is at 8956c05. `scripts/sync-dev-next.sh` refuses to move it when `git status --porcelain` of its checkout prints anything, and three untracked tool files sit in the primary checkout (`.fdignore`, `.rgignore`, `.pnpm-store/`). Merges made on GitHub never run the sync either. Also, nothing listens on port 8050 and the LaunchAgent CLAUDE.md names is not installed: restore it or drop the claim. Ignore the tool files or count tracked changes only, and run the sync when master moves. It covers no requirement yet: requirements wait on Q-1.

## W-57 check:leaks: private terms in worktrees, and every tracked file scanned

```yaml
size: "S"
priority: "high"
where: "scripts/check-public-leaks.mjs, scripts/test-leak-rules.mjs"
done_when: "check:leaks in any worktree reads the primary checkout's private term file and prints how many terms it applied; it scans every tracked text file except named fixtures; fixture tests cover both"
verify: ["pnpm -s test:leaks"]
tags: ["bug"]
repro: "pnpm check:leaks in the integration checkout ends with (no local denylist)"
```

Severity: major. `check-public-leaks.mjs` looks for `leak-denylist.local.txt` beside the script. The file is gitignored and exists only in the primary checkout, but every change is written and checked in a worktree, and CI has no copy. So the private-term rule runs nowhere a change is checked. Resolve the file through the git common dir. The scan also skips `scripts/`, the rest of `src/`, `.github/`, `.githooks/` and the root config files, all public in the repo. Checked on 2026-12-14 with the list copied into a worktree: the build, every tracked file, PR text and commit messages are clean apart from W-61. It covers no requirement yet: requirements wait on Q-1.

## W-58 Land the v3 template upgrade left staged on the sdlc-v3 branch

```yaml
size: "S"
priority: "medium"
where: "docs/site"
done_when: "sdlc.yaml says sdlc-template:v3 on integration, arta sdlc check prints no template warning, and K-2, K-3 and K-4 each cite a W- or D-"
verify: ["rg -q 'sdlc-template:v3' docs/site/sdlc.yaml"]
```

Severity: minor. The checkout of branch sdlc-v3 holds a staged, uncommitted v3 upgrade from 2026-12-11: `sdlc.yaml` (template v3), `AGENTS.md`, `records/risks.md` (K-2 reopened, K-3 cites W-2, K-4 cites D-6) and 11 lines in `verified.jsonl`. Nothing landed, so `arta sdlc check` still warns that v3 makes its rules errors. Finish it there or redo `arta sdlc upgrade --to v3` on integration; do not do both. It covers no requirement yet: requirements wait on Q-1.

## W-59 Repo settings: protection for admins, Enforce HTTPS, secret scanning

```yaml
size: "S"
priority: "high"
needs: ["Q-9"]
where: "docs/site/records/risks.md"
done_when: "gh api repos/ningsuhen/ningsuhen.github.io/branches/master/protection --jq .enforce_admins.enabled prints true; http://ningsuhen.github.io/ redirects to https; the secret-scanning alerts API no longer answers disabled; K-1 names this item"
verify: ["test \"$(gh api repos/ningsuhen/ningsuhen.github.io/branches/master/protection --jq .enforce_admins.enabled)\" = true", "gh api 'repos/ningsuhen/ningsuhen.github.io/secret-scanning/alerts?state=open' --jq length"]
```

Severity: major. (1) Q-2 is answered "Yes, enforce for admins", but on 2026-12-14 the setting is still off (`enforce_admins: false`; required checks `check` and `gitleaks`). K-1 stays open until it is on: a red PR can still be merged with the admin override, as #288 and #289 were. (2) GitHub secret scanning is disabled on this public repository (the alerts API answers "Secret scanning is disabled"), so the only secret guards are the local hooks and the CI gitleaks job. (3) The site answers plain HTTP with 200 and no redirect: the Pages setting `https_enforced` is false. (4) Hardening, unused today because every workflow sets its own permissions: the Actions token defaults to write and Actions may approve pull requests. All four are repository settings: an agent changes them only with the owner's click (Q-2 is answered; Q-9 asks for the other two; Q-2 notes the last attempt was refused). It covers no requirement yet: requirements wait on Q-1.

## W-60 Papercuts: Listen consent copy, PR-conflicts startup, merge wording, warnings

```yaml
size: "M"
priority: "low"
where: "src/components/ListenPlayer.astro, .github/workflows, CLAUDE.md, docs/site/records/decisions.md"
done_when: "Each of the ten findings in the body is fixed or has a decision record saying why not; pnpm build prints no astro-icon warning; a pull_request_target run of PR conflicts starts"
```

Severity: minor. (1) The Listen consent dialog describes "Light: CPU, about 115 MB" (`ListenPlayer.astro:104`) but its button is hidden while the CPU tier is off (`listen-player.ts:629`). (2) Every `pull_request_target` run of PR conflicts is a startup failure, 12 of 12 since 2026-12-05; the 30-minute schedule does the work. (3) CLAUDE.md and D-5 say master merges by squash; #302 to #309 are merge commits. CLAUDE.md also still asks for the retired PR footer. (4) Each build warns that `src/icons` is missing (astro-icon). (5) Three actions still target Node 20. (6) Without a terminal `pnpm dev:agent` detaches and keeps running; CLAUDE.md does not say to stop it with `pnpm astro dev stop`. (7) `deploy.yml` and `visual-baseline.yml` hold write tokens and use `pnpm/action-setup` by tag, not by commit. (8) The LPM playground fetches its 1.5 GB model from a mutable bucket URL and checks only the size; the Listen engine pins a commit and a SHA-256. (9) `check:design-system` ends with "0 page(s)" though it checks the 12 shell pages: it counts only the `public/` pages. (10) `check:kokoro` printed nothing in 7 minutes on 2026-12-14 with the machine under load: rerun it on an idle machine and make it print progress, so a hang and a slow download differ. It covers no requirement yet: requirements wait on Q-1.

## W-61 Public PR text: redact five merged PR descriptions and scan PR bodies

```yaml
size: "M"
priority: "high"
needs: ["Q-7"]
where: "scripts/check-public-leaks.mjs, scripts/merge-pr.sh, .github/workflows/presubmit.yml"
done_when: "PRs 62, 73, 76, 79 and 85 pass the leak rules and their old revisions are deleted; a PR whose title or body fails the leak rules fails a CI step; a fixture test covers it"
tags: ["bug"]
repro: "gh pr view 79 --json body --jq .body | rg -c '/Users/' prints a count above 0"
```

Severity: major (leak, low sensitivity, public since October). The no-leaks rule covers PR text, but nothing scans it. A sweep of all 307 PR titles and bodies on 2026-12-14 found five: #79 holds a local absolute path; #62, #73 and #85 quote a scan command whose pattern names a machine and a home-relative folder; #76 holds a home-relative path. Issue bodies, 69 issue comments, 5 review comments, the discussion and 4,853 lines of commit messages are clean. Editing a body leaves the old revision readable until the owner deletes it (Q-7). It covers no requirement yet: requirements wait on Q-1.

## W-62 Write the requirements the checks already enforce

```yaml
size: "M"
priority: "medium"
where: "docs/site"
done_when: "requirements.mdx is no longer status: na; each rule CI enforces has an R- record naming its check; every open W- cites the R- it covers; arta sdlc check prints no covers-no-requirement warning for open items"
verify: ["! rg -q 'status: na' docs/site/pages/requirements.mdx"]
```

Severity: minor. The document has no requirement, so none of its 62 items traces to one: each says it waits on Q-1. The vision is the owner's, but the rules the site must keep are already written in CLAUDE.md and enforced by checks: nothing published leaks, drafts never ship, standalone pages conform to the design system, comments and the voice model load only after a click, owner markers never reach the build, every published post has a thumbnail, master is never red. Record each as an R- with its check, then point the open items at them.

## W-63 CI supply chain: pin workflow actions to commit SHAs and let dependabot update them

```yaml
size: "S"
priority: "medium"
where: ".github/workflows"
done_when: "every uses: line in .github/workflows and .github/actions names a 40-character commit SHA with the version in a comment; .github/dependabot.yml has a github-actions ecosystem; deploy.yml uses the same checkout major as the other workflows"
verify: ["! rg -n 'uses: [a-z][^ ]*@v[0-9]' .github/workflows .github/actions", "rg -q 'package-ecosystem: github-actions' .github/dependabot.yml"]
```

Severity: minor. Checked on 2026-12-14: one action is pinned to a commit (`actions/github-script` in pr-conflicts.yml); every other `uses:` line names a tag that its owner can move, among them two from outside GitHub: `pnpm/action-setup@v4` and `gitleaks/gitleaks-action@v3`. deploy.yml runs `pnpm/action-setup@v4` in the job that holds `pages: write` and `id-token: write`, so a moved tag could change what the public site serves. dependabot.yml updates npm only, so no update PR would follow a pin. deploy.yml is also on `actions/checkout@v4` while the other workflows are on v6. It covers no requirement yet: requirements wait on Q-1.
