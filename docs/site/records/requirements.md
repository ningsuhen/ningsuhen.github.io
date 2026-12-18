# Requirements

## R-1 Nothing published leaks

```yaml
type: "quality"
verify: "pnpm check:leaks and pnpm test:leaks-embedded (CI verify), the gitleaks CI job, the pre-commit and pre-push gitleaks hooks"
```

No published file, PR text or commit message holds a local path, machine, user or host name, internal URL, port or IP, personal email, token, private project name or image metadata.

## R-2 Unfinished work never ships

```yaml
verify: "pnpm test:drafts and pnpm check:frontmatter (CI verify); the build removes Draft pages from dist/ and the sitemap"
```

A draft post, a Draft research, playground or idea entry and scaffold placeholder text never reach the built site.

## R-3 Standalone pages and their cards follow the page contract and the design system

```yaml
verify: "pnpm check:export and pnpm test:design-system (CI verify); pnpm check:standalone and pnpm check:design-system (CI test)"
```

Every report, playground and idea page uses the shell, rd.css and --rd-* colors, no iframes and no external requests; its listing card matches the page it opens. New design-system violations fail.

## R-4 Third parties load only on the reader's action

```yaml
type: "quality"
verify: "pnpm check:listen (Play asks first; cancel downloads nothing) and pnpm check:standalone (nothing reaches giscus.app before Load comments), both CI test"
```

The voice model downloads only after the reader consents. A standalone page's comments load only after a click; a post's comments load when the reader scrolls to them.

## R-5 Owner markers never reach readers

```yaml
verify: "pnpm check:markers (CI verify, after build) and pnpm test:markers (CI unit tests)"
```

No marker text or syntax reaches dist/ HTML, RSS, the sitemap or the search index, and an unknown marker type fails.

## R-6 Every published post has a conforming thumbnail

```yaml
verify: "pnpm check:thumbnails (CI verify)"
```

Each post with draft: false has a square 800x800 thumb.webp under 60 KB.

## R-7 Master stays green and safe to deploy

```yaml
type: "quality"
verify: "branch protection requires the check and gitleaks jobs; pnpm test:merge-guard (merge-pr.sh refuses a red PR, CI unit tests); pnpm audit"
```

Nothing merges to master with a red required check, and the deploy runs only reviewed code and pinned, advisory-free dependencies.

## R-8 Links, feed and search-engine output resolve

```yaml
verify: "pnpm check:links, scripts/check-external-links.mjs --no-network and pnpm check:seo (CI verify); pnpm check:navigation (CI test); the weekly external link sweep"
```

Every internal link resolves, the 404 page and rss.xml are valid, canonical, sitemap and robots are right, and navigation creates real history entries.

## R-9 Pages work in both themes, at every width, within the speed budget

```yaml
type: "quality"
verify: "pnpm check:theme, pnpm check:visual (375/768/1440 px, light and dark) and pnpm check:cwv (budget scripts/cwv-budget.json), all CI test"
```

Light is the default and only auto follows the OS; pages match the visual baseline and stay within the Core Web Vitals budget.

## R-10 In-place editing maps each post block to its source

```yaml
verify: "pnpm check:source-map (CI verify, after build)"
```

Top-level post blocks carry a data-src line range that matches the source, and the edit-source meta names the right file and blob.

## R-11 Dates, history and facts a page states are true

```yaml
verify: "pnpm check:dates (CI test) and pnpm test:dates (CI unit tests); pnpm check:report-history (CI test)"
```

Created and updated dates, report history and feed dates agree with the source; a stated number is checked against its primary source.

## R-12 Posts read in the owner's voice

```yaml
priority: "should"
verify: "pnpm check:voice (CI verify; fails on emoji and paragraphs over 300 words, warns on other AI-voice tells) and pnpm test:voice"
```

A new or substantially edited post is in the owner's voice, and first-person posts merge only after the owner confirms it.

## R-13 Listen speaks a post correctly

```yaml
verify: "pnpm test:tts (CI unit tests) and pnpm check:listen (CI test, speech stubbed)"
```

The player chunks, pauses and pronounces as the global and per-post pronunciations say, and its copy matches what it offers.

## R-14 Agent tooling works as CLAUDE.md says

```yaml
priority: "should"
verify: "pnpm test:hooks, pnpm test:split-fragment, pnpm test:pr-conflicts and pnpm check:syntax (CI)"
```

Hooks, scaffolds, sync, merge and SDLC tooling behave as the project docs describe, so an agent following them does not break the site.
