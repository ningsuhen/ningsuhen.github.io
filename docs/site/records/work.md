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

## W-28 Audit which check:* and test:* scripts CI never runs, and record why

```yaml
size: "S"
where: ".github/workflows/presubmit.yml, package.json, scripts/"
done_when: "decisions.md has one row per check:*/test:* script: run in presubmit.yml, or not run with the reason (needs internet, too slow, local-only). Rows are checked against presubmit.yml with grep, and no workflow file is edited"
```
