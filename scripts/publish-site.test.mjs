// Unit test for the publish step (scripts/publish-site.mjs): pack, preview and publish against a temporary
// bare repository. Run: node --test scripts/publish-site.test.mjs. Fixtures live in .tmp/ (gitignored); none
// of it is the site's real content, and no test reaches a real remote.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { after, test } from "node:test";
import { RULES } from "./check-public-leaks.mjs";
import {
	main,
	openPack,
	pack,
	publish,
	readIdentity,
	readTarget,
	resolvePreviewPath,
	stage,
	startPreview,
	verifyPack,
} from "./publish-site.mjs";

const TMP_ROOT = path.join(import.meta.dirname, "..", ".tmp");
mkdirSync(TMP_ROOT, { recursive: true });
const root = mkdtempSync(path.join(TMP_ROOT, "publish-step-"));
const packRoot = path.join(root, "packs");
after(() => rmSync(root, { recursive: true, force: true }));

const git = (cwd, args) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
const sha256 = (body) => createHash("sha256").update(body).digest("hex");
// CI has no git identity, so every publish here names its own.
const IDENTITY = { name: "Publish test", email: "1+publish@users.noreply.github.com" };

/** Writes a fake build. */
function writeDist(dir, files) {
	for (const [rel, body] of Object.entries(files)) {
		const file = path.join(dir, rel);
		mkdirSync(path.dirname(file), { recursive: true });
		writeFileSync(file, body);
	}
}

/** A fresh bare repository to publish into. */
function bareRepo(name) {
	const dir = path.join(root, name);
	mkdirSync(dir, { recursive: true });
	const init = git(dir, ["init", "-q", "--bare", "--initial-branch", "main"]);
	assert.equal(init.status, 0, init.stderr);
	return dir;
}

/** A target file pointing at `repo`. */
function targetFor(name, repo) {
	const file = path.join(root, `${name}.json`);
	writeFileSync(file, JSON.stringify({ url: repo, branch: "main" }));
	return file;
}

/** Refs the target holds; empty while it holds nothing. */
const refsOf = (repo) => git(repo, ["ls-remote"]).stdout.trim();
const treeOf = (repo) => git(repo, ["ls-tree", "-r", "--name-only", "main"]).stdout.trim().split("\n").sort();

const HOME = "<!doctype html><title>Home</title>";

// ---------------------------------------------------------------- pack

test("pack writes the built files and their SHA-256", () => {
	const dist = path.join(root, "dist-pack");
	const files = {
		"index.html": HOME,
		"about/index.html": "<!doctype html><title>About</title>",
		"assets/site.css": "body{margin:0}",
	};
	writeDist(dist, files);

	const { hash, dir, manifest } = pack(dist, packRoot);

	assert.match(hash, /^[0-9a-f]{64}$/);
	assert.deepEqual(
		manifest.files.map((f) => f.path),
		["about/index.html", "assets/site.css", "index.html"],
	);
	for (const [rel, body] of Object.entries(files)) {
		const entry = manifest.files.find((f) => f.path === rel);
		assert.equal(entry.sha256, sha256(body), rel);
		assert.equal(entry.bytes, Buffer.byteLength(body), rel);
		assert.equal(readFileSync(path.join(dir, rel), "utf8"), body, rel);
	}
	assert.equal(manifest.fileCount, 3);
	assert.deepEqual(JSON.parse(readFileSync(path.join(packRoot, `${hash}.json`), "utf8")), manifest);
});

test("the same bytes pack to the same hash", () => {
	const dist = path.join(root, "dist-twice");
	writeDist(dist, { "index.html": HOME });
	assert.equal(pack(dist, packRoot).hash, pack(dist, packRoot).hash);
});

test("a missing build is refused", () => {
	assert.throws(() => pack(path.join(root, "no-dist"), packRoot), /not found/);
});

test("pack refuses a build that still carries the in-place editor tag", () => {
	const dist = path.join(root, "dist-editor");
	writeDist(dist, {
		"index.html": `<meta name="edit-source" content="{}"><title>Hi</title>`,
		"clean.html": "<!doctype html><title>Clean</title>",
	});
	assert.throws(() => pack(dist, packRoot), /in-place editor tag/);
});

