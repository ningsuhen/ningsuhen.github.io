# Work

## W-38 Clear chronic check:mobile findings on 11 site pages (clipped text, tap targets under 24px, text under 11px)

```yaml
size: "M"
where: "src"
agent: "claude"
done_when: "check:mobile reports no clipped, tap<24 or text<11 findings on those 11 pages at 375px"
```

## W-47 Run check:a11y and fix serious/critical findings in site code

```yaml
size: "M"
where: "src/components, src/styles, scripts/check-a11y.mjs"
agent: "claude"
done_when: "pnpm check:a11y exits 0 on a fresh build; owner-content findings are filed, not edited"
```
