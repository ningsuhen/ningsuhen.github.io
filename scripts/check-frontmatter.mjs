// check:frontmatter — every post's front matter must be complete and valid, with one clear, actionable
// message per problem. Catches a raw post (e.g. one created by the in-place editor) that has an empty
// title, no description, no tags, a missing/invalid category, a bad date, or — when published — no
// thumbnail, before the heavier checks run. It never edits a post. It also validates the card data
// (src/data/*.json): a status typo or a dangling href there ships an unfinished page (W-72).
//
//   node scripts/check-frontmatter.mjs
//
// Checks, per post:
//   - title:        present and non-empty.
//   - description:  present, non-empty, and a real sentence (not a bare fragment).
//   - tags:         a non-empty list.
//   - category:     present and one of the CMS category list in .pages.yml.
//   - published:    a valid YYYY-MM-DD calendar date.
//   - thumbnail:    present and conforming (800x800, < 60 KB) whenever draft is not true.
//   - scaffold:     no TODO text left by the scaffolds (title, description, tags, body outside code fences)
//                   whenever draft is not true (W-69).
//
// Dependency-free for the front matter and the card data (node built-ins); sharp is used only for the
// thumbnail size check, the same way check:thumbnails does.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { cardDataProblems, SCAFFOLD_RE, validDate } from "./lib/card-data.mjs";
import { postSource } from "./lib/posts.mjs";

const ROOT = path.resolve(".");
const POSTS = path.join(ROOT, "src/content/posts");
const SIDE = 800;
const MAX_BYTES = 60 * 1024;
const MIN_DESC = 15; // a "real" description is more than a fragment

// ---- front matter (same simple parsing as check:thumbnails) ------------------------------------------
const frontmatter = (file) => readFileSync(file, "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
const field = (fm, key) =>
	(fm.match(new RegExp(`^${key}:\\s*(.+?)\\s*$`, "m"))?.[1] ?? "").replace(/^["']|["']$/g, "");
// A flow list: `tags: [a, b, c]` -> ["a","b"]; `tags: []` -> [].
const listField = (fm, key) => {
	const raw = field(fm, key);
	if (!raw || raw === "[]") return [];
	return raw
		.replace(/^\[|\]$/g, "")
		.split(",")
		.map((s) => s.trim().replace(/^["']|["']$/g, ""))
		.filter(Boolean);
};

// Body lines (1-based, in the whole file) that still hold scaffold TODO text. Fenced code is skipped: a code
// sample may quote a TODO comment on purpose.
function scaffoldLines(file) {
	const lines = readFileSync(file, "utf8").split("\n");
	const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
	const hits = [];
	let fence = false;
	for (let i = end + 1; i < lines.length; i++) {
		if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
		else if (!fence && SCAFFOLD_RE.test(lines[i])) hits.push(i + 1);
	}
	return hits;
}

// ---- per-post checks ----------------------------------------------------------------------------------
// (validDate comes from lib/card-data.mjs, shared with the card data check below.)

async function thumbnailProblems(label, slug, rel) {
	const file = rel.startsWith("/") ? path.join(ROOT, "public", rel) : path.resolve(POSTS, slug, rel);
	if (!existsSync(file)) return [`${label}: thumbnail file not found (${rel})`];
	const out = [];
	try {
		const { width = 0, height = 0 } = await sharp(file).metadata();
		if (width !== SIDE || height !== SIDE) out.push(`${label}: thumbnail ${width}x${height} must be ${SIDE}x${SIDE}`);
	} catch {
		out.push(`${label}: thumbnail is not a readable image (${rel})`);
	}
	if (statSync(file).size >= MAX_BYTES)
		out.push(`${label}: thumbnail ${(statSync(file).size / 1024).toFixed(1)} KB must be < 60 KB`);
	return out;
}

// ---- run ----------------------------------------------------------------------------------------------
const posts = readdirSync(POSTS, { withFileTypes: true })
	.filter((e) => e.isDirectory())
	.map((e) => ({ slug: e.name, file: postSource(path.join(POSTS, e.name)) }))
	.filter((p) => p.file);

// The allowed categories: the CMS select list in .pages.yml (both post collections must list the same values).
const categoryLists = [...readFileSync(path.join(ROOT, ".pages.yml"), "utf8").matchAll(/name: category\b.*values: \[([^\]]*)\]/g)].map(
	(m) => m[1].split(",").map((v) => v.trim()).filter(Boolean),
);
const categories = new Set(categoryLists[0] ?? []);
const failures = [];
if (categoryLists.length === 0) failures.push(".pages.yml: no `category` select list (options: { values: [...] }) found");
else if (new Set(categoryLists.map((l) => l.join("|"))).size > 1)
	failures.push(".pages.yml: the post collections list different categories; keep one list");

for (const { slug, file } of posts) {
	const fm = frontmatter(file);
	const label = `src/content/posts/${slug}`;
	const problems = [];

	const title = field(fm, "title");
	if (!title) problems.push("missing or empty `title`");

	const description = field(fm, "description");
	if (!description) problems.push("missing `description` (add a one-sentence summary)");
	else if (description.length < MIN_DESC)
		problems.push(`description is too short to be a real sentence ("${description}")`);

	if (listField(fm, "tags").length === 0) problems.push("empty `tags` (add at least one)");

	const category = field(fm, "category");
	if (!category) problems.push("missing `category`");
	else if (categories.size && !categories.has(category))
		problems.push(`category "${category}" is not one of ${[...categories].join(", ")} (add a new one to .pages.yml first)`);

	const published = field(fm, "published");
	if (!published) problems.push("missing `published` date");
	else if (!validDate(published)) problems.push(`invalid \`published\` date ("${published}", want YYYY-MM-DD)`);

	if (field(fm, "draft") !== "true") {
		const thumb = field(fm, "thumbnail");
		if (!thumb) problems.push("published post has no `thumbnail` (add a square 800x800 thumb.webp)");
		else problems.push(...(await thumbnailProblems(label, slug, thumb)));
		const fields = ["title", "description"].filter((k) => SCAFFOLD_RE.test(field(fm, k)));
		if (listField(fm, "tags").some((t) => SCAFFOLD_RE.test(t))) fields.push("tags");
		if (fields.length)
			problems.push(`published post still holds the scaffold's TODO text in ${fields.map((k) => `\`${k}\``).join(", ")}`);
		const lines = scaffoldLines(file);
		if (lines.length) problems.push(`published post body still holds the scaffold's TODO text (line ${lines.join(", ")})`);
	}

	if (problems.length) failures.push(`${label}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
}

// Card data (src/data/*.json): same one-problem-per-line reporting as posts.
const cards = cardDataProblems(ROOT);
failures.push(...cards.failures);

console.log(`check:frontmatter: ${posts.length} post(s) and ${cards.count} card(s) scanned`);
if (failures.length) {
	console.error(`\ncheck:frontmatter: ${failures.length} problem(s) need fixing:\n`);
	for (const f of failures) console.error(f + "\n");
	process.exit(1);
}
console.log("check:frontmatter: ok");