test("pack refuses anything that is not a regular file or a directory", () => {
	const dist = path.join(root, "dist-symlink");
	writeDist(dist, { "index.html": HOME });
	const outside = path.join(root, "outside.html");
	writeFileSync(outside, "<!doctype html><title>Outside</title>");
	symlinkSync(outside, path.join(dist, "link.html"));
	assert.throws(() => pack(dist, packRoot), /not a regular file or a directory/);

	// A link that appears after packing is refused too, so nothing downstream copies or serves it.
	const clean = path.join(root, "dist-clean-link");
	writeDist(clean, { "index.html": HOME });
	const { hash, dir } = pack(clean, packRoot);
	symlinkSync(outside, path.join(dir, "link.html"));
	assert.match(openPack(hash, packRoot).error, /not a regular file or a directory/);
});

test("verifyPack reports a changed, a missing and an unexpected file", () => {
	const dist = path.join(root, "dist-verify");
	writeDist(dist, { "index.html": HOME, "old.html": "gone soon" });
	const { dir, manifest } = pack(dist, packRoot);

	writeFileSync(path.join(dir, "index.html"), "tampered");
	writeFileSync(path.join(dir, "extra.html"), "not packed");
	rmSync(path.join(dir, "old.html"));

	const problems = verifyPack(dir, manifest);
	assert.ok(problems.includes("changed index.html"), problems.join("; "));
	assert.ok(problems.includes("missing old.html"), problems.join("; "));
	assert.ok(problems.includes("unexpected extra.html"), problems.join("; "));
});

// ---------------------------------------------------------------- the pack a hash names

test("a pack whose files and manifest both changed is refused", () => {
	const dist = path.join(root, "dist-drift");
	writeDist(dist, { "index.html": HOME });
	const { hash, dir, manifest } = pack(dist, packRoot);

	// Swap the bytes and rewrite the manifest to match: the hash named on the command line still means the
	// old bytes, so trusting the manifest alone would publish something else under it.
	const swapped = "<!doctype html><title>Swapped</title>";
	writeFileSync(path.join(dir, "index.html"), swapped);
	writeFileSync(
		path.join(packRoot, `${hash}.json`),
		JSON.stringify({ ...manifest, files: manifest.files.map((f) => ({ ...f, sha256: sha256(swapped) })) }, null, 2),
	);

	const opened = openPack(hash, packRoot);
	assert.match(opened.error, /does not hold the bytes it names/);
	const result = publish(hash, { targetFile: targetFor("drift", bareRepo("target-drift.git")), packRoot, identity: IDENTITY });
	assert.equal(result.ok, false);
	assert.match(result.reason, /does not hold the bytes it names/);
});

// ---------------------------------------------------------------- preview

test("a request path resolves inside the pack and nowhere else", () => {
	const dist = path.join(root, "dist-resolve");
	writeDist(dist, { "index.html": HOME, "about/index.html": "<!doctype html>" });
	const { dir } = pack(dist, packRoot);

	assert.equal(resolvePreviewPath(dir, "/"), path.join(dir, "index.html"));
	assert.equal(resolvePreviewPath(dir, "/index.html"), path.join(dir, "index.html"));
	assert.equal(resolvePreviewPath(dir, "/about/"), path.join(dir, "about", "index.html"));
	assert.equal(resolvePreviewPath(dir, "/nope.html"), null);
	// Encoded and plain escapes both stay out of the pack.
	assert.equal(resolvePreviewPath(dir, "/..%2f..%2fetc%2fpasswd"), null);
	assert.equal(resolvePreviewPath(dir, "/../../../etc/passwd"), null);
	assert.equal(resolvePreviewPath(dir, "/%2e%2e%2findex.html"), null);
});

test("preview serves exactly the packed files, on a port that is not the dev port", async () => {
	const dist = path.join(root, "dist-preview");
	writeDist(dist, { "index.html": HOME, "assets/site.css": "body{margin:0}" });
	const { dir } = pack(dist, packRoot);

	const handle = await startPreview(dir);
	try {
		assert.notEqual(handle.port, 8050);
		const page = await fetch(new URL("index.html", handle.url));
		assert.equal(page.status, 200);
		assert.equal(page.headers.get("content-type"), "text/html; charset=utf-8");
		// No kept-alive socket may outlive a preview: the next one binds the same port.
		assert.equal(page.headers.get("connection"), "close");
		assert.equal(await page.text(), HOME);
		assert.equal((await fetch(new URL("assets/site.css", handle.url))).status, 200);
		assert.equal((await fetch(new URL("nope.html", handle.url))).status, 404);
		// A HEAD asks for the headers only.
		const head = await fetch(new URL("index.html", handle.url), { method: "HEAD" });
		assert.equal(head.headers.get("content-length"), String(Buffer.byteLength(HOME)));
	} finally {
		await handle.close();
	}
});

