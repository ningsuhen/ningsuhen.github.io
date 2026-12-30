// Fixture tests for check-external-links:
// - the no-network part: a link to a retired endpoint fails the PR gate and names its successor; the
//   successor link passes; a retired URL in a code sample is text.
// - the URL rules: targets are distinct full URLs (query kept, fragments dropped, duplicates collapse),
//   the allowlist skips.
// - the probe rules (fetch stubbed): a failed HEAD is confirmed with one GET retry, the final non-2xx
//   is broken, 403/429 stay blocked, a network error on both attempts is unreachable. A 5xx gets one
//   more GET after a pause (0 ms here), and each request has its own time limit.
// - end to end against a local server: the query really is sent, and a surviving failure is reported.
// Run: pnpm test:links
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { classify, externalTargets, probe } from "./check-external-links.mjs";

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

// ---- retired endpoints (no network) -------------------------------------------------------------------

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

// ---- URL rules -----------------------------------------------------------------------------------------

test("targets are distinct full URLs: the query is kept, exact duplicates collapse", () => {
	const targets = externalTargets(
		`<a href="https://ex.com/p?market=1&amp;interval=max">a</a>` +
			`<a href="https://ex.com/p?market=2&amp;interval=max">b</a>` +
			`<a href="https://ex.com/p?market=1&amp;interval=max">c</a>`,
	);
	assert.equal(targets.length, 2);
	assert.ok(targets.includes("https://ex.com/p?market=1&interval=max"));
	assert.ok(targets.includes("https://ex.com/p?market=2&interval=max"));
});

test("a fragment is dropped: links differing only in it are one target", () => {
	const targets = externalTargets(
		`<a href="https://ex.com/p#top">a</a><a href="https://ex.com/p#bottom">b</a>`,
	);
	assert.deepEqual(targets, ["https://ex.com/p"]);
});

test("an allowlisted origin+pathname is skipped even with a query", () => {
	const targets = externalTargets(
		`<a href="https://www.sec.gov/Archives/edgar/data/12345">a</a>`,
	);
	assert.deepEqual(targets, []);
});

// ---- probe rules (fetch stubbed) -----------------------------------------------------------------------

/** Runs probe with globalThis.fetch stubbed by a scripted sequence; returns the result and the calls. */
async function probeWith(script, url = "https://ex.com/p?market=1") {
	const original = globalThis.fetch;
	const calls = [];
	globalThis.fetch = async (u, init = {}) => {
		calls.push({ url: String(u), method: init.method ?? "GET", signal: init.signal });
		const step = script.shift();
		if (!step) throw new Error("probeWith: unexpected extra fetch call");
		if (step.error) {
			const e = new Error(step.error);
			e.name = step.error;
			throw e;
		}
		return { status: step.status, body: { cancel() {} } };
	};
	try {
		return { result: await probe(url, { pauseMs: 0 }), calls };
	} finally {
		globalThis.fetch = original;
	}
}

test("classify: 2xx ok, 403/429 blocked, every other non-2xx broken", () => {
	assert.equal(classify(200), "ok");
	assert.equal(classify(299), "ok");
	assert.equal(classify(403), "blocked");
	assert.equal(classify(429), "blocked");
	for (const s of [301, 400, 404, 410, 418, 500, 503])
		assert.equal(classify(s), "broken", `status ${s}`);
});

test("the probe sends the full URL, query included", async () => {
	const { calls } = await probeWith([{ status: 200 }]);
	assert.equal(calls.length, 1);
	assert.equal(calls[0].url, "https://ex.com/p?market=1");
	assert.equal(calls[0].method, "HEAD");
});

test("a 2xx HEAD is ok with one request", async () => {
	const { result, calls } = await probeWith([{ status: 200 }]);
	assert.equal(result.kind, "ok");
	assert.equal(calls.length, 1);
});

test("a broken HEAD is confirmed by a GET that answers 200", async () => {
	const { result, calls } = await probeWith([{ status: 404 }, { status: 200 }]);
	assert.equal(result.kind, "ok");
	assert.deepEqual(
		calls.map((c) => c.method),
		["HEAD", "GET"],
	);
});

test("a failure that survives the GET retry is broken with the final status", async () => {
	const { result, calls } = await probeWith([{ status: 500 }, { status: 410 }]);
	assert.equal(result.kind, "broken");
	assert.equal(result.status, 410);
	assert.equal(calls.length, 2);
});

