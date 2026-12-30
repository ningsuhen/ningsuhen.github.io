# CLAUDE.md

Ning Waikhom's personal site: Astro + Fuwari, deployed to GitHub Pages from `master` by Actions (https://ningsuhen.github.io/). MDX/Markdown posts and standalone HTML reports, edited via Pages CMS (`.pages.yml`). All rights reserved (`/license/`).

Detail lives in `agent-docs/`. Read the matching file BEFORE the work; its rules bind like the ones here.

| Before you | Read |
| --- | --- |
| write or edit a post, thumbnail or owner marker | `agent-docs/posts.md` |
| add or change a report, playground, idea or exported page | `agent-docs/pages.md` and `structure.md` |
| add any file to the repo | `agent-docs/pages.md` |
| change site code, routes, the Listen player or in-place editing | `agent-docs/structure.md` |
| run checks, builds, scaffolds or a dev server | `agent-docs/commands.md` |
| commit, push, open or merge a PR, or touch CI or hooks | `agent-docs/git-ci.md` |

## Always

- CRITICAL, no leaks: nothing published (posts, reports, playgrounds, exported pages, images, build output, commit messages, PR text) may contain local absolute or home paths, `../` links escaping the site, machine, user or host names, internal URLs or ports, IPs, personal email (commits use the GitHub noreply address), tokens or keys, private project, employer or agreement names, or image metadata (EXIF, XMP, text chunks). `pnpm check:leaks` must pass (CI runs it); agents run it before every PR. Scan exported pages from other projects before merge. History-only leaks go to the owner; never rewrite history without an explicit go.
- CRITICAL, shipped output only: site source, posts and images. No experiment, game or simulation sources, model weights, datasets, logs, debug output, unminified or duplicate artifacts. Ask before adding anything over 1 MB.
- CRITICAL, posts: every new or substantially edited post is in the owner's voice (run `/tmc-brainstorm` on title, outline and voice). Never invent personal facts: insert an owner marker. Never answer or delete a marker, or rephrase `manual` text, without the owner. First-person or sensitive posts merge only after the owner confirms the voice.
- Agents must NEVER start a server on port 8050 (`pnpm dev`, `pnpm preview`, `astro dev --port 8050`). Use `pnpm dev:agent`; stop it with `pnpm astro dev stop`.
- Shell: `rg`, `fd`, `rm -f`. Never `git reset --hard`. Never `--no-verify`.
- `master` is protected. Work in a worktree under `.worktrees/`; land on `integration`; the only PR is integration -> master, merged with a merge commit, never squashed. `dev/next` is local-only, never pushed.
- Navbar and license footer are injected by the build: never hand-roll them. Every page uses the design system, from the scaffold.
- Before every PR: `pnpm check:leaks`, and `pnpm build && CHROME_PATH=<chrome-headless-shell path> pnpm check:standalone` must pass.