// ---------------------------------------------------------------- identity

test("readIdentity takes the repository's own git config, and only a noreply address", () => {
	const repo = path.join(root, "identity-source");
	mkdirSync(repo, { recursive: true });
	assert.equal(git(repo, ["init", "-q"]).status, 0);
	git(repo, ["config", "user.name", "Someone"]);
	git(repo, ["config", "user.email", "someone@example.com"]);
	assert.throws(() => readIdentity(repo), /not a GitHub noreply address/);
	git(repo, ["config", "--unset", "user.name"]);
	assert.throws(() => readIdentity(repo), /not a GitHub noreply address/);
	git(repo, ["config", "user.name", "Someone"]);
	git(repo, ["config", "user.email", "1+someone@users.noreply.github.com"]);
	assert.deepEqual(readIdentity(repo), { name: "Someone", email: "1+someone@users.noreply.github.com" });
});

test("publish commits under the noreply identity, and refuses any other", () => {
	const repo = bareRepo("target-identity.git");
	const targetFile = targetFor("identity", repo);
	const dist = path.join(root, "dist-identity");
	writeDist(dist, { "index.html": HOME });
	const { hash } = pack(dist, packRoot);

	const bad = publish(hash, { targetFile, packRoot, identity: { name: "Someone", email: "someone@example.com" } });
	assert.equal(bad.ok, false);
	assert.match(bad.reason, /not a GitHub noreply address/);
	assert.equal(refsOf(repo), "");

	const good = publish(hash, { targetFile, packRoot, identity: IDENTITY });
	assert.equal(good.ok, true, good.output ?? "");
	assert.equal(git(repo, ["log", "-1", "--format=%ae", "main"]).stdout.trim(), IDENTITY.email);
	assert.equal(git(repo, ["log", "-1", "--format=%ce", "main"]).stdout.trim(), IDENTITY.email);
	assert.equal(git(repo, ["log", "-1", "--format=%an", "main"]).stdout.trim(), IDENTITY.name);
});

// ---------------------------------------------------------------- publish

test("readTarget reads the untracked local file, and null when it is not there", () => {
	const file = path.join(root, "target.json");
	assert.equal(readTarget(file), null);
	writeFileSync(file, JSON.stringify({ url: "https://example.invalid/site.git" }));
	assert.deepEqual(readTarget(file), { url: "https://example.invalid/site.git", branch: "main" });
	writeFileSync(file, JSON.stringify({ url: "https://example.invalid/site.git", branch: "output" }));
	assert.equal(readTarget(file).branch, "output");
	writeFileSync(file, "{ not json");
	assert.throws(() => readTarget(file), /not valid JSON/);
	writeFileSync(file, JSON.stringify({ branch: "output" }));
	assert.throws(() => readTarget(file), /needs a "url"/);
});

test("publish refuses with no target and changes nothing", () => {
	const repo = bareRepo("target-none.git");
	const dist = path.join(root, "dist-no-target");
	writeDist(dist, { "index.html": HOME });
	const { hash } = pack(dist, packRoot);

	const result = publish(hash, { targetFile: path.join(root, "absent-target.json"), packRoot, identity: IDENTITY });

	assert.equal(result.ok, false);
	assert.match(result.reason, /no publish target/);
	assert.equal(refsOf(repo), "");
});

