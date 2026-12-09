// Unit test for the orphan checker (scripts/check-orphans.mjs). Run: pnpm test:orphans.
// The checker derives its scan root from its own location (import.meta.dirname/..), so this test copies
// it into a temp tree's scripts/ folder and runs it there against fake public/ fixtures. Every path is
// a stand-in; nothing here is the site's real content.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CHECKER = path.join(HERE, "check-orphans.mjs");
const TMP_ROOT = path.join(HERE, "..", ".tmp");
mkdirSync(TMP_ROOT, { recursive: true });
const dir = mkdtempSync(path.join(TMP_ROOT, "orphans-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** A temp tree with an empty public/, src/ and the config the checker reads unconditionally. */
function fixture(name) {
	const root = path.join(dir, name);
	mkdirSync(path.join(root, "public"), { recursive: true });
	mkdirSync(path.join(root, "src"), { recursive: true });
	writeFileSync(path.join(root, "astro.config.mjs"), "");
	return root;
}

/** Copies the checker into the tree's scripts/ folder (its scan root follows its own location) and runs it. */
function runChecker(root) {
	const scripts = path.join(root, "scripts");
	mkdirSync(scripts, { recursive: true });
	copyFileSync(CHECKER, path.join(scripts, "check-orphans.mjs"));
	return spawnSync(process.execPath, [path.join(scripts, "check-orphans.mjs")], { encoding: "utf8" });
}

test("an unreferenced public file is reported as an orphan", () => {
	const root = fixture("orphan");
	writeFileSync(path.join(root, "public", "unused-banner.png"), "fake bytes");
	const r = runChecker(root);
	assert.equal(r.status, 1);
	assert.match(r.stderr, /unused-banner\.png/);
});

test("a referenced public file is not reported", () => {
	const root = fixture("referenced");
	writeFileSync(path.join(root, "public", "used-banner.png"), "fake bytes");
	writeFileSync(path.join(root, "src", "page.astro"), `<img src="/used-banner.png" alt="" />`);
	const r = runChecker(root);
	assert.equal(r.status, 0);
	assert.match(r.stdout, /all referenced or convention-loaded/);
	assert.doesNotMatch(r.stderr, /used-banner\.png/);
});