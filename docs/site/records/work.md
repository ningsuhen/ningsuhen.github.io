# Work

## W-26 Write the Architecture and Design pages per D-55 once the owner's vision (Q-1) is answered

```yaml
size: "L"
priority: "medium"
needs: ["Q-1"]
where: "docs/site/pages/architecture.mdx, docs/site/pages/ui.mdx"
done_when: "architecture.mdx and ui.mdx are written (no longer status: na) and match the overview's Portfolio role and Interfaces sections."
verify: ["test -f docs/site/pages/architecture.mdx && test -f docs/site/pages/ui.mdx && ! rg -q '^status: na' docs/site/pages/architecture.mdx docs/site/pages/ui.mdx"]
```

Blocked on Q-1 (the owner's vision): both pages stay not-applicable until the vision exists. It sat under done without ever being built; moved back on 2026-12-21.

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

Severity: major. (1) Q-2 is answered "Yes, enforce for admins", but on 2026-12-14 the setting is still off (`enforce_admins: false`; required checks `check` and `gitleaks`). K-1 stays open until it is on: a red PR can still be merged with the admin override, as #288 and #289 were. (2) GitHub secret scanning is disabled on this public repository (the alerts API answers "Secret scanning is disabled"), so the only secret guards are the local hooks and the CI gitleaks job. (3) The site answers plain HTTP with 200 and no redirect: the Pages setting `https_enforced` is false. (4) Hardening, unused today because every workflow sets its own permissions: the Actions token defaults to write and Actions may approve pull requests. All four are repository settings: an agent changes them only with the owner's click (Q-2 is answered; Q-9 asks for the other two; Q-2 notes the last attempt was refused). After admin enforcement is on, save one post from the in-place editor to check it still lands.

## W-61 Public PR text: redact five merged PR descriptions

```yaml
size: "S"
priority: "high"
needs: ["Q-7"]
covers: ["R-1"]
where: "docs/site/records/work.md"
done_when: "PRs 62, 73, 76, 79 and 85 pass the leak rules and their old revisions are deleted"
verify: ["mkdir -p .tmp && f=.tmp/w61-pr-event.json && for n in 62 73 76 79 85; do gh api repos/ningsuhen/ningsuhen.github.io/pulls/$n --jq \"{pull_request:{title:.title,body:.body}}\" >$f && GITHUB_EVENT_PATH=$f node scripts/check-public-leaks.mjs --pr-text || exit 1; done"]
tags: ["bug"]
repro: "gh pr view 79 --json body --jq .body | rg -c '/Users/' prints a count above 0"
```

Severity: major (leak, low sensitivity, public since October). The no-leaks rule covers PR text; the CI scan for new PRs is W-78. A sweep of all 307 PR titles and bodies on 2026-12-14 found five: #79 holds a local absolute path; #62, #73 and #85 quote a scan command whose pattern names a machine and a home-relative folder; #76 holds a home-relative path. Issue bodies, 69 issue comments, 5 review comments, the discussion and 4,853 lines of commit messages are clean. Editing a body leaves the old revision readable until the owner deletes it (Q-7).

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

## W-80 Clear the glob and minimatch audit findings; retire builder leftovers

```yaml
size: "S"
priority: "medium"
where: "pnpm-workspace.yaml, pnpm-lock.yaml"
done_when: "pnpm audit shows no glob, minimatch, domutils or postcss-selector-parser finding; the css-what findings left are explained in pnpm-workspace.yaml; build and browser checks pass in CI on the PR"
verify: ["test \"$(pnpm audit --json | jq '[.advisories[]|.module_name|select(IN(\"glob\",\"minimatch\",\"domutils\",\"postcss-selector-parser\"))]|length')\" = 0"]
```

`glob@^10` forced to 14 (only `stylus` uses it). Advisories published 2026-12-22 added `domutils` (forced to 4.1 past `css-select`) and `postcss-selector-parser` (floor 7.1.8). Audit: only `css-what` is left. Leftover worktrees checked 2026-12-22, nothing to land: Kai's 15 staged files are on master or replaced by newer text (W-56, W-68); Uma's record edits are W-72 (done); sdlc-v3 is the template v3 upgrade (W-58); Faye's 7 files are draft test scaffolds. Nothing was deleted.

## W-81 Web merges stop publishing the owner's email

```yaml
size: "S"
priority: "medium"
needs: ["Q-6"]
covers: ["R-1"]
where: "docs/site/records/questions.md"
done_when: "a merge commit made on GitHub after Q-6 is answered carries the noreply address"
verify: ["git fetch -q origin master && git log -1 --merges --format=%ae origin/master | rg -q \"@users.noreply.github.com$\""]
```

Severity: major (every web merge writes a personal address into public history, R-1). The owner's account setting, so agents only prove it. If Q-6 is answered no, close as declined. Turn it on before the next merge to master, or that merge adds one more.
