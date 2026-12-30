// check-external-links — validate the site's external links, the 404 page and rss.xml.
//
//   node scripts/check-external-links.mjs [distDir] [--json <out>] [--no-network]
//
// - 404 page: dist/404.html exists and has a <title> and an <html> root.
// - rss.xml:  dist/rss.xml exists, is well-formed (root element, balanced tags), and its items carry
//   a <link>, <title> and <pubDate>.
// - external links: every off-site href in the built pages resolves. Each distinct full URL (query kept,
//   fragment dropped) is probed with HEAD; a non-2xx, a 405 or a network error is confirmed with one GET
//   retry (servers reject or flake on HEAD). A server error (5xx) on that GET gets one more GET after a
//   pause, because it often clears by itself. The final attempt decides: 2xx "ok", 403/429 "blocked"
//   (bot throttling, reported but not failed), any other non-2xx "broken", a network error "unreachable".
//
// Exit 0 if clean, 1 if anything is broken. --no-network skips the link check (404 + rss only) so the
// deterministic part can run in the PR gate; the network part runs on the weekly schedule, where flakes
// are acceptable.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const JSON_OUT = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
const NO_NETWORK = args.includes("--no-network");
// The first positional argument is the dist dir (default: dist). Skip flags and the --json value.
const positional = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--json");
const DIST = path.resolve(positional[0] ?? "dist");
const SITE_ORIGIN = "https://ningsuhen.github.io";
const TIMEOUT_MS = 10_000;
const CONCURRENCY = 8;
const SERVER_ERROR_PAUSE_MS = 20_000;

const ATTR = /\s(href|src|srcset|poster)\s*=\s*("([^"]*)"|'([^']*)')/gi;
// Markup that only looks like links: comments, scripts, styles and code samples (their href="…" is text).
const INERT = /<!--[\s\S]*?-->|<(script|style|pre|code)\b[\s\S]*?<\/\1>|<link\b[^>]*rel=["']canonical["'][^>]*>/gi;

// Links the check skips, with a reason per entry. None are dead — they are not meant to be probed:
//   - API endpoints: JSON data, not a browsable page (a HEAD to a data path 404s by design).
//   - bot-blocked: serve 200 to a browser but 404/503 to a HEAD request.
//   - network-restricted: unreachable from the CI runner (geo/TLS), not dead.
// Matched as a prefix of origin+pathname. Add a reason when you add an entry.
const ALLOWLIST = [
	{ prefix: "https://api.elections.kalshi.com/", reason: "API endpoint (JSON candlestick data, not a browsable page)" },
	{ prefix: "https://www.eia.gov/", reason: "bot-blocked (200 to a browser, 503 to HEAD)" },
	{ prefix: "https://support.google.com/", reason: "bot-blocked (200 to a browser, 404 to HEAD)" },
	{ prefix: "https://fred.stlouisfed.org/", reason: "network-restricted (unreachable from the CI runner)" },
	{ prefix: "https://eng.dgbas.gov.tw/", reason: "network-restricted (unreachable from the CI runner)" },
	// Bot-blocked primary sources: the server answers (403/429 to the checker) but is reachable to readers.
	{ prefix: "https://www.sec.gov/", reason: "bot-blocked (SEC filings; 403 to the checker)" },
	{ prefix: "https://www.imf.org/", reason: "bot-blocked (IMF reports; 403 to the checker)" },
	{ prefix: "https://www.elibrary.imf.org/", reason: "bot-blocked (IMF eLibrary; 403 to the checker)" },
	{ prefix: "https://www.bloomberg.com/", reason: "bot-blocked (403 to the checker)" },
	{ prefix: "https://medium.com/", reason: "bot-blocked (403 to the checker)" },
	{ prefix: "https://www.hashicorp.com/", reason: "bot-blocked (403 to the checker)" },
	{ prefix: "https://www.datacenterdynamics.com/", reason: "bot-blocked (403 to the checker)" },
	{ prefix: "https://pr.tsmc.com/", reason: "bot-blocked (403 to the checker)" },
	{ prefix: "https://www.reuters.com/", reason: "bot-blocked (DataDome; 401 to the checker, homepage included)" },
	{ prefix: "https://www.nasdaq.com/", reason: "bot-blocked (drops the checker's connection)" },
];
const allowReason = (key) => ALLOWLIST.find((a) => key.startsWith(a.prefix))?.reason;
const allowedSkipped = new Set(); // allowlisted links skipped this run (reported, not probed)

// Endpoints their owner has retired: the server answers 410 and names a successor. Matched as a prefix
// of the href and checked without the network, so the PR gate refuses a re-export that brings a dead
// link back (the weekly sweep only sees it after it is live).
const RETIRED = [
	{
		prefix: "https://clob.polymarket.com/prices-history",
		use: "https://data-api.polymarket.com/v2/prices-history?token_id=<id>&interval=max&bucket_seconds=86400",
	},
];

function htmlFiles(dir) {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const full = path.join(dir, e.name);
		if (e.isDirectory()) return htmlFiles(full);
		return e.name.endsWith(".html") ? [full] : [];
	});
}

