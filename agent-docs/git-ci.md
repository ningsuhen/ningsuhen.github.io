# Git, PRs and CI

## Git and PR flow

- `master` is protected. Work on a branch in a worktree under `.worktrees/` only. Open PRs with `gh pr create --base master`; merge with `pnpm merge-pr <n>`.
- One PR at a time (owner rule): work lands on `integration`; the only PR is integration -> master, merged on green with a merge commit, never squashed: integration lives on, and a squash would leave it diverged from master (D-5).
- CI workflows: `presubmit.yml` — `verify` (unit tests, build, static checks), `test` (browser checks, two shards), `gitleaks`, `check` (aggregate); and `pr-text.yml` — runs the leak rules on a PR's title and body (open, edit, reopen, push; `pnpm test:pr-text`). Branch protection requires `check` and `gitleaks`; keep both job names. GitHub auto-merge is allowed (the in-place editor arms it). Merged branches are not deleted automatically (auto-delete is off, so `integration` survives a merge): delete a merged editor or task branch yourself, never `integration`.
- PR body ends with a blank line, then `<p align="right"><sub>‹∆ Author agent› · <model></sub></p>`.
- `pr-conflicts.yml` labels conflicting PRs (`conflict`) and keeps one bot comment per PR; logic in `.github/scripts/pr-conflicts.mjs` (`pnpm test:pr-conflicts`). API-only: never checks out PR code.
- Git hooks: `pnpm install` runs `prepare` and installs `.githooks/`. Needs `gitleaks` (`brew install gitleaks`); pre-commit and pre-push scan for secrets.
- `dev/next` is LOCAL-ONLY: it mirrors `origin/master` so the dev server previews merged work. `pnpm sync` keeps it there, checks it out in the primary checkout when clean, and deletes merged local branches. Never a PR base, never pushed (pre-push refuses), and it refuses to move with local commits.
