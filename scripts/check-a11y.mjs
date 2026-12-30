// Accessibility check: axe-core in headless Chromium over a BUILT site. Run after `pnpm build`: pnpm check:a11y
// Test plan: serve dist/ on a free local port (never 8050); load each page below at 1440 and 375, light and dark;
// inject axe-core and run WCAG 2.0/2.1 A+AA rules; fail on any serious or critical violation.
// Pages: home, one post, /research/, /playground/, one standalone page (/research/brev-tree-benchmark/).
// A violation whose nodes all sit inside post text (`.custom-md`) or an exported standalone body
// (`.rd-container`) is reported as "filed" (owner content, `arta sdlc found`), not a failure; site chrome
// and layouts fail. Browser: CHROME_PATH, or the playwright-core chromium. A11Y_DIST overrides the build dir.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const DIST = path.resolve(process.env.A11Y_DIST ?? "dist");
const PAGES = ["/", "/posts/ai-boom-trajectories/", "/research/", "/playground/", "/research/brev-tree-benchmark/"];
const WIDTHS = [1440, 375];
const THEMES = ["light", "dark"];
const OWNER_CONTENT = ".custom-md, .rd-container";
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function findChrome() {
	if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
	const cache = path.join(homedir(), "Library/Caches/ms-playwright");
	if (existsSync(cache)) {
		for (const d of readdirSync(cache).filter((n) => n.startsWith("chromium_headless_shell")).sort().reverse()) {
			for (const sub of readdirSync(path.join(cache, d))) {
				const exe = path.join(cache, d, sub, "chrome-headless-shell");
				if (existsSync(exe)) return exe;
			}
		}
	}
	return undefined;
}

const server = createServer((req, res) => {
	let p = decodeURIComponent((req.url ?? "/").split("?")[0]);
	if (p.endsWith("/")) p += "index.html";
	const file = path.join(DIST, path.normalize(p));
	if (!file.startsWith(DIST) || !existsSync(file) || !statSync(file).isFile()) {
		res.statusCode = 404;
		return res.end("not found");
	}
	res.setHeader("Content-Type", TYPES[path.extname(file)] ?? "application/octet-stream");
	res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: findChrome() });

const failures = [];
const filed = new Map();
for (const url of PAGES) {
	for (const width of WIDTHS) {
		for (const theme of THEMES) {
			const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme });
			await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
			const page = await ctx.newPage();
			await page.goto(base + url, { waitUntil: "load" });
			await page.waitForTimeout(500);
			await page.evaluate(AXE);
			if (!(await page.title())) failures.push(`${url}: page has no title (not loaded?)`);
			const res = await page.evaluate(
				(owner) =>
					axe
						.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })
						.then((r) =>
							r.violations
								.filter((v) => v.impact === "serious" || v.impact === "critical")
								.map((v) => ({
									id: v.id,
									impact: v.impact,
									help: v.help,
									nodes: v.nodes.map((n) => ({
										target: n.target.join(" "),
										owned: !!document.querySelector(n.target[0])?.closest(owner),
									})),
								})),
						),
				OWNER_CONTENT,
			);
			await ctx.close();
			const where = `${url} @${width} ${theme}`;
			for (const v of res) {
				const site = v.nodes.filter((n) => !n.owned);
				if (site.length) failures.push(`${where}: ${v.impact} ${v.id} (${v.help}) -> ${site.slice(0, 3).map((n) => n.target).join(" | ")}${site.length > 3 ? ` +${site.length - 3}` : ""}`);
				const own = v.nodes.filter((n) => n.owned);
				if (own.length) filed.set(`${url} ${v.id}`, `${v.impact} ${v.id} on ${url}: ${own.length} node(s), e.g. ${own[0].target}`);
			}
		}
	}
}
await browser.close();
server.close();

for (const f of filed.values()) console.log(`filed (owner content): ${f}`);
if (failures.length) {
	console.error(`check:a11y FAILED (${failures.length}):\n${failures.join("\n")}`);
	process.exit(1);
}
console.log(`check:a11y ok: ${PAGES.length} pages x ${WIDTHS.length} widths x ${THEMES.length} themes, no serious/critical violation in site code`);
