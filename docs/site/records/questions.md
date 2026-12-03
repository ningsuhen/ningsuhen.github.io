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
