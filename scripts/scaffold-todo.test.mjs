// W-69: scaffold TODO text must not ship, and the scaffolds refuse an unknown option.
// Each test scaffolds into a temp tree with the real scripts, then runs the real checks on it.
// Run: pnpm check:frontmatter (the test runs with it), or node --test scripts/scaffold-todo.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

function tree(t) {
	mkdirSync(path.join(ROOT, ".tmp"), { recursive: true });
	const root = mkdtempSync(path.join(ROOT, ".tmp", "scaffold-todo-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	copyFileSync(path.join(ROOT, ".pages.yml"), path.join(root, ".pages.yml"));
	mkdirSync(path.join(root, "src/data"), { recursive: true });
	mkdirSync(path.join(root, "src/content/posts"), { recursive: true });
	for (const s of ["research", "playground", "ideas"]) writeFileSync(path.join(root, "src/data", `${s}.json`), '{"items":[]}\n');
	const run = (script, ...args) => spawnSync(process.execPath, [path.join(HERE, script), ...args], { cwd: root, encoding: "utf8" });
	const edit = (rel, fn) => writeFileSync(path.join(root, rel), fn(readFileSync(path.join(root, rel), "utf8")));
	return { root, run, edit };
}

test("a draft scaffolded post passes; published with its TODO text it fails", (t) => {
	const { run, edit } = tree(t);
	assert.equal(run("new-post.js", "zz-post", "Probe").status, 0);
	assert.equal(run("check-frontmatter.mjs").status, 0, "a draft may hold TODO text");
	edit("src/content/posts/zz-post/index.mdx", (s) => s.replace("draft: true", "draft: false"));
	const out = run("check-frontmatter.mjs");
	assert.equal(out.status, 1);
	assert.match(out.stderr, /scaffold's TODO text in `description`, `tags`/);
	assert.match(out.stderr, /post body still holds the scaffold's TODO text \(line \d+\)/);
});

test("TODO inside a fenced code block of a published post is not scaffold text", (t) => {
	const { run, edit } = tree(t);
	run("new-post.js", "zz-code", "Probe");
	edit("src/content/posts/zz-code/index.mdx", (s) =>
		s
			.replace("draft: true", "draft: false")
			.replace('"TODO: one sentence on what this post is about."', '"A real sentence about this post."')
			.replace("[TODO]", "[Rust]")
			.replace("TODO: write this in your own voice.", "Real text.\n\n```js\n// TODO: a quoted comment\n```"),
	);
	const out = run("check-frontmatter.mjs");
	assert.doesNotMatch(out.stderr, /TODO/);
});

test("check:export passes a Draft research scaffold and fails it once its card is Live", (t) => {
	const { root, run, edit } = tree(t);
	assert.equal(run("new-playground.mjs", "--research", "zz-rep", "Probe").status, 0);
	const frags = path.join(root, "src/standalone");
	assert.equal(run("check-export.mjs", frags).status, 0, "a Draft fragment may hold TODO text");
	edit("src/data/research.json", (s) => s.replace('"status": "Draft"', '"status": "Live"'));
	const out = run("check-export.mjs", frags);
	assert.equal(out.status, 1);
	assert.match(out.stderr, /zz-rep: scaffold TODO text in summary, body\.html/);
	const fm = run("check-frontmatter.mjs");
	assert.match(fm.stderr, /"Probe": `summary` still holds the scaffold's TODO text; write it before the entry goes Live/);
});

test("the scaffolds exit 1 on an unknown option and write nothing", (t) => {
	const { root, run } = tree(t);
	const typo = run("new-playground.mjs", "--reserach", "zz-typo", "T");
	assert.equal(typo.status, 1);
	assert.match(typo.stderr, /Unknown option --reserach/);
	const post = run("new-post.js", "--draft", "zz-typo");
	assert.equal(post.status, 1);
	assert.match(post.stderr, /Unknown option --draft/);
	assert.ok(!existsSync(path.join(root, "src/content/posts/zz-typo")));
	assert.ok(!existsSync(path.join(root, "src/standalone")));
});
