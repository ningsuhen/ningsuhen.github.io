// Unit tests for the leak checker's rules (scripts/check-public-leaks.mjs). Run: pnpm test:leaks.
// Every rule id gets two fake fixtures — one it catches, one near-miss it must pass — plus clean text,
// plus an image per metadata kind. A meta-test below fails if a rule ever loses either fixture.
// Every value is a stand-in ("alice", reserved test ranges); nothing here is the owner's data, and secrets are
// assembled at run time so this file never contains a literal that looks like one.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES, imageMetadata, isCoveredByDirs, isIgnoredOutput, NAMED_FIXTURES, resolveDenylist, scanFile, scanLines, selfTest, trackedScanTargets, walk } from "./check-public-leaks.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TMP_ROOT = path.join(HERE, "..", ".tmp");
mkdirSync(TMP_ROOT, { recursive: true });
const dir = mkdtempSync(path.join(TMP_ROOT, "leak-rules-"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** Rule ids that fire on one line of site text (docs: false, the strictest mode). */
const ruleIds = (line, opts = {}) => [...new Set(scanLines(line, "fixture.html", { docs: false, binary: false, redactAll: false, ...opts }).map((p) => p.rule))];
/** Rule ids that fire on a fixture file written to the scratch folder. */
function scanFixture(name, content, opts = { docs: false }) {
	const file = path.join(dir, name);
	mkdirSync(path.dirname(file), { recursive: true });
	writeFileSync(file, content);
	return [...new Set(scanFile(file, dir, opts).map((p) => p.rule))];
}

const FAKE_TOKEN = `gh${"p"}_${"a".repeat(36)}`;
const FAKE_AWS = `AK${"IA"}${"A".repeat(16)}`;
const FAKE_JWT = `ey${"J"}${"a".repeat(12)}.ey${"J"}${"b".repeat(12)}.${"c".repeat(12)}`;

// ---- one fixture per text rule: caught ----------------------------------------------------
const CAUGHT = [
	["home-path", "log at /Users/alice/git/app/out.txt"],
	["home-path", "see /home/alice/project/file"],
	["home-path", "mounted at /Volumes/Scratch/data"],
	["build-path", "panic at /rustc/0123456789abcdef0123456789abcdef/library/core/src/lib.rs"],
	["build-path", "src .cargo/registry/src/index.crates.io-1/foo"],
	["home-tilde", "open ~/git/app now"],
	["worktree-path", "branch lives in .worktrees/task-1"],
	["machine-name", "served from mac-mini"],
	["internal-host", "see https://box.lan/status"],
	["internal-host", "reach build-box.internal for logs"],
	["loopback-port", "visit localhost:3000/"],
	["loopback-port", "visit 127.0.0.1:8080/"],
	["private-ip", "connect to 192.168.1.20"],
	["private-ip", "connect to 10.0.0.7"],
	["private-ip", "connect to 172.16.5.9"],
	["private-ip", "connect to 100.101.102.103"],
	["private-ip", "connect to 169.254.1.2"],
	["private-ip", "connect to fd7a:115c:a1e0::1"],
	["private-ip", "connect to fe80::1"],
	["secret", `token ${FAKE_TOKEN}`],
	["secret", `key ${FAKE_AWS}`],
	["secret", `jwt ${FAKE_JWT}`],
	["secret", "-----BEGIN PRIVATE KEY-----"],
	["secret", 'password: "hunter2hunter2hunter2"'],
	["email", "write to alice@acme-test.io"],
	["source-map", "//# sourceMappingURL=app.js.map"],
];
for (const [id, line] of CAUGHT) {
	test(`rule ${id} catches: ${line.slice(0, 40)}`, () => {
		assert.ok(ruleIds(line).includes(id), `expected ${id} in ${JSON.stringify(ruleIds(line))}`);
	});
}

// ---- clean text: nothing fires -------------------------------------------------------------
const CLEAN = [
	"https://ningsuhen.github.io/posts/brev-tree-benchmark/ v1.2.3",
	"git@github.com and noreply@users.noreply.github.com",
	"retina image logo@2x.png and sprite@1x.webp",
	"a relative link ./about/ and an anchor #top",
];
for (const line of CLEAN) {
	test(`clean text passes: ${line.slice(0, 40)}`, () => {
		assert.deepEqual(ruleIds(line), []);
	});
}

// ---- one fixture per text rule: passes (a near-miss the rule must not fire on) --------------
const PASSES = [
	["home-path", "the path /posts/rust-learnings/ and 10 or 192 as plain numbers"],
	["build-path", "cargo config lives in .cargo/config.toml, not the registry"],
	["home-tilde", "home is where ~ is, not ~/ followed by nothing"],
	["worktree-path", "the word worktrees with no leading dot is just a word"],
	["machine-name", "a mac mini with a space is not the hyphenated name"],
	["internal-host", "the host build-box.example.com is public, not internal"],
	["loopback-port", "localhost with no port is not a loopback address"],
	["private-ip", "version 10.0.0 and 172.1.2 are not addresses"],
	["private-ip", "a public address 2001:db8::1 is not a private one"],
	["secret", 'password: "short" is under the twelve-character floor'],
	["email", "contact someone@example.com"],
];
for (const [id, line] of PASSES) {
	test(`rule ${id} passes: ${line.slice(0, 40)}`, () => {
		assert.deepEqual(ruleIds(line), [], `expected no rule to fire on ${JSON.stringify(line)}`);
	});
}

test("every rule id has both a caught and a passing fixture", () => {
	for (const { id } of RULES) {
		assert.ok(CAUGHT.some(([c]) => c === id), `no caught fixture for rule ${id}`);
		assert.ok(PASSES.some(([p]) => p === id), `no passing fixture for rule ${id}`);
	}
});

test("docs mode skips the rules marked docs:false (worktree path, loopback port)", () => {
	assert.deepEqual(ruleIds(".worktrees/task and localhost:3000", { docs: true }), []);
	assert.ok(ruleIds("/Users/alice/git", { docs: true }).includes("home-path"), "home-path still applies to docs");
});

test("an email hit is redacted, never echoed", () => {
	const [p] = scanLines("alice@acme-test.io", "f.html", { docs: false, binary: false, redactAll: false });
	assert.ok(!p.match.includes("alice@acme-test.io"));
});

test("every rule's own canary is caught and no docs rule flags clean text", () => {
	assert.deepEqual(selfTest(), []);
	assert.ok(RULES.length >= 10);
});

// ---- ../ escape ---------------------------------------------------------------------------
test("a relative link that escapes the scan root is flagged", () => {
	assert.ok(scanFixture("escape.html", '<a href="../../outside/secret.html">x</a>').includes("escaping-link"));
	assert.ok(scanFixture("escape.css", "a{background:url(../../outside/x.png)}").includes("escaping-link"));
});

test("a relative link that stays inside the root, or an absolute URL, is clean", () => {
	assert.deepEqual(scanFixture("sub/inside.html", '<a href="../other/page.html">x</a>'), []);
	assert.deepEqual(scanFixture("abs.html", '<a href="https://example.com/../x">x</a>'), []);
});

// ---- source maps and OS junk --------------------------------------------------------------
test("a .map file and OS junk files are flagged", () => {
	assert.ok(scanFixture("app.js.map", "{}").includes("source-map"));
	assert.ok(scanFixture("sub2/.DS_Store", "x").includes("os-junk"));
});

// ---- image metadata ------------------------------------------------------------------------
const u32be = (n) => Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const u32le = (n) => Buffer.from([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);
const pngChunk = (type, data = Buffer.alloc(0)) => Buffer.concat([u32be(data.length), Buffer.from(type, "latin1"), data, Buffer.alloc(4)]);
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = (...extra) => Buffer.concat([PNG_SIG, pngChunk("IHDR", Buffer.alloc(13)), ...extra.map((t) => pngChunk(t, Buffer.from("k\0v"))), pngChunk("IDAT", Buffer.alloc(2)), pngChunk("IEND")]);
const webpChunk = (type, data) => Buffer.concat([Buffer.from(type, "latin1"), u32le(data.length), data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)]);
const webp = (...extra) => {
	const body = Buffer.concat([Buffer.from("WEBP"), webpChunk("VP8 ", Buffer.alloc(4)), ...extra.map((t) => webpChunk(t, Buffer.from("meta")))]);
	return Buffer.concat([Buffer.from("RIFF"), u32le(body.length), body]);
};
const jpegSeg = (marker, payload) => Buffer.concat([Buffer.from([0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 255]), payload]);
const jpeg = (...markers) => Buffer.concat([Buffer.from([0xff, 0xd8]), jpegSeg(0xe0, Buffer.from("JFIF\0\x01\x01\0\0\x01\0\x01\0\0")), ...markers.map((m) => jpegSeg(m, Buffer.from("meta"))), Buffer.from([0xff, 0xda, 0, 2, 0, 0, 0xff, 0xd9])]);
const gifHead = Buffer.concat([Buffer.from("GIF89a"), Buffer.from([1, 0, 1, 0, 0, 0, 0])]);
const gif = (...blocks) => Buffer.concat([gifHead, ...blocks, Buffer.from([0x3b])]);
const GIF_COMMENT = Buffer.from([0x21, 0xfe, 3, 0x61, 0x62, 0x63, 0]);
const GIF_XMP = Buffer.concat([Buffer.from([0x21, 0xff, 11]), Buffer.from("XMP DataXMP"), Buffer.from([1, 0x61, 0])]);

const IMAGE_CASES = [
	["png tEXt", png("tEXt"), "png chunk tEXt"],
	["png zTXt", png("zTXt"), "png chunk zTXt"],
	["png iTXt", png("iTXt"), "png chunk iTXt"],
	["png eXIf", png("eXIf"), "png chunk eXIf"],
	["webp EXIF", webp("EXIF"), "webp chunk EXIF"],
	["webp XMP", webp("XMP "), "webp chunk XMP"],
	["jpeg APP1", jpeg(0xe1), "jpeg APP1 (EXIF/XMP)"],
	["jpeg APP13", jpeg(0xed), "jpeg APP13 (IPTC)"],
	["jpeg COM", jpeg(0xfe), "jpeg COM"],
	["gif comment", gif(GIF_COMMENT), "gif comment"],
	["gif XMP", gif(GIF_XMP), "gif XMP"],
];
for (const [name, buf, expected] of IMAGE_CASES) {
	test(`image metadata caught: ${name}`, () => {
		assert.deepEqual(imageMetadata(buf), [expected]);
	});
}

const CLEAN_IMAGES = [
	["png", png(), ".png"],
	["webp", webp(), ".webp"],
	["jpeg", jpeg(), ".jpg"],
	["gif", gif(), ".gif"],
];
for (const [name, buf] of CLEAN_IMAGES) {
	test(`clean image passes: ${name}`, () => {
		assert.deepEqual(imageMetadata(buf), []);
	});
}

test("scanFile reports image-metadata for an image file, and nothing for a clean one", () => {
	assert.ok(scanFixture("thumb.png", png("tEXt")).includes("image-metadata"));
	assert.ok(scanFixture("cover.webp", webp("EXIF")).includes("image-metadata"));
	assert.ok(scanFixture("photo.jpg", jpeg(0xe1)).includes("image-metadata"));
	assert.deepEqual(scanFixture("clean.png", png()), []);
	assert.deepEqual(scanFixture("clean.webp", webp()), []);
});

// ---- the scan skips gitignored SDLC build output --------------------------------------------
test("docs/<name>/dist is skipped; other docs folders are not", () => {
	assert.equal(isIgnoredOutput(path.join("docs", "site", "dist")), true);
	assert.equal(isIgnoredOutput(path.join("docs", "site", "records")), false);
	assert.equal(isIgnoredOutput(path.join("docs", "site", "dist", "assets")), false, "only the dist root is tested; walk never enters it");
	assert.equal(isIgnoredOutput("dist"), false, "the site's own dist/ is still scanned");
	assert.equal(isIgnoredOutput(path.join("public", "dist")), false);
});

test("walk lists files outside the ignored folder", () => {
	const root = path.join(dir, "walk");
	mkdirSync(path.join(root, "nested"), { recursive: true });
	writeFileSync(path.join(root, "a.txt"), "a");
	writeFileSync(path.join(root, "nested", "b.txt"), "b");
	assert.deepEqual([...walk(root)].map((f) => path.relative(root, f)).sort(), ["a.txt", path.join("nested", "b.txt")]);
});

// ---- the private-term list resolves through the git common dir ------------------------------
// The list is gitignored and lives only in the primary checkout, so a worktree's script directory has no
// copy. These tests prove the checker finds it anyway (and the run reports how many terms it applied).
// No test commits: git init/add/rev-parse/ls-files need no commit, and a commit would hit the host's
// off-hours hook. A worktree behaves like the "no local copy" case below: its script dir lacks the file
// and its git common dir points at the primary checkout.
const runGit = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

test("resolveDenylist: a copy beside the script wins", () => {
	const root = mkdtempSync(path.join(TMP_ROOT, "deny-local-"));
	const scripts = path.join(root, "scripts");
	mkdirSync(scripts, { recursive: true });
	writeFileSync(path.join(scripts, "leak-denylist.local.txt"), "term\n");
	assert.equal(resolveDenylist(root, scripts), path.join(scripts, "leak-denylist.local.txt"));
	rmSync(root, { recursive: true, force: true });
});

test("resolveDenylist: with no local copy it resolves through the git common dir to the primary checkout", () => {
	const root = mkdtempSync(path.join(TMP_ROOT, "deny-git-"));
	try {
		runGit(["init", "-q"], root);
		mkdirSync(path.join(root, "scripts"), { recursive: true });
		writeFileSync(path.join(root, "scripts", "leak-denylist.local.txt"), "term-a\n");
		const here = path.join(root, "wt-scripts"); // a script dir with no local copy, as in a worktree
		mkdirSync(here, { recursive: true });
		assert.equal(resolveDenylist(root, here), path.join(root, "scripts", "leak-denylist.local.txt"));
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("resolveDenylist: a git checkout with no list anywhere is null", () => {
	const root = mkdtempSync(path.join(TMP_ROOT, "deny-empty-"));
	try {
		runGit(["init", "-q"], root);
		const here = path.join(root, "scripts"); // no leak-denylist.local.txt in the checkout
		mkdirSync(here, { recursive: true });
		assert.equal(resolveDenylist(root, here), null);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

// ---- the tracked sweep covers every tracked file except named fixtures ----------------------
test("isCoveredByDirs: scan dirs and root docs are covered; scripts, src code and configs are not", () => {
	assert.equal(isCoveredByDirs("public/images/x.webp"), true);
	assert.equal(isCoveredByDirs("src/content/posts/a/index.mdx"), true);
	assert.equal(isCoveredByDirs("src/data/research.json"), true);
	assert.equal(isCoveredByDirs("src/standalone/research/x/meta.json"), true);
	assert.equal(isCoveredByDirs("docs/site/records/work.md"), true);
	assert.equal(isCoveredByDirs("CLAUDE.md"), true);
	assert.equal(isCoveredByDirs("LICENSE"), true);
	assert.equal(isCoveredByDirs("scripts/check-external-links.mjs"), false);
	assert.equal(isCoveredByDirs("src/components/Search.svelte"), false);
	assert.equal(isCoveredByDirs(".github/workflows/presubmit.yml"), false);
	assert.equal(isCoveredByDirs("astro.config.mjs"), false);
});

test("trackedScanTargets: yields the uncovered, non-fixture tracked files of a checkout", () => {
	const root = mkdtempSync(path.join(TMP_ROOT, "tracked-"));
	try {
		runGit(["init", "-q"], root);
		const files = {
			"scripts/foo.mjs": "x", // scanned
			"scripts/check-public-leaks.mjs": "x", // named fixture
			"pnpm-lock.yaml": "x", // named fixture
			"public/index.html": "x", // covered dir
			"CLAUDE.md": "x", // root doc
			"src/components/A.astro": "x", // scanned (the rest of src/)
			"src/content/posts/a/index.mdx": "x", // covered dir
			".github/workflows/presubmit.yml": "x", // scanned
		};
		for (const [rel, body] of Object.entries(files)) {
			const f = path.join(root, rel);
			mkdirSync(path.dirname(f), { recursive: true });
			writeFileSync(f, body);
		}
		runGit(["add", "-A"], root);
		assert.deepEqual(trackedScanTargets(root).sort(), [".github/workflows/presubmit.yml", "scripts/foo.mjs", "src/components/A.astro"]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("no named fixture is already covered by the directory scan", () => {
	// An exclusion for a path the directory scan already handles would be dead weight; this keeps the
	// fixture list honest.
	for (const rel of NAMED_FIXTURES) assert.equal(isCoveredByDirs(rel), false, `${rel} is already covered`);
});
