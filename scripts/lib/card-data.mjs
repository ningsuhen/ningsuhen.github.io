// Card data schema (W-72). src/data/{research,playground,ideas}.json drive the /research/, /playground/ and
// /ideas/ cards, and nothing validated them: a status typo ("Drafted") dropped an entry from the draft list
// and shipped its unfinished page, while a bad date or a dangling href passed every check. check:frontmatter
// runs this over the three files:
//   - status:          exactly "Live", "Coming soon" or "Draft" (the Pages CMS select values).
//   - started/updated: real YYYY-MM-DD calendar dates (started required, updated optional, as in .pages.yml).
//   - href/post:       when present, a canonical /<segment>/<slug>/ URL of a page that exists: a standalone
//                      fragment (src/standalone/<kind>/<slug>/), a legacy public page, or a post.
//   - title/summary:   no scaffold TODO text once the entry is not a Draft (W-69).
// Dependency-free; the root is injectable so fixture tests point it at a temp tree.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export const STATUSES = ["Live", "Coming soon", "Draft"];
// The placeholder the scaffolds (new-post, new-research, new-playground, new-idea) write: "TODO: ...", tags: [TODO].
// Anything that ships must have replaced it (W-69); check:frontmatter and check:export match the same word.
export const SCAFFOLD_RE = /\bTODO\b/;

const SECTIONS = ["research", "playground", "ideas"];
// URL segment -> standalone fragment kind (/ideas/ pages live in src/standalone/idea/).
const KIND = { research: "research", playground: "playground", ideas: "idea" };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PAGE_RE = /^\/(research|playground|ideas|posts)\/([^/]+)\/$/;

/** True when `value` is a real YYYY-MM-DD calendar date ("2026-02-30" is not). */
export function validDate(value) {
	if (!DATE_RE.test(value)) return false;
	const d = new Date(value + "T00:00:00Z");
	return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** True when `href` ("/research/<slug>/" or "/posts/<slug>/") is the URL of a page that exists under `root`. */
export function pageExists(root, href) {
	if (typeof href !== "string") return false;
	const m = href.match(PAGE_RE);
	if (!m) return false;
	const [, segment, slug] = m;
	if (segment === "posts")
		return ["index.mdx", "index.md"].some((f) => existsSync(path.join(root, "src/content/posts", slug, f)));
	return (
		existsSync(path.join(root, "src/standalone", KIND[segment], slug, "meta.json")) ||
		existsSync(path.join(root, "public", segment, slug, "index.html"))
	);
}

/** The problems with one card entry, each prefixed with `label`. */
export function entryProblems(item, root, label) {
	if (!item || typeof item !== "object" || Array.isArray(item)) return [`${label}: not an object`];
	const problems = [];
	if (!STATUSES.includes(item.status))
		problems.push(`status ${JSON.stringify(item.status) ?? "missing"} is not one of ${STATUSES.map((s) => `"${s}"`).join(", ")}`);
	if (typeof item.started !== "string" || !item.started) problems.push("missing `started` date");
	else if (!validDate(item.started)) problems.push(`\`started\` "${item.started}" is not a real YYYY-MM-DD date`);
	if (item.updated !== undefined) {
		if (typeof item.updated !== "string" || !item.updated) problems.push("empty `updated` date");
		else if (!validDate(item.updated)) problems.push(`\`updated\` "${item.updated}" is not a real YYYY-MM-DD date`);
	}
	if (item.status !== "Draft")
		for (const key of ["title", "summary"])
			if (typeof item[key] === "string" && SCAFFOLD_RE.test(item[key]))
				problems.push(`\`${key}\` still holds the scaffold's TODO text; write it before the entry goes ${item.status}`);
	for (const key of ["href", "post"]) {
		if (item[key] === undefined) continue;
		if (!pageExists(root, item[key])) problems.push(`\`${key}\` ${JSON.stringify(item[key])} is not an existing page`);
	}
	return problems.map((p) => `${label}: ${p}`);
}

/** Every card-data problem under `root` (default: the repo root); `count` is the entries scanned. */
export function cardDataProblems(root = path.resolve(".")) {
	const failures = [];
	let count = 0;
	for (const section of SECTIONS) {
		const file = `src/data/${section}.json`;
		let data;
		try {
			data = JSON.parse(readFileSync(path.join(root, file), "utf8"));
		} catch (err) {
			failures.push(`${file}: not valid JSON (${err.message})`);
			continue;
		}
		if (!Array.isArray(data?.items)) {
			failures.push(`${file}: no \`items\` array`);
			continue;
		}
		for (const [i, item] of data.items.entries()) {
			count++;
			failures.push(...entryProblems(item, root, `${file} items[${i}]${item?.title ? ` "${item.title}"` : ""}`));
		}
	}
	return { failures, count };
}