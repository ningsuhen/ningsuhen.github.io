// Fails when a file under public/ is referenced by nothing the site or its tooling reads: no page,
// fragment, post, data JSON, CSS, script, config or doc. Conservative on purpose: a file counts as
// referenced when its path (or a directory of it) appears in any text source, or a relative/absolute
// path token in a source resolves to it. Files loaded by convention are not checked.
//   node scripts/check-orphans.mjs          (no build needed)
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const SOURCE_DIRS = ["src", "scripts", "public", ".github", "docs/site"];
const SOURCE_FILES = ["astro.config.mjs"];
const TEXT = /\.(m?[jt]sx?|astro|svelte|json|md|mdx|html?|css|ya?ml|sh|toml|txt|csv|xml|svg)$/i;
// Loaded by convention, or not a page asset: never reported.
const CONVENTION = [
	/^design-system\//,
	/^tts\//,
	/^favicon(\/|\.|$)/,
	/^robots\.txt$/,
	/^CNAME$/,
	/^pagefind\//,
];
const TOKEN = /[\w@.~\-\/]+\.(?:m?jsx?|css|wasm|html?|json|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|txt|csv|md|mdx|mp3|mp4|webm|xml)\b/g;

function walk(dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.name === "node_modules" || entry.name === "dist" || entry.name.startsWith(".")) continue;
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

const publicFiles = walk(PUBLIC).map((f) => path.relative(PUBLIC, f).split(path.sep).join("/"));
const sources = [
	...SOURCE_DIRS.flatMap((d) => {
		const abs = path.join(ROOT, d);
		try {
			return statSync(abs).isDirectory() ? walk(abs) : [];
		} catch {
			return [];
		}
	}),
	...SOURCE_FILES.map((f) => path.join(ROOT, f)),
].filter((f) => TEXT.test(f));

const referenced = new Set();
const reachable = new Set(publicFiles);
// Any ancestor directory (two segments or more) counts: a page served at /research/<slug>/ loads its folder.
const dirKeys = new Set();
for (const rel of publicFiles) {
	const parts = rel.split("/");
	for (let i = 2; i < parts.length; i++) dirKeys.add(parts.slice(0, i).join("/"));
}

for (const src of sources) {
	const text = readFileSync(src, "utf8");
	const srcRel = path.relative(ROOT, src).split(path.sep).join("/");
	const inPublic = srcRel.startsWith("public/");
	const selfRel = inPublic ? srcRel.slice("public/".length) : null;
	const srcDirRel = inPublic ? path.posix.dirname(selfRel) : null;
	for (const rel of publicFiles) {
		if (rel === selfRel) continue;
		if (text.includes(rel)) referenced.add(rel);
	}
	for (const key of dirKeys) if (text.includes(key)) for (const rel of publicFiles) if (rel.startsWith(`${key}/`)) referenced.add(rel);
	for (const tok of text.match(TOKEN) ?? []) {
		const cleaned = tok.replace(/^\.?\//, "").replace(/^\.\//, "");
		const candidates = [cleaned];
		if (srcDirRel && srcDirRel !== ".") candidates.push(path.posix.normalize(`${srcDirRel}/${tok}`));
		for (const c of candidates) {
			const norm = path.posix.normalize(c);
			if (reachable.has(norm) && norm !== selfRel) referenced.add(norm);
		}
	}
}

const orphans = publicFiles
	.filter((rel) => !referenced.has(rel))
	.filter((rel) => !CONVENTION.some((re) => re.test(rel)))
	.sort();

if (orphans.length) {
	console.error(`check:orphans: ${orphans.length} file(s) under public/ are referenced by nothing:`);
	for (const rel of orphans) console.error(`  public/${rel}`);
	console.error("Delete them, or reference them from a page, fragment, post or script.");
	process.exit(1);
}
console.log(`check:orphans: ${publicFiles.length} public files, all referenced or convention-loaded.`);