test("publish pushes exactly the packed files to the target", () => {
	const repo = bareRepo("target-push.git");
	const targetFile = targetFor("push", repo);
	const dist = path.join(root, "dist-push");
	const files = { "index.html": HOME, "assets/site.css": "body{margin:0}", "nested/deep/page.html": "<p>deep</p>" };
	writeDist(dist, files);
	const { hash, manifest } = pack(dist, packRoot);

	const result = publish(hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(result.ok, true, result.output ?? "");
	assert.equal(result.files, manifest.fileCount);
	assert.deepEqual(treeOf(repo), Object.keys(files).sort());
	for (const [rel, body] of Object.entries(files)) {
		assert.equal(git(repo, ["show", `main:${rel}`]).stdout, body, rel);
	}
	assert.equal(git(repo, ["log", "-1", "--format=%s", "main"]).stdout.trim(), `publish ${hash}`);
});

test("an exclude file on the machine cannot drop a packed file", () => {
	const repo = bareRepo("target-exclude.git");
	const targetFile = targetFor("exclude", repo);
	const dist = path.join(root, "dist-exclude");
	writeDist(dist, { "index.html": HOME, "assets/site.css": "body{margin:0}" });
	const { hash } = pack(dist, packRoot);

	// A global excludesFile would silently leave the stylesheet out of the commit.
	const globalConfig = path.join(root, "global-gitconfig");
	const excludes = path.join(root, "global-excludes");
	writeFileSync(excludes, "*.css\n");
	writeFileSync(globalConfig, `[core]\n\texcludesFile = ${excludes}\n`);
	process.env.GIT_CONFIG_GLOBAL = globalConfig;
	try {
		const result = publish(hash, { targetFile, packRoot, identity: IDENTITY });
		assert.equal(result.ok, true, result.output ?? "");
	} finally {
		delete process.env.GIT_CONFIG_GLOBAL;
	}

	assert.deepEqual(treeOf(repo), ["assets/site.css", "index.html"]);
});

/** Puts a commit with `subject` on `repo`'s main branch, the way a person or another tool would. */
function seedBranch(repo, name, subject) {
	const seed = path.join(root, name);
	mkdirSync(seed, { recursive: true });
	assert.equal(git(seed, ["init", "-q", "--initial-branch", "main"]).status, 0);
	writeFileSync(path.join(seed, "index.html"), "<!doctype html><title>Theirs</title>");
	writeFileSync(path.join(seed, "theirs.txt"), "kept");
	git(seed, ["add", "-A"]);
	const committed = git(seed, [
		"-c", "user.name=Someone",
		"-c", "user.email=1+someone@users.noreply.github.com",
		"commit", "-q", "-m", subject,
	]);
	assert.equal(committed.status, 0, committed.stderr);
	assert.equal(git(seed, ["push", "-q", repo, "HEAD:refs/heads/main"]).status, 0);
}

test("a branch this step did not write is refused, not replaced", () => {
	const repo = bareRepo("target-foreign.git");
	const targetFile = targetFor("foreign", repo);
	// Someone else's commit on the branch: an ordinary push would still replace its whole tree.
	seedBranch(repo, "seed", "a change from elsewhere");

	const dist = path.join(root, "dist-foreign");
	writeDist(dist, { "index.html": HOME });
	const result = publish(pack(dist, packRoot).hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(result.ok, false);
	assert.match(result.reason, /was not written by this step/);
	assert.deepEqual(treeOf(repo), ["index.html", "theirs.txt"]);
	assert.equal(git(repo, ["show", "main:theirs.txt"]).stdout, "kept");
});

test("a subject that only looks like this step's marker is refused", () => {
	const repo = bareRepo("target-lookalike.git");
	const targetFile = targetFor("lookalike", repo);
	// "publish " on its own is not enough: the whole subject has to be the marker and a hash.
	seedBranch(repo, "seed-lookalike", "publish a new post");

	const dist = path.join(root, "dist-lookalike");
	writeDist(dist, { "index.html": HOME });
	const result = publish(pack(dist, packRoot).hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(result.ok, false);
	assert.match(result.reason, /was not written by this step/);
	assert.deepEqual(treeOf(repo), ["index.html", "theirs.txt"]);
});

test("a second publish lands on top, so the push is never a force", () => {
	const repo = bareRepo("target-again.git");
	const targetFile = targetFor("again", repo);

	const first = path.join(root, "dist-first");
	writeDist(first, { "index.html": HOME, "stale.html": "not in the next build" });
	assert.equal(publish(pack(first, packRoot).hash, { targetFile, packRoot, identity: IDENTITY }).ok, true);

	const second = path.join(root, "dist-second");
	writeDist(second, { "index.html": "<!doctype html><title>Second</title>" });
	const again = publish(pack(second, packRoot).hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(again.ok, true, again.output ?? "");
	assert.deepEqual(treeOf(repo), ["index.html"]);
	assert.equal(git(repo, ["show", "main:index.html"]).stdout, "<!doctype html><title>Second</title>");
	assert.equal(git(repo, ["rev-list", "--count", "main"]).stdout.trim(), "2");
});

test("publishing the same pack again changes nothing", () => {
	const repo = bareRepo("target-same.git");
	const targetFile = targetFor("same", repo);
	const dist = path.join(root, "dist-same");
	writeDist(dist, { "index.html": HOME });
	const { hash } = pack(dist, packRoot);

	assert.equal(publish(hash, { targetFile, packRoot, identity: IDENTITY }).ok, true);
	const again = publish(hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(again.ok, true, again.output ?? "");
	assert.equal(git(repo, ["rev-list", "--count", "main"]).stdout.trim(), "1");
});

test("publish refuses a pack whose files or manifest moved", () => {
	const repo = bareRepo("target-tampered.git");
	const targetFile = targetFor("tampered", repo);
	const dist = path.join(root, "dist-tampered");
	writeDist(dist, { "index.html": HOME });
	const { hash, dir, manifest } = pack(dist, packRoot);

	// Files changed under an untouched hash: the bytes are no longer what the hash names.
	writeFileSync(path.join(dir, "index.html"), "tampered after packing");
	const changed = publish(hash, { targetFile, packRoot, identity: IDENTITY });
	assert.equal(changed.ok, false);
	assert.match(changed.reason, /does not hold the bytes it names/);

	// The manifest changed under untouched files: the listing no longer describes the pack.
	writeFileSync(path.join(dir, "index.html"), HOME);
	writeFileSync(
		path.join(packRoot, `${hash}.json`),
		JSON.stringify({ ...manifest, files: manifest.files.map((f) => ({ ...f, sha256: sha256("something else") })) }, null, 2),
	);
	const drifted = publish(hash, { targetFile, packRoot, identity: IDENTITY });
	assert.equal(drifted.ok, false);
	assert.match(drifted.reason, /does not match its manifest/);
	assert.ok(drifted.problems.some((p) => p.includes("changed index.html")));
	assert.equal(refsOf(repo), "");
});

test("publish refuses when the leak check does not pass", () => {
	const repo = bareRepo("target-leak.git");
	const targetFile = targetFor("leak", repo);
	// The canary comes from the checker's own rules, so this file carries no literal private path.
	const canary = RULES.find((rule) => rule.id === "home-path").canary;
	const dist = path.join(root, "dist-leak");
	writeDist(dist, { "index.html": `<p>${canary}</p>` });
	const { hash } = pack(dist, packRoot);

	const result = publish(hash, { targetFile, packRoot, identity: IDENTITY });

	assert.equal(result.ok, false);
	assert.match(result.reason, /leak check/);
	assert.match(result.output, /home-path/);
	assert.equal(refsOf(repo), "");
});

test("publish refuses an unknown pack", () => {
	const targetFile = targetFor("unknown", bareRepo("target-unknown.git"));
	const result = publish("0".repeat(64), { targetFile, packRoot, identity: IDENTITY });
	assert.equal(result.ok, false);
	assert.match(result.reason, /no pack/);
});

test("a publish ignores git state the calling process left behind", () => {
	const repo = bareRepo("target-inherited.git");
	const targetFile = targetFor("inherited", repo);
	const dist = path.join(root, "dist-inherited");
	writeDist(dist, { "index.html": HOME });
	const { hash } = pack(dist, packRoot);

	const keys = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"];
	const saved = keys.map((key) => process.env[key]);
	for (const key of keys) process.env[key] = path.join(root, "not-a-repository");
	try {
		const result = publish(hash, { targetFile, packRoot, identity: IDENTITY });
		assert.equal(result.ok, true, result.output ?? "");
	} finally {
		keys.forEach((key, index) => (saved[index] === undefined ? delete process.env[key] : (process.env[key] = saved[index])));
	}

	assert.deepEqual(treeOf(repo), ["index.html"]);
});

test("the pack root holds no leftover work directory", () => {
	const repo = bareRepo("target-clean.git");
	const targetFile = targetFor("clean", repo);
	const dist = path.join(root, "dist-clean");
	writeDist(dist, { "index.html": HOME });
	assert.equal(publish(pack(dist, packRoot).hash, { targetFile, packRoot, identity: IDENTITY }).ok, true);

	assert.deepEqual(readdirSync(packRoot).filter((name) => name.startsWith(".work-")), []);
});

// ---------------------------------------------------------------- stage

test("stage packs, leak-checks, and serves when the check passes", async () => {
	const dist = path.join(root, "dist-stage-ok");
	writeDist(dist, { "index.html": HOME, "assets/site.css": "body{margin:0}" });

	const result = await stage(dist, { packRoot });

	try {
		assert.equal(result.ok, true, result.output ?? "");
		assert.match(result.hash, /^[0-9a-f]{64}$/);
		assert.match(result.url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
		// The served files match the packed ones.
		const page = await fetch(new URL("index.html", result.url));
		assert.equal(page.status, 200);
		assert.equal(await page.text(), HOME);
		assert.equal((await fetch(new URL("assets/site.css", result.url))).status, 200);
	} finally {
		if (result.close) await result.close();
	}
});

test("stage refuses and serves nothing when the leak check fails", async () => {
	// The canary comes from the checker's own rules, so this file carries no literal private path.
	const canary = RULES.find((rule) => rule.id === "home-path").canary;
	const dist = path.join(root, "dist-stage-leak");
	writeDist(dist, { "index.html": `<p>${canary}</p>` });

	// Use a leakScript override that always fails, the way the publish tests do.
	const failScript = path.join(root, "fail-leak.mjs");
	writeFileSync(failScript, `console.error("FAIL [home-path] index.html:1  ${canary}"); process.exit(1);`);

	const result = await stage(dist, { packRoot, leakScript: failScript });

	assert.equal(result.ok, false);
	assert.match(result.reason, /leak check/);
	assert.match(result.output, /home-path/);
	// No server was started, so no close function.
	assert.equal(result.close, undefined);
});

test("stage binds a port 4400 or higher, never the reserved dev port", async () => {
	const dist = path.join(root, "dist-stage-port");
	writeDist(dist, { "index.html": HOME });

	const result = await stage(dist, { packRoot });

	try {
		assert.equal(result.ok, true, result.output ?? "");
		const url = new URL(result.url);
		const port = parseInt(url.port, 10);
		assert.ok(port >= 4400, `port ${port} is below 4400`);
		assert.notEqual(port, 8050, "port is the reserved dev port");
	} finally {
		if (result.close) await result.close();
	}
});

test("stage skips a busy port and binds the next free one", async () => {
	const dist = path.join(root, "dist-stage-busy");
	writeDist(dist, { "index.html": HOME });

	// Bind a server on 4400 to make it busy. If something else already holds 4400, carry on without it.
	let blocker;
	try {
		blocker = await new Promise((resolve, reject) => {
			const server = createServer(() => {});
			server.once("error", reject);
			server.listen(4400, "127.0.0.1", () => resolve(server));
		});
	} catch (err) {
		if (err.code !== "EADDRINUSE") throw err;
		// Port 4400 is already busy, which is what this test needs.
	}

	try {
		const result = await stage(dist, { packRoot });

		try {
			assert.equal(result.ok, true, result.output ?? "");
			const url = new URL(result.url);
			const port = parseInt(url.port, 10);
			// 4400 is busy either way, so stage must have moved past it.
			assert.ok(port > 4400, `port ${port} should be above the busy 4400`);
		} finally {
			if (result.close) await result.close();
		}
	} finally {
		if (blocker) blocker.close();
	}
});

// ---------------------------------------------------------------- main CLI path

test("main stage returns 1 when the leak check fails", async () => {
	const dist = path.join(root, "dist-main-leak");
	writeDist(dist, { "index.html": "<!doctype html><title>Test</title>" });

	// A leak script that always fails.
	const failScript = path.join(root, "fail-main-leak.mjs");
	writeFileSync(failScript, `console.error("FAIL [home-path] index.html:1"); process.exit(1);`);

	const code = await main(["stage", dist], { packRoot, leakScript: failScript });
	assert.equal(code, 1);
});

test("main stage returns 1 when the dist directory is missing", async () => {
	const missingDir = path.join(root, "no-such-dist");

	const code = await main(["stage", missingDir], { packRoot });
	assert.equal(code, 1);
});