// ---- 404 page --------------------------------------------------------------------------------------
function check404() {
	const file = path.join(DIST, "404.html");
	if (!existsSync(file)) return { ok: false, problems: ["dist/404.html is missing"] };
	const html = readFileSync(file, "utf8");
	const problems = [];
	if (!/<title[^>]*>[^<]+<\/title>/i.test(html)) problems.push("404 page has no <title>");
	if (!/<html\b/i.test(html)) problems.push("404 page has no <html> root");
	return { ok: problems.length === 0, problems };
}

// ---- rss.xml ---------------------------------------------------------------------------------------
// A small well-formedness pass (no external parser): strip comments/CDATA, then walk the tags with a
// stack. Good enough to catch a truncated or malformed feed, which is what this check exists for.
function checkXml(text) {
	const problems = [];
	if (!/^<\?xml/.test(text)) problems.push("missing <?xml declaration");
	const clean = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
	const tagRe = /<\/?([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
	const stack = [];
	let root = null;
	let items = 0;
	for (const m of clean.matchAll(tagRe)) {
		const [full, name] = m;
		if (full.endsWith("/>")) continue; // self-closing
		if (full.startsWith("</")) {
			const top = stack.pop();
			if (top !== name) {
				problems.push(`mismatched </${name}> (expected </${top ?? "nothing"}>)`);
				break;
			}
		} else {
			if (!root) root = name;
			if (name === "item" || name === "entry") items++;
			stack.push(name);
		}
	}
	if (stack.length) problems.push(`unclosed <${stack[stack.length - 1]}>`);
	if (!root) problems.push("no root element");
	else if (root !== "rss" && root !== "feed") problems.push(`root is <${root}>, expected <rss> or <feed>`);
	return { problems, root, items };
}

function checkRss() {
	const file = path.join(DIST, "rss.xml");
	if (!existsSync(file)) return { ok: false, problems: ["dist/rss.xml is missing"] };
	const text = readFileSync(file, "utf8");
	const { problems, items } = checkXml(text);
	if (items === 0) problems.push("feed has no <item>/<entry>");
	// Each item must carry a link, a title and a pubDate.
	const itemBlocks = [...text.matchAll(/<item\b[\s\S]*?<\/item>/g)].map((m) => m[0]);
	for (const [i, block] of itemBlocks.entries()) {
		for (const tag of ["link", "title", "pubDate"])
			if (!new RegExp(`<${tag}\\b`).test(block)) problems.push(`item ${i + 1} has no <${tag}>`);
	}
	return { ok: problems.length === 0, problems, items };
}

// ---- retired endpoints (no network) ----------------------------------------------------------------
const urlPathOf = (file) => {
	const rel = path.relative(DIST, file).split(path.sep).join("/");
	return rel.endsWith("index.html") ? `/${rel.slice(0, -"index.html".length)}` : `/${rel}`;
};

function checkRetired() {
	const problems = [];
	for (const file of htmlFiles(DIST)) {
		const html = readFileSync(file, "utf8").replace(INERT, "");
		const counts = new Map();
		for (const m of html.matchAll(ATTR)) {
			const raw = (m[3] ?? m[4] ?? "").trim();
			const hit = RETIRED.find((r) => raw.startsWith(r.prefix));
			if (hit) counts.set(hit, (counts.get(hit) ?? 0) + 1);
		}
		for (const [hit, n] of counts)
			problems.push(`${urlPathOf(file)} has ${n} link(s) to the retired ${hit.prefix}; use ${hit.use}`);
	}
	return { ok: problems.length === 0, problems };
}

// ---- external links --------------------------------------------------------------------------------
function externalTargets(html) {
	html = html.replace(INERT, "");
	const out = new Set();
	for (const m of html.matchAll(ATTR)) {
		const raw = (m[3] ?? m[4] ?? "").trim().replace(/&amp;/g, "&");
		if (!raw || /^(mailto:|tel:|data:|javascript:|#)/i.test(raw)) continue;
		let url;
		try {
			url = new URL(raw, SITE_ORIGIN);
		} catch {
			continue;
		}
		if (url.origin === SITE_ORIGIN) continue; // internal; check-internal-links covers it
		const key = url.origin + url.pathname;
		if (allowReason(key)) {
			allowedSkipped.add(key);
			continue;
		}
		url.hash = ""; // the fragment is never sent: links differing only in it are one probe
		out.add(url.href); // dedupe: the same full URL (query kept) is one link to check
	}
	return [...out];
}

// The verdict for a final status: 2xx ok; 403/429 blocked (bot throttling — reported, not failed);
// every other non-2xx broken (a reader hitting it lands on an error page, whatever the code says).
function classify(status) {
	if (status >= 200 && status < 300) return "ok";
	if (status === 403 || status === 429) return "blocked";
	return "broken";
}

async function probe(url, { pauseMs = SERVER_ERROR_PAUSE_MS } = {}) {
	// A time limit per request: a shared one is already spent when the first request timed out.
	const send = (method) => fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
	let res = null;
	let failed = null;
	try {
		res = await send("HEAD");
	} catch (e) {
		failed = e;
	}
	// Confirm before reporting: a HEAD rejection (405), any non-2xx or a network error gets one GET
	// retry, and the GET result is final. A 2xx HEAD needs no retry.
	if (failed || !res || res.status === 405 || classify(res.status) !== "ok") {
		try {
			res = await send("GET");
			if (res.status >= 500) {
				res.body?.cancel();
				await sleep(pauseMs);
				res = await send("GET");
			}
		} catch (e) {
			return { url, status: null, kind: "unreachable", error: e.name };
		}
	}
	res.body?.cancel(); // don't download
	return { url, status: res.status, kind: classify(res.status) };
}

async function checkLinks(urls) {
	const results = [];
	let i = 0;
	const workers = Array.from({ length: CONCURRENCY }, async () => {
		while (i < urls.length) {
			const u = urls[i++];
			results.push(await probe(u));
		}
	});
	await Promise.all(workers);
	return results;
}

// ---- run (only when executed directly; the fixture tests import the functions above) ---------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
	const notFound = [];
	if (!existsSync(DIST)) notFound.push(`no such dist dir: ${DIST}`);

	const r404 = notFound.length ? { ok: false, problems: notFound } : check404();
	const rRss = notFound.length ? { ok: false, problems: notFound } : checkRss();
	const rRetired = notFound.length ? { ok: false, problems: notFound } : checkRetired();

	let links = null;
	if (!NO_NETWORK && !notFound.length) {
		// url -> the pages that link to it (so the weekly issue can say where each broken link lives).
		const sources = new Map();
		const pages = htmlFiles(DIST).map((file) => ({ file, urlPath: urlPathOf(file) }));
		for (const { file, urlPath } of pages)
			for (const u of externalTargets(readFileSync(file, "utf8"))) {
				if (!sources.has(u)) sources.set(u, new Set());
				sources.get(u).add(urlPath);
			}
		const urls = [...sources.keys()];
		console.log(`checking ${urls.length} external link(s) across ${pages.length} page(s)…`);
		const results = await checkLinks(urls);
		for (const r of results) r.pages = [...(sources.get(r.url) ?? [])].sort();
		links = {
			total: urls.length,
			allowed: allowedSkipped.size,
			broken: results.filter((r) => r.kind === "broken"),
			blocked: results.filter((r) => r.kind === "blocked"),
			unreachable: results.filter((r) => r.kind === "unreachable"),
		};
	}

	const report = {
		checkedAt: new Date().toISOString(),
		f404: r404,
		fRss: rRss,
		fRetired: rRetired,
		links,
	};

	const brokenCount =
		(r404.problems.length ? 1 : 0) +
		(rRss.problems.length ? 1 : 0) +
		rRetired.problems.length +
		(links ? links.broken.length + links.unreachable.length : 0);

	console.log(`\n404 page: ${r404.ok ? "ok" : "FAILED"}`);
	for (const p of r404.problems) console.log(`  - ${p}`);
	console.log(`rss.xml:  ${rRss.ok ? "ok" : "FAILED"}${rRss.items ? ` (${rRss.items} items)` : ""}`);
	for (const p of rRss.problems) console.log(`  - ${p}`);
	console.log(`retired:  ${rRetired.ok ? "ok" : "FAILED"}`);
	for (const p of rRetired.problems) console.log(`  - ${p}`);
	if (links) {
		console.log(
			`links:    ${links.total} checked (${links.allowed} allowlisted) — ${links.broken.length} broken, ${links.blocked.length} blocked, ${links.unreachable.length} unreachable`,
		);
		for (const r of [...links.broken, ...links.unreachable])
			console.log(`  - ${r.kind}: ${r.url} (${r.status ?? r.error}) on ${r.pages.join(", ")}`);
	}

	if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));

	if (brokenCount) {
		console.log(`\nexternal link check FAILED (${brokenCount} problem(s))`);
		process.exit(1);
	}
	console.log("\nexternal link check passed");
}

export { checkLinks, classify, externalTargets, probe };
