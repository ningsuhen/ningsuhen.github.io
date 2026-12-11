// Unit tests for the RSS feed's URL rewriting. Runs without a build: pnpm test:feed
import assert from "node:assert/strict";
import { test } from "node:test";
import { absolutizeFeedUrls } from "../src/utils/feed-utils.ts";

const POST = "https://ningsuhen.github.io/posts/ai-boom/";

test("feed: relative src and href resolve against the post URL", () => {
	assert.equal(
		absolutizeFeedUrls('<img src="cover.webp" alt="">', POST),
		'<img src="https://ningsuhen.github.io/posts/ai-boom/cover.webp" alt="">',
	);
	assert.equal(
		absolutizeFeedUrls("<a href='../research/'>r</a>", POST),
		"<a href='https://ningsuhen.github.io/posts/research/'>r</a>",
	);
	assert.equal(
		absolutizeFeedUrls('<img src="/images/x.png">', POST),
		'<img src="https://ningsuhen.github.io/images/x.png">',
	);
});

test("feed: absolute, protocol-relative, fragment and data/mailto URLs are kept", () => {
	const kept = [
		'<a href="https://example.org/a">x</a>',
		'<img src="//cdn.example.org/a.png">',
		'<a href="#notes">n</a>',
		'<img src="data:image/png;base64,AAAA">',
		'<a href="mailto:a@example.org">m</a>',
	];
	for (const h of kept) assert.equal(absolutizeFeedUrls(h, POST), h);
});

test("feed: a post's relative image takes the built URL from the map", () => {
	const built: Record<string, string> = { "./deal-flow.webp": "/_astro/deal-flow.abc123.webp" };
	const map = (src: string) => built[src];
	assert.equal(
		absolutizeFeedUrls('<p><img src="./deal-flow.webp" alt="d"></p>', POST, map),
		'<p><img src="https://ningsuhen.github.io/_astro/deal-flow.abc123.webp" alt="d"></p>',
	);
	// Unmapped images and links still resolve against the post URL.
	assert.equal(
		absolutizeFeedUrls('<img src="other.png"><a href="./deal-flow.webp">f</a>', POST, map),
		'<img src="https://ningsuhen.github.io/posts/ai-boom/other.png"><a href="https://ningsuhen.github.io/posts/ai-boom/deal-flow.webp">f</a>',
	);
});

test("feed: text without src or href is untouched", () => {
	const plain = "<p>See cover.webp and href in prose.</p>";
	assert.equal(absolutizeFeedUrls(plain, POST), plain);
});
