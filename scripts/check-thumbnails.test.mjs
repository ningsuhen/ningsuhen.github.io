// Unit test for the thumbnail rules (problems() in scripts/check-thumbnails.mjs): a missing file, a
// non-square image, an oversized image and a conforming one. Run: pnpm test:thumbnails.
// Fixtures are generated with sharp into .tmp/ (gitignored); nothing here is the site's real content.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import sharp from "sharp";
import { problems } from "./check-thumbnails.mjs";

const SIDE = 800;
const MAX_BYTES = 60 * 1024;
const TMP_ROOT = path.join(import.meta.dirname, "..", ".tmp");
mkdirSync(TMP_ROOT, { recursive: true });
const dir = mkdtempSync(path.join(TMP_ROOT, "thumbnails-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** Deterministic pseudo-random bytes: incompressible, so an encoded fixture stays over the size cap. */
function noise(width, height) {
	const buf = Buffer.alloc(width * height * 3);
	let seed = 123456789;
	for (let i = 0; i < buf.length; i++) {
		seed = (Math.imul(seed, 1103515245) + 12345) | 0;
		buf[i] = (seed >>> 24) & 0xff;
	}
	return buf;
}

/** Writes a webp fixture; `noisy` makes it incompressible (over the 60 KB cap), a flat colour stays under. */
async function writeFixture(name, width, height, noisy = false) {
	const file = path.join(dir, name);
	const img = noisy
		? sharp(noise(width, height), { raw: { width, height, channels: 3 } })
		: sharp({ create: { width, height, channels: 3, background: { r: 120, g: 140, b: 160 } } });
	await img.webp({ quality: 80 }).toFile(file);
	return file;
}

test("a missing thumbnail file is reported", async () => {
	const out = await problems("post/x", path.join(dir, "missing.webp"));
	assert.equal(out.length, 1);
	assert.match(out[0], /file not found/);
});

test("a non-square thumbnail is reported", async () => {
	const file = await writeFixture("nonsquare.webp", 640, SIDE);
	const out = await problems("post/x", file);
	assert.equal(out.length, 1);
	assert.match(out[0], /640x800 must be 800x800/);
});

test("an oversized thumbnail is reported", async () => {
	const file = await writeFixture("oversized.webp", SIDE, SIDE, true);
	assert.ok(statSync(file).size >= MAX_BYTES, "the noisy fixture must exceed the 60 KB cap");
	const out = await problems("post/x", file);
	assert.equal(out.length, 1);
	assert.match(out[0], /must be < 60 KB/);
});

test("a conforming thumbnail has no problems", async () => {
	const file = await writeFixture("conforming.webp", SIDE, SIDE);
	assert.ok(statSync(file).size < MAX_BYTES, "the flat-colour fixture must be under the 60 KB cap");
	const out = await problems("post/x", file);
	assert.deepEqual(out, []);
});