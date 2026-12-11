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

## W-49 Speech: do not say version twice; speak a leading minus

```yaml
size: "S"
where: "src/scripts/tts/normalize.ts:547 and :746-754; scripts/tts-normalize.test.ts"
done_when: "pnpm test:tts passes new cases: Version v2.1.3 says version once; (-3%) says minus three percent"
```

## W-50 Add tests for speech chunking, pauses and pronunciations; fix what they find

```yaml
size: "M"
where: "src/scripts/tts/chunk.ts pauses.ts pronounce.ts; new scripts/tts-chunk.test.ts; package.json test:tts"
done_when: "pnpm test:tts runs the new file and passes, covering budget limits, sentence splitting and per-post override order"
```

## W-51 Search panel: Escape closes it and focus returns to the opener

```yaml
size: "S"
where: "src/components/Search.svelte:45-60 and :158-200"
done_when: "a browser check presses Escape and finds the panel closed with focus restored; passes on a fresh build"
```
