# Questions

## Q-1 What is the site for: its vision, readers and what success looks like?

```yaml
recommendation: "Write two or three sentences in your own words; agents will not draft the vision for you."
options: ["Write it now", "Leave the overview without a vision for now"]
other: true
```

The overview page has no vision yet. A personal site's purpose, who it is for and how you judge it are yours to state, so this doc leaves them empty until you answer.

## Q-2 Enforce branch protection for admins on master, so no PR merges with a red check?

```yaml
state: "answered"
recommendation: "Yes: #288 and #289 merged red with an admin override and broke the AI economy page's deep links."
options: ["Yes, enforce for admins", "No, keep the admin override"]
answer: "Yes, enforce for admins"
```

Today an admin can merge a PR whose checks are red.

Brainstorm (2026-12-02): codex O1 enforce · claude O3 enforce, with an owner-only break-glass that is switched back in the same sitting · agy failed(trust). Both legs that ran say enforce. Agents could not apply it: the permission classifier refused the settings change, so it needs your click.

## Q-3 History leak scan (849 commits, nothing rewritten). (1) gitleaks: 1 generic-api-key finding in commit bd52cb8 (not on master); needs a human look. (2) Path/host/IP sweep of added lines: 38 commits, 80 lines, 17 of them on master; some are the leak checker's own fake fixtures. Ids: a06ab9d 7d2b8f4 4d1aeb5 4b574b4 c77b4e2 c0ad3ce 5552236 b399c4b d29f140 d1d3514 b2ad789 edbf530 e69bdd9 d57ed94 b633710 998cc3e 98d293d 90e19a4 857297c 851f861 7856fa6 772a975 71171d8 6da7e36 6890572 60c4a8f 59036ec 5198e6a 4e1db45 3f7b2dd 303cc89 2daaa13 24ffa04 2003ba3 18f843d 15030f6 1483cab 11a5411 . (3) Author or committer address is the personal gmail in 452 commits; no content hit for it beyond that. Rewrite history to remove any of these, or accept and leave as is?

```yaml
recommendation: "Leave as is: the one gitleaks hit is on a local branch never pushed (gpu-speed-test); a rewrite needs a force-push of the public history."
options: ["Leave as is", "Rewrite history to remove them"]
category: "release"
```

Evidence (W-46, classification only; no history changed; owner answer left blank). Rules: FIXTURE = fake or example value in a test, rule or doc, or a code word the regex misread; REAL = a real private value in history; ADDRESS = a real host name in a doc, owner decides; NO-HIT = the sweep did not reproduce a match in the added lines.

- FIXTURE: a06ab9d, 7d2b8f4 (denylist file name in docs), 4d1aeb5, 4b574b4 (leak-rule test fixtures), 998cc3e, 851f861, 303cc89 (embedded-payload test fake home), b633710, 3f7b2dd (draft-page test fixture), 90e19a4, 24ffa04 (hook rule regex), edbf530, d57ed94, 7856fa6 (leak rule regex), 1483cab, 11a5411 (design-system rule text), 71171d8, 6da7e36 (sample text on example.com).
- FIXTURE, code word "local" matched the host regex: b399c4b, d29f140, d1d3514, b2ad789, e69bdd9, 98d293d, 6890572, 60c4a8f, 4e1db45, 15030f6.
- REAL: c0ad3ce, 857297c, 59036ec (old site build script with a real home path, pre-leak-guard).
- ADDRESS: 2003ba3, 5198e6a (CLAUDE.md doc with a real host name pattern; owner decides).
- NO-HIT (not reproduced in added lines): c77b4e2, 5552236, 772a975, 18f843d, 2daaa13.
- Not classified here: the gitleaks hit in bd52cb8 and the author-address count, both unchanged from the scan.

## Q-4 Grant the workflow scope to the ningsuhen GitHub token, so agents can push changes under .github/workflows (W-8 and W-12 wait on it)?

```yaml
state: "answered"
recommendation: "Yes: one browser click (gh auth refresh -s workflow --user ningsuhen); agents run it and you approve the prompt."
options: ["Yes, grant workflow scope", "No, leave CI edits to you"]
answer: "Yes, grant workflow scope"
```

## Q-6 Turn on Keep my email addresses private in your GitHub email settings, so merges made on GitHub stop writing your personal address into this public repo's history? Recommend: yes.

```yaml
recommendation: "Yes: GitHub then signs web merges with your noreply address. One setting in your account; nothing in the repo changes."
options: ["Yes, turn it on", "No, leave it"]
category: "credentials"
```

Every merge of the integration PR made on GitHub is authored with the account's primary address. Since 2026-12-09 that is 8 merge commits on master (a5faf99, 3bee974, f783b69, 49c8924, e2d70b2, e1ff2b6, 572edcb, 8956c05); agent commits already use the noreply address. Q-3 covers the history; this stops new ones. Agents cannot change an account setting.

## Q-7 Redact the descriptions of merged PRs 62, 73, 76, 79 and 85 (a local path and machine-name fragments are public there) and delete their old revisions? Recommend: yes.

```yaml
recommendation: "Yes: an agent rewrites the five descriptions; you delete each old revision from the PR's edited menu (five clicks). No git history changes."
options: ["Yes, redact and I delete the revisions", "No, leave them"]
category: "release"
```

W-61 has the evidence. The values are low in sensitivity but break the no-leaks rule for PR text. GitHub keeps every earlier revision of a description readable until a repository admin deletes it, so the agent's edit alone does not remove them.

## Q-9 Turn on Enforce HTTPS for the site, and secret scanning with push protection for the repository? Recommend: yes.

```yaml
recommendation: "Yes to both: two repository settings, both free on a public repository and both reversible. An agent makes the API calls after your click (W-59). The same yes also turns on the admin enforcement you approved in Q-2, which is still off."
options: ["Yes, both", "Only Enforce HTTPS", "Only secret scanning", "No"]
category: "production"
```

Checked on 2026-12-14. The site answers plain HTTP with 200 and no redirect (the Pages setting `https_enforced` is false), so a reader who follows an http link gets the pages unencrypted, and the Listen player and the playgrounds, which need a secure context, do not work there. GitHub secret scanning is disabled on the repository, so the only secret guards are the local hooks and the CI gitleaks job. With a yes, the same pass also sets the Actions token default to read-only and stops Actions approving pull requests; neither is used today. Checked again on 2026-12-21: `enforce_admins` and `https_enforced` are still false.

## Q-10 Important-numbers post (W-67): 1 month = 18,144,000 s is 30 weeks, and 1 year = 217,728,000 s is twelve of those. What should replace them?

```yaml
recommendation: "30 days and 365 days: the usual round figures for this kind of table. An agent then edits those two lines and removes the matching owner note in the post."
options: ["1 month = 2,592,000 s (30 days), 1 year = 31,536,000 s (365 days). Recommended", "1 month = 2,629,746 s, 1 year = 31,556,952 s (calendar averages)", "Leave the post as it is and close W-67"]
category: "release"
```

## Q-11 The sync and audit fixes go up tonight as one pull request to master, and merging it redeploys the public site. Who merges it once every check is green? Recommend: agents.

```yaml
recommendation: "Agents merge it: it touches the sync script, its test and two dependency files, and a merge commit can be reverted. Until it is merged, the sync fix does not run from master and the glob and minimatch findings stay open."
options: ["Agents merge it when every check is green", "I will merge it myself"]
category: "production"
```

Filed at runtime by claude/integration-e9cd-pane-15030 on 2026-12-22; not in the record yet.