test("a 400 is broken, not ok (the old rule passed every status but 404/410/5xx)", async () => {
	const { result } = await probeWith([{ status: 400 }, { status: 400 }]);
	assert.equal(result.kind, "broken");
	assert.equal(result.status, 400);
});

test("403/429 stay blocked after the retry", async () => {
	const { result } = await probeWith([{ status: 429 }, { status: 429 }]);
	assert.equal(result.kind, "blocked");
	assert.equal(result.status, 429);
});

test("a 403 HEAD that a GET clears is ok", async () => {
	const { result } = await probeWith([{ status: 403 }, { status: 200 }]);
	assert.equal(result.kind, "ok");
});

test("a 405 HEAD falls back to GET (servers that reject HEAD)", async () => {
	const { result, calls } = await probeWith([{ status: 405 }, { status: 200 }]);
	assert.equal(result.kind, "ok");
	assert.deepEqual(
		calls.map((c) => c.method),
		["HEAD", "GET"],
	);
});

test("a network error on HEAD is confirmed by a GET that succeeds", async () => {
	const { result } = await probeWith([{ error: "TimeoutError" }, { status: 200 }]);
	assert.equal(result.kind, "ok");
});

test("a network error on both attempts is unreachable", async () => {
	const { result, calls } = await probeWith([{ error: "TimeoutError" }, { error: "TypeError" }]);
	assert.equal(result.kind, "unreachable");
	assert.equal(result.status, null);
	assert.equal(result.error, "TypeError");
	assert.equal(calls.length, 2);
});

test("a server error that clears after the pause is ok", async () => {
	const { result, calls } = await probeWith([{ status: 502 }, { status: 502 }, { status: 200 }]);
	assert.equal(result.kind, "ok");
	assert.equal(calls.length, 3);
});

test("a server error that stays is broken after the third request", async () => {
	const { result, calls } = await probeWith([{ status: 503 }, { status: 502 }, { status: 503 }]);
	assert.equal(result.kind, "broken");
	assert.equal(result.status, 503);
	assert.equal(calls.length, 3);
});

test("each request gets its own time limit", async () => {
	const { calls } = await probeWith([{ error: "TimeoutError" }, { status: 200 }]);
	assert.notEqual(calls[0].signal, calls[1].signal);
});

// ---- end to end against a local server ------------------------------------------------------------------

/** Serves the handler on an ephemeral port, runs the checker with the network on, then closes. */
async function runLocal(makeBody, handler) {
	const server = createServer(handler);
	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address();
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
			`<html><body>${makeBody(port)}</body></html>`,
		);
		// Async spawn: the server lives in this process, so the event loop must stay free.
		const r = await new Promise((resolve) => {
			const child = spawn(process.execPath, [SCRIPT, dist], { encoding: "utf8" });
			let out = "";
			child.stdout.on("data", (d) => (out += d));
			child.stderr.on("data", (d) => (out += d));
			child.on("close", (status) => resolve({ status, out }));
		});
		return r;
	} finally {
		rmSync(dist, { recursive: true, force: true });
		server.close();
		server.closeAllConnections?.();
	}
}

test("the sweep probes the full URL: a bare path 404s, the query URL answers 200", async () => {
	const { status, out } = await runLocal(
		(port) => `<a href="http://127.0.0.1:${port}/bare?market=1&amp;interval=max">source</a>`,
		(req, res) => {
			const u = new URL(req.url, "http://127.0.0.1");
			if (u.pathname === "/bare" && u.searchParams.get("market")) {
				res.writeHead(200);
				res.end("ok");
			} else {
				res.writeHead(404);
				res.end("gone");
			}
		},
	);
	assert.equal(status, 0, out);
	assert.match(out, /0 broken/);
});

test("a link that stays non-2xx after the retry is reported broken with its status", async () => {
	const { status, out } = await runLocal(
		(port) => `<a href="http://127.0.0.1:${port}/gone?x=1">source</a>`,
		(req, res) => {
			res.writeHead(404);
			res.end("gone");
		},
	);
	assert.equal(status, 1, out);
	assert.match(out, /broken: http:\/\/127\.0\.0\.1:\d+\/gone\?x=1 \(404\)/);
});