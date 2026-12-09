# Work

## W-8 Unit tests for the leak checker's rules

```yaml
phase: "1"
size: "M"
priority: "high"
needs: ["Q-4"]
where: "scripts/check-public-leaks.mjs, scripts/"
done_when: "A test file gives check-public-leaks.mjs one fixture per rule plus clean fixtures; pnpm test:leaks runs it and presubmit runs that script."
verify: ["pnpm test:leaks"]
```

The checker guards the CRITICAL no-leaks rule but only its embedded-allowlist path has a test. Fixtures must use fake values (example.com, 192.0.2.x, a made-up home folder), never real ones. It covers no requirement yet: requirements wait on Q-1.

## W-12 Run the fast check scripts in CI that CI skips

```yaml
phase: "1"
size: "M"
priority: "high"
needs: ["Q-4", "W-28"]
where: ".github/workflows/presubmit.yml"
done_when: "Every check:* and test:* script is either run by presubmit.yml or named in a decision record with why not (needs internet, too slow, local-only); Presubmit stays green."
```

Several checks (check:frontmatter, check:dates, check:syntax, check:seo, test:voice, test:merge-guard among them) may exist but never run in CI. Diff package.json against presubmit.yml and add the deterministic ones to verify or test. It covers no requirement yet: requirements wait on Q-1.

## W-26 Write the Architecture and Design pages per D-55 once the owner's vision (Q-1) is answered

```yaml
needs: ["Q-1"]
where: "docs/site/pages/architecture.mdx, docs/site/pages/ui.mdx"
done_when: "architecture.mdx and ui.mdx are written (no longer status: na) and match the overview's Portfolio role and Interfaces sections."
```

Blocked on Q-1 (the owner's vision): both pages stay not-applicable until the vision exists. Once Q-1 is answered, write them to match the overview's Portfolio role and Interfaces.

## W-32 Make the deterministic test:* scripts CI skips pass locally, so W-12 can wire them

```yaml
size: "S"
where: "scripts/"
agent: "claude"
done_when: "test:dates, test:voice, test:drafts, test:markers and test:design-system each exit 0 locally; any failure is fixed or recorded in decisions.md with its reason"
```

## W-37 Record a CI decision for every check and test script presubmit.yml skips

```yaml
size: "S"
where: "docs/site/records/decisions.md, .github/workflows/presubmit.yml (read only)"
done_when: "Each check:* and test:* script not run by presubmit.yml has one decision row saying run in CI (listed as a follow-up needing the workflow scope) or why not (needs internet, too slow, local-only); no workflow file edited"
```

## W-38 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-39 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-40 Remove em dashes from the SDLC pages so arta build is warning-free

```yaml
size: "S"
where: "pages"
agent: "claude"
done_when: "rg finds no em dash in docs/site/pages/*.mdx and arta sdlc build prints no em-dash warning"
```

## W-41 Prove test-leak-rules.mjs covers every rule in check-public-leaks.mjs, adding fixtures for any rule it misses (W-8 part 1, no workflow edit)

```yaml
size: "S"
where: "scripts"
agent: "claude"
done_when: "each rule id in check-public-leaks.mjs has a passing and a failing fixture in test-leak-rules.mjs, fake values only; pnpm test:leaks passes"
```
