# ningsuhen.github.io

Personal site built with [Astro](https://astro.build) + the [Fuwari](https://github.com/saicaca/fuwari) theme, edited via [Pages CMS](https://pagescms.org) (`.pages.yml`).

## Layout

- **Projects** (posts): `src/content/posts/<slug>/index.mdx` (older posts: `index.md`), with `thumb.webp` (the card thumbnail, required when published) and an optional `cover.png`
- **Research, Playground, Ideas** (standalone pages): fragments in `src/standalone/<kind>/<slug>/`, listed in `src/data/{research,playground,ideas}.json`
- **About / Skills / Experience / Contact**: `src/content/spec/about.md`
- **Site config** (title, subtitle, banner, profile, links, theme): `src/config.ts`
- **Legacy redirects**: `astro.config.mjs` → `redirects`

## Development

```sh
pnpm install
pnpm dev                 # the owner's always-on dev server (strict port)
pnpm dev:agent           # ad-hoc dev server for agents and worktrees (first free port from 4400)
pnpm check               # astro check (type-check)
pnpm build               # astro build + pagefind index
pnpm preview             # preview the built site
pnpm check:leaks         # leak scan, run before every PR
```

Scaffolds: `pnpm new-post <slug>`, `pnpm new-research <slug> "<Title>"`, `pnpm new-playground <slug> "<Title>"`, `pnpm new-idea [--page] <slug> "<Title>"`. Each creates a draft; the research, playground and idea scaffolds also add a `Draft` entry to the matching `src/data/*.json`.

The other `check:*` and `test:*` scripts, and what each needs, are listed in `agent-docs/commands.md`.

Requires Node 22+ and pnpm (the repo pins `packageManager: pnpm@10.34.9`).

## Editing content

Open the repo in [Pages CMS](https://pagescms.org) (or edit the files directly). `.pages.yml` defines:

- `posts` — the project posts, MDX (folder-per-entry, `image` is the `./cover.png` in the post folder). The body is a source editor, so components and owner-marker comments survive a save.
- `posts-md` — the older Markdown posts (edit only; new posts go in `posts`).
- `research`, `playground`, `ideas` — the card lists on those pages.
- `about` — the About page body.
- `site` — `src/config.ts` as a code editor.
- `uploads` — media library at `public/uploads`.

## Theme

Light by default on first visit (ignores the OS preference); the light/dark toggle in the navbar still works and the choice is persisted in `localStorage`.

## Comments (Giscus)

Posts show GitHub-Discussions-powered comments via [Giscus](https://giscus.app). Config lives in `src/config.ts` (`commentConfig`). One-time setup: install the [giscus GitHub App](https://github.com/apps/giscus) on this repo (Settings → App integrations → Add giscus). Discussions are enabled and use the "Announcements" category.

## Deploy

Push to `master` → GitHub Actions builds and deploys to GitHub Pages (`.github/workflows/deploy.yml`, pnpm + Node 22).

One-time setup: in the repo **Settings → Pages → Source**, choose **GitHub Actions**.

## License

All rights reserved: the research, reports, posts and artwork may not be reused without permission (see `LICENSE`). Third-party components keep their own licenses (see `THIRD_PARTY_LICENSES.md`).
