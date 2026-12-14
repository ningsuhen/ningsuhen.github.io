// Fixture tests for the no-network part of check-external-links: a link to a retired endpoint fails
// the PR gate and names its successor; the successor link passes.
// Run: pnpm test:links
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(
	path.dirname(fileURLToPath(import.meta.url)),
	"check-external-links.mjs",
);
const RSS = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>t</title><item><title>a</title><link>https://ningsuhen.github.io/posts/a/</link><pubDate>Mon, 01 Jan 2026 00:00:00 GMT</pubDate></item></channel></rss>`;

/** Builds a one-page dist with the given body and runs the checker on it without the network. */
function run(body) {
	const dist = mkdtempSync(path.join(tmpdir(), "link-check-"));
	try {
		writeFileSync(
			path.join(dist, "404.html"),
			"<html><head><title>Not found</title></head><body></body></html>",
		);
		writeFileSync(path.join(dist, "rss.xml"), RSS);
		mkdirSync(path.join(dist, "research", "report"), { recursive: true });
		writeFileSync(
			path.join(dist, "research", "report", "index.html"),
			`<html><body>${body}</body></html>`,
		);
		const r = spawnSync(process.execPath, [SCRIPT, dist, "--no-network"], {
			encoding: "utf8",
		});
		return { status: r.status, out: r.stdout + r.stderr };
	} finally {
		rmSync(dist, { recursive: true, force: true });
	}
}

test("a link to a retired endpoint fails and names the page and the successor", () => {
	const { status, out } = run(
		`<a href="https://clob.polymarket.com/prices-history?market=1&amp;interval=max&amp;fidelity=1440">source</a>`,
	);
	assert.equal(status, 1, out);
	assert.match(out, /retired:\s+FAILED/);
	assert.match(
		out,
		/\/research\/report\/ has 1 link\(s\) to the retired https:\/\/clob\.polymarket\.com\/prices-history/,
	);
	assert.match(
		out,
		/use https:\/\/data-api\.polymarket\.com\/v2\/prices-history\?token_id=/,
	);
});

test("the successor endpoint passes", () => {
	const { status, out } = run(
		`<a href="https://data-api.polymarket.com/v2/prices-history?token_id=1&amp;interval=max&amp;bucket_seconds=86400">source</a>`,
	);
	assert.equal(status, 0, out);
	assert.match(out, /retired:\s+ok/);
});

test("a retired URL inside a code sample is text, not a link", () => {
	const { status, out } = run(
		`<pre>&lt;a href="https://clob.polymarket.com/prices-history"&gt;</pre><code>href="https://clob.polymarket.com/prices-history"</code>`,
	);
	assert.equal(status, 0, out);
});
