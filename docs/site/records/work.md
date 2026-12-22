# Work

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
verify: ["! gh pr view 79 --json body --jq .body | rg -q '/Users/'"]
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
