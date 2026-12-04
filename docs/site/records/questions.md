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
recommendation: "Yes: #288 and #289 merged red with an admin override and broke the AI economy page's deep links."
options: ["Yes, enforce for admins", "No, keep the admin override"]
```

Today an admin can merge a PR whose checks are red.

Brainstorm (2026-12-02): codex O1 enforce · claude O3 enforce, with an owner-only break-glass that is switched back in the same sitting · agy failed(trust). Both legs that ran say enforce. Agents could not apply it: the permission classifier refused the settings change, so it needs your click.

## Q-3 History leak scan (849 commits, nothing rewritten). (1) gitleaks: 1 generic-api-key finding in commit bd52cb8 (not on master); needs a human look. (2) Path/host/IP sweep of added lines: 38 commits, 80 lines, 17 of them on master; some are the leak checker's own fake fixtures. Ids: a06ab9d 7d2b8f4 4d1aeb5 4b574b4 c77b4e2 c0ad3ce 5552236 b399c4b d29f140 d1d3514 b2ad789 edbf530 e69bdd9 d57ed94 b633710 998cc3e 98d293d 90e19a4 857297c 851f861 7856fa6 772a975 71171d8 6da7e36 6890572 60c4a8f 59036ec 5198e6a 4e1db45 3f7b2dd 303cc89 2daaa13 24ffa04 2003ba3 18f843d 15030f6 1483cab 11a5411 . (3) Author or committer address is the personal gmail in 452 commits; no content hit for it beyond that. Rewrite history to remove any of these, or accept and leave as is?

```yaml
recommendation: "Leave as is: the one gitleaks hit is on a local branch never pushed (gpu-speed-test); a rewrite needs a force-push of the public history."
options: ["Leave as is", "Rewrite history to remove them"]
```

## Q-4 Grant the workflow scope to the ningsuhen GitHub token, so agents can push changes under .github/workflows (W-8 and W-12 wait on it)?

```yaml
recommendation: "Yes: one browser click (gh auth refresh -s workflow --user ningsuhen); agents run it and you approve the prompt."
options: ["Yes, grant workflow scope", "No, leave CI edits to you"]
```
