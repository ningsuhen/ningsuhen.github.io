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

## W-48 Make RSS feed image and link URLs absolute

```yaml
size: "M"
where: "src/pages/rss.xml.ts:43-58 and :133 (md posts render ./img relative); src/utils/content-utils.ts postThumbnailUrl shows image resolution"
done_when: "a unit test of the URL rewriting passes with no build; after a build rss.xml has no relative src or href"
```

## W-51 Search panel: Escape closes it and focus returns to the opener

```yaml
size: "S"
where: "src/components/Search.svelte:45-60 and :158-200"
done_when: "a browser check presses Escape and finds the panel closed with focus restored; passes on a fresh build"
```

## W-52 Escape closes the nav menu and display-settings panels on site pages

```yaml
size: "S"
where: "src/layouts"
done_when: "a browser check presses Escape and finds both panels closed with focus back on their buttons; passes on a fresh build"
```
