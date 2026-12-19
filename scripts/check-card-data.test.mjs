// check:frontmatter's card-data schema (W-72): status, dates and hrefs in src/data/*.json.
// Run: pnpm check:frontmatter (the test runs with it), or node --test scripts/check-card-data.test.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { cardDataProblems, pageExists, validDate } from "./lib/card-data.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function fixture() {
	mkdirSync(path.join(ROOT, ".tmp"), { recursive: true });
	const root = mkdtempSync(path.join(ROOT, ".tmp", "card-data-"));
	const fragment = (kind, slug) => {
		const dir = path.join(root, "src/standalone", kind, slug);
		mkdirSync(dir, { recursive: true });
		writeFileSync(path.join(dir, "meta.json"), "{}");
	};
	const legacy = (segment, slug) => {
		const dir = path.join(root, "public", segment, slug);
		mkdirSync(dir, { recursive: true });
		writeFileSync(path.join(dir, "index.html"), "<!doctype html><title>x</title>");
	};
	const post = (slug, file = "index.mdx") => {
		const dir = path.join(root, "src/content/posts", slug);
		mkdirSync(dir, { recursive: true });
		writeFileSync(path.join(dir, file), "# hi\n");
	};
	const write = (section, items) => {
		mkdirSync(path.join(root, "src/data"), { recursive: true });
		writeFileSync(path.join(root, "src/data", `${section}.json`), JSON.stringify({ items }));
	};
	// The checker reads all three files; start from empty ones so a test only writes what it exercises.
	for (const section of ["research", "playground", "ideas"]) write(section, []);
	return { root, fragment, legacy, post, write };
}

const ENTRY = { title: "T", started: "2026-10-01", updated: "2026-10-02", status: "Live" };

test("a Live entry with an existing fragment and post passes", (t) => {
	const { root, fragment, post, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	fragment("research", "x");
	post("x");
	write("research", [{ ...ENTRY, href: "/research/x/", post: "/posts/x/" }]);
	assert.deepEqual(cardDataProblems(root).failures, []);
});

test("a Draft entry on a legacy public page and a Coming soon entry without href pass", (t) => {
	const { root, legacy, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	legacy("playground", "y");
	write("playground", [
		{ ...ENTRY, status: "Draft", href: "/playground/y/" },
		{ ...ENTRY, status: "Coming soon" },
	]);
	assert.deepEqual(cardDataProblems(root).failures, []);
});

test("a status outside Live, Coming soon, Draft fails", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	write("research", [{ ...ENTRY, status: "Drafted" }]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 1);
	assert.match(failures[0], /status "Drafted" is not one of "Live", "Coming soon", "Draft"/);
});

test("a date that is not a real YYYY-MM-DD fails, and so does a missing started", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	write("research", [
		{ ...ENTRY, started: "2026-13-45" },
		{ ...ENTRY, updated: "2026-02-30" },
		{ title: "No started", status: "Live" },
	]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 3);
	assert.match(failures[0], /`started` "2026-13-45" is not a real YYYY-MM-DD date/);
	assert.match(failures[1], /`updated` "2026-02-30" is not a real YYYY-MM-DD date/);
	assert.match(failures[2], /missing `started` date/);
});

test("an href or post that is not an existing page fails", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	write("research", [{ ...ENTRY, href: "/research/ghost/", post: "/posts/ghost/" }]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 2);
	assert.match(failures[0], /`href` "\/research\/ghost\/" is not an existing page/);
	assert.match(failures[1], /`post` "\/posts\/ghost\/" is not an existing page/);
});

test("an href without the trailing slash fails even when the page exists", (t) => {
	const { root, fragment, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	fragment("research", "x");
	write("research", [{ ...ENTRY, href: "/research/x" }]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 1);
	assert.match(failures[0], /`href` "\/research\/x" is not an existing page/);
});

test("a malformed data file or a missing items array fails", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	write("research", [ENTRY]);
	mkdirSync(path.join(root, "src/data"), { recursive: true });
	writeFileSync(path.join(root, "src/data/playground.json"), "{ not json");
	writeFileSync(path.join(root, "src/data/ideas.json"), JSON.stringify({ item: [] }));
	const { failures, count } = cardDataProblems(root);
	assert.equal(count, 1);
	assert.equal(failures.length, 2);
	assert.match(failures[0], /playground\.json: not valid JSON/);
	assert.match(failures[1], /ideas\.json: no `items` array/);
});

