# Risks

## K-1 A PR merges while the required `check` is red

```yaml
impact: "high"
mitigation: "`scripts/merge-pr.sh` refuses a red PR and arms auto-merge while checks run (#213); branch protection requires `check` and `gitleaks`. The revert in #276 shows the recovery path."
rollback: "revert the squash commit, as #276 did for #274"
```

Seen repeatedly since November. #274 landed with `check` red and was reverted in #276 (a type error in `astro check` and a `check:report-history` timeout). #288 and #289 were both merged by the owner while `check` and both `test` shards showed FAILURE. The record does not say why they were merged red. On 2026-12-21 #321 and #327 merged before the test shards finished, and #323 (a CSS framework major) merged with `verify`, `test` and `check` failing: Pages could not deploy for about 20 minutes, until #327 reverted it. The live site kept the last good build. `scripts/merge-pr.sh` does not guard merges made on the web; only admin enforcement would, and on 2026-12-24 the owner decided the admin bypass always stays (portfolio decision D-83), so that risk is accepted. Anything merged red may break `master` or the deploy: watch the `master` run and fix forward at once.

## K-2 Embedded payloads re-introduce leaks and stall the deploy

```yaml
impact: "high"
state: "mitigated"
mitigation: "W-8 (rule tests, `test:leaks-embedded` in CI); `scripts/sanitize-embedded.mjs` overwrites matches in embedded gzip+base64 payloads with `x` bytes without moving offsets (#267); `check:leaks` decodes the same payloads and gates the build; the email rule was made linear-time (#275)."
rollback: "fix the payload and redeploy; nothing merged during the outage was live"
```

Deploy to GitHub Pages failed on every master push from 2026-11-08 until #267, because `check:leaks` found a home path and Rust toolchain paths inside the wasm that the EcoSimulation export embeds. A fresh export from EcoSimulation or Brev can bring them back. Separately, the email rule backtracked quadratically on a 200 KB base64 field and took 186.5 s on one file, past the 120 s gate (#275, fixed).

## K-3 Fragment CSS leaks into every Fuwari page

```yaml
likelihood: "low"
state: "closed"
mitigation: "W-2; `src/standalone/**` is excluded from the image glob in `ImageWrapper.astro` (#291); `StandaloneShell` reads `page.css` from disk."
rollback: "none needed"
```

`ImageWrapper.astro` globbed every file under `src/`, which pulled each fragment's `page.css` into the module graph and inlined it into every page using the component. Fixed by #291, so closed.

## K-4 Superseded CI runs cancel a master run

```yaml
likelihood: "low"
state: "closed"
mitigation: "D-6: `cancel-in-progress` is true only for `pull_request` events in `presubmit.yml` and `pr-conflicts.yml` (W-60); `visual-baseline.yml` never cancels (#292)."
rollback: "none needed"
```

Before #292 a push to master could cancel an in-flight master run (gitleaks). Closed by #292.
