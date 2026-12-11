# Work

## W-38 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-53 Clear the 7 moderate pnpm audit advisories (glob, minimatch, css-what; build-time transitive)

```yaml
size: "S"
where: "package.json, pnpm-lock.yaml"
done_when: "pnpm audit reports none, or each remaining one is named in a decision record with why; pnpm build and check:standalone pass"
```
