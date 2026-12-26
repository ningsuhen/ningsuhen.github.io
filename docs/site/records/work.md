# Work

## W-26 Write the Architecture and Design pages per D-55 once the owner's vision (Q-1) is answered

```yaml
size: "L"
priority: "medium"
needs: ["Q-1"]
where: "docs/site/pages/architecture.mdx, docs/site/pages/ui.mdx"
run_by: "person"
done_when: "architecture.mdx and ui.mdx are written (no longer status: na) and match the overview's Portfolio role and Interfaces sections."
verify: ["test -f docs/site/pages/architecture.mdx && test -f docs/site/pages/ui.mdx && ! rg -q '^status: na' docs/site/pages/architecture.mdx docs/site/pages/ui.mdx"]
```

Blocked on Q-1 (the owner's vision): both pages stay not-applicable until the vision exists. It sat under done without ever being built; moved back on 2026-12-21.

## W-59 Repo settings: Enforce HTTPS, secret scanning, read-only Actions token

```yaml
size: "S"
priority: "high"
needs: ["Q-9"]
covers: ["R-7", "R-1"]
where: "docs/site/records/risks.md"
run_by: "person"
done_when: "plain http redirects to https; secret scanning and push protection are on; the Actions token defaults to read and Actions may not approve pull requests; the owner's bypass on master is unchanged; K-1 names this item"
verify: ["test \"$(gh api repos/ningsuhen/ningsuhen.github.io/pages --jq .https_enforced)\" = true", "gh api 'repos/ningsuhen/ningsuhen.github.io/secret-scanning/alerts?state=open' --jq length"]
```

2026-12-24: the owner decided the admin bypass always stays (portfolio decision D-83), so item (1) below and Q-2 are dropped. Do not turn on admin enforcement.

Severity: major. (1) Dropped, see above: Q-2 is answered "Yes, enforce for admins", but on 2026-12-14 the setting is still off (`enforce_admins: false`; required checks `check` and `gitleaks`). A red PR can still be merged with the admin override, as #288 and #289 were. (2) GitHub secret scanning is disabled on this public repository (the alerts API answers "Secret scanning is disabled"), so the only secret guards are the local hooks and the CI gitleaks job. (3) The site answers plain HTTP with 200 and no redirect: the Pages setting `https_enforced` is false. (4) Hardening, unused today because every workflow sets its own permissions: the Actions token defaults to write and Actions may approve pull requests. All four are repository settings: an agent changes them only with the owner's click (Q-2 is answered; Q-9 asks for the other two; Q-2 notes the last attempt was refused).

## W-61 Public PR text: redact five merged PR descriptions

```yaml
size: "S"
priority: "high"
needs: ["Q-7"]
covers: ["R-1"]
where: "docs/site/records/work.md"
run_by: "person"
done_when: "PRs 62, 73, 76, 79 and 85 pass the leak rules and their old revisions are deleted"
verify: ["mkdir -p .tmp && f=.tmp/w61-pr-event.json && for n in 62 73 76 79 85; do gh api repos/ningsuhen/ningsuhen.github.io/pulls/$n --jq \"{pull_request:{title:.title,body:.body}}\" >$f && GITHUB_EVENT_PATH=$f node scripts/check-public-leaks.mjs --pr-text || exit 1; done"]
tags: ["bug"]
repro: "gh pr view 79 --json body --jq .body | rg -c '/Users/' prints a count above 0"
```

Severity: major (leak, low sensitivity, public since October). The no-leaks rule covers PR text; the CI scan for new PRs is W-78. A sweep of all 307 PR titles and bodies on 2026-12-14 found five: #79 holds a local absolute path; #62, #73 and #85 quote a scan command whose pattern names a machine and a home-relative folder; #76 holds a home-relative path. Issue bodies, 69 issue comments, 5 review comments, the discussion and 4,853 lines of commit messages are clean. Editing a body leaves the old revision readable until the owner deletes it (Q-7).

## W-81 Web merges stop publishing the owner's email

```yaml
size: "S"
priority: "medium"
needs: ["Q-6"]
covers: ["R-1"]
where: "docs/site/records/questions.md"
run_by: "person"
done_when: "a merge commit made on GitHub after Q-6 is answered carries the noreply address"
verify: ["git fetch -q origin master && git log -1 --merges --format=%ae origin/master | rg -q \"@users.noreply.github.com$\""]
```

Severity: major (every web merge writes a personal address into public history, R-1). The owner's account setting, so agents only prove it. If Q-6 is answered no, close as declined. Turn it on before the next merge to master, or that merge adds one more.

## W-82 CI secret scan reads every commit and fails when it reads too few

```yaml
size: "S"
priority: "high"
needs: ["W-81"]
blocked: "CI run on the integration PR, held until the owner's email box is on (W-81)"
covers: ["R-1"]
where: ".github/workflows/presubmit.yml"
done_when: "the gitleaks job reads every commit in its range, including those brought in by merges, fails when it reads fewer than the range holds, and is green on the integration PR"
verify: ["rg -q \"secret scan unproven\" .github/workflows/presubmit.yml && ! rg -q \"uses: gitleaks/gitleaks-action\" .github/workflows/presubmit.yml"]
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
verify: ["pnpm build && for i in 1 2 3 4 5; do pnpm check:navigation || exit 1; done"]
```
