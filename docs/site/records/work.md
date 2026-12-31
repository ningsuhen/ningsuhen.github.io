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

2026-12-26: open no new mergeable PR to master until this is done. PR #338 merged at 15:12 with the box still off (merge author not noreply); c4589ab (W-85) and cd08e73 (W-88) are on master with it.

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

## W-95 Publish step packs the public output and previews that exact pack privately

```yaml
size: "M"
priority: "medium"
where: "package.json, scripts, src/plugins/remark-source-map.mjs"
done_when: "a build with PUBLIC_OUTPUT=true has no edit-source meta and a build without it is unchanged; one command leak-checks the output, packs it with a SHA-256 and serves that pack on loopback from port 4400 up, never 8050; reuses check-public-leaks and astro preview; pushes and deploys nothing"
verify: ["rg -q PUBLIC_OUTPUT src scripts && pnpm test:publish"]
```