test("scaffold TODO text fails a Live or Coming soon entry, not a Draft (W-69)", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const summary = "TODO: one sentence on what this is about.";
	write("research", [
		{ ...ENTRY, summary },
		{ ...ENTRY, status: "Coming soon", title: "TODO" },
		{ ...ENTRY, status: "Draft", summary },
	]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 2);
	assert.match(failures[0], /`summary` still holds the scaffold's TODO text; write it before the entry goes Live/);
	assert.match(failures[1], /`title` still holds the scaffold's TODO text/);
});

test("validDate accepts real calendar dates only", () => {
	assert.ok(validDate("2024-02-29"), "2024 is a leap year");
	assert.ok(!validDate("2026-02-29"), "2026 is not");
	assert.ok(!validDate("2026-13-01"));
	assert.ok(!validDate("2026-10-32"), "day 32 does not exist");
	assert.ok(!validDate("2026-10-2"), "needs two-digit day and month");
});

test("pageExists resolves fragments, legacy pages, posts (mdx and md) and the ideas kind", (t) => {
	const { root, fragment, legacy, post } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	fragment("idea", "i");
	legacy("research", "old");
	post("p-md", "index.md");
	assert.ok(pageExists(root, "/ideas/i/"), "ideas href maps to src/standalone/idea/");
	assert.ok(pageExists(root, "/research/old/"), "legacy public page");
	assert.ok(pageExists(root, "/posts/p-md/"), "Markdown post");
	assert.ok(!pageExists(root, "/playground/nope/"));
	assert.ok(!pageExists(root, "research/x/"), "must be site-relative");
	assert.ok(!pageExists(root, "/research/x/?q=1"), "no query strings");
});

// W-64: a card's title, dates and summary must match the page's meta.json, the source the listing copies.
const META = { title: "T", created: "2026-10-01", updated: "2026-10-02", summary: "S" };

function writeMeta(root, kind, slug, meta) {
	const dir = path.join(root, "src/standalone", kind, slug);
	mkdirSync(dir, { recursive: true });
	writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
}

test("a card whose title, dates and summary match the page's meta.json passes (W-64)", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	writeMeta(root, "research", "x", META);
	write("research", [{ ...ENTRY, summary: "S", href: "/research/x/" }]);
	assert.deepEqual(cardDataProblems(root).failures, []);
});

test("a card whose title, started, updated or summary disagree with meta.json fails (W-64)", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	writeMeta(root, "research", "x", META);
	write("research", [
		{ ...ENTRY, title: "Different", href: "/research/x/" },
		{ ...ENTRY, started: "2026-11-01", href: "/research/x/" },
		{ ...ENTRY, updated: "2026-11-01", href: "/research/x/" },
		{ ...ENTRY, summary: "Different summary", href: "/research/x/" },
	]);
	const { failures } = cardDataProblems(root);
	assert.equal(failures.length, 4);
	assert.ok(failures[0].includes("title") && failures[0].includes('"Different"'), failures[0]);
	assert.ok(failures[1].includes("started") && failures[1].includes("2026-11-01"), failures[1]);
	assert.ok(failures[2].includes("updated") && failures[2].includes("2026-11-01"), failures[2]);
	assert.ok(failures[3].includes("summary") && failures[3].includes('"Different summary"'), failures[3]);
});

test("a card on a post, a legacy page, or without href is not compared (W-64)", (t) => {
	const { root, post, legacy, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	post("x");
	legacy("playground", "y");
	write("research", [{ ...ENTRY, href: "/posts/x/" }]);
	write("playground", [{ ...ENTRY, status: "Draft", href: "/playground/y/" }, { ...ENTRY, status: "Coming soon" }]);
	assert.deepEqual(cardDataProblems(root).failures, []);
});

test("a card that omits the optional updated is not compared against meta.json (W-64)", (t) => {
	const { root, write } = fixture();
	t.after(() => rmSync(root, { recursive: true, force: true }));
	writeMeta(root, "research", "x", META);
	const { updated, ...noUpdated } = ENTRY;
	write("research", [{ ...noUpdated, href: "/research/x/" }]);
	assert.deepEqual(cardDataProblems(root).failures, []);
});
