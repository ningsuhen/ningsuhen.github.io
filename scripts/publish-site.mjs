// Publish step for the site: pack a build, preview exactly those files, then push that one pack to a target
// repository. Nothing here is part of the default build or the current deploy, and no workflow runs it.
//
//	node scripts/publish-site.mjs pack [dist]     pack a build into .tmp/publish/<hash>/ plus a manifest
//	node scripts/publish-site.mjs preview <hash> serve exactly those files, loopback only
//	node scripts/publish-site.mjs stage [dist]    pack, leak-check, and preview in one command
//	node scripts/publish-site.mjs publish <hash> leak-check the pack, then push it to the target
//
// The target is an untracked local file at the repo root (.publish-target.json, gitignored, never committed):
//
//	{ "url": "<git remote>", "branch": "<branch, default main>" }
//
// A pack is only ever published as the bytes its hash names, to a branch this step already wrote to, under a
// GitHub noreply identity. Anything else — no target, a pack that drifted, a branch someone else owns, a
// leak-check failure — refuses and changes nothing. The push is never forced.
//
// The public build carries no in-place editor contract: build it with PUBLIC_OUTPUT=true so no post page
// emits <meta name="edit-source">. pack refuses a build that still carries it, and the default build is
// unchanged.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PACK_ROOT = path.join(ROOT, ".tmp", "publish");
const TARGET_FILE = path.join(ROOT, ".publish-target.json");
const LEAK_SCRIPT = path.join(HERE, "check-public-leaks.mjs");
// The always-on dev server owns this port, so preview never binds it.
const RESERVED_PORT = 8050;
const LOOPBACK = "127.0.0.1";
// Preview server binds starting from this port upward; never the reserved dev port.
const PREVIEW_PORT_START = 4400;
const PREVIEW_PORT_MAX_ATTEMPTS = 20;
// Every commit this step writes to the target branch is "publish <hash>", which is how it tells its own
// branch from one that belongs to something else. The whole subject has to match: a person writing "publish
// a new post" is not this step.
const COMMIT_PREFIX = "publish ";
const PUBLISHED_TIP = /^publish [0-9a-f]{64}$/;
// The in-place editor contract, which only a source build carries (src/pages/posts/[...slug].astro).
const EDIT_SOURCE_TAG = /<meta[^>]*\bname=["']edit-source["']/;
const NOREPLY_SUFFIX = "@users.noreply.github.com";
// Git state a parent process may have left behind: it would point these calls at the wrong repository.
const INHERITED_GIT_KEYS = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"];

/** A path for messages: relative to the repo when inside it, so no absolute home path is ever echoed. */
function show(target) {
	const rel = path.relative(ROOT, target);
	return rel && rel !== ".." && !rel.startsWith(`..${path.sep}`) ? rel : "(outside the repo)";
}

/**
 * Relative paths of every file under `dir`, sorted bytewise so a pack is reproducible. Anything that is not
 * a regular file or a directory — a symlink above all — is refused rather than skipped: pack would never see
 * it, the leak check would never read it, and cpSync would copy its target whatever it was.
 */
function walkFiles(dir, base = dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walkFiles(full, base, out);
		else if (entry.isFile()) out.push(path.relative(base, full));
		else throw new Error(`${show(full)} is not a regular file or a directory`);
	}
	return out;
}

const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);

/** Every file under `dir` with its size and SHA-256, sorted by path. */
function entriesOf(dir) {
	return walkFiles(dir)
		.map((rel) => {
			const body = readFileSync(path.join(dir, rel));
			return { path: rel, bytes: body.byteLength, sha256: createHash("sha256").update(body).digest("hex") };
		})
		.sort(byPath);
}

/** The hash a set of files adds up to: the sorted path-and-digest list. The same bytes always give the same hash. */
const digest = (entries) =>
	createHash("sha256")
		.update([...entries].sort(byPath).map((e) => `${e.path}\n${e.sha256}\n`).join(""))
		.digest("hex");

/** The hash the files now in `dir` add up to. */
const digestOf = (dir) => digest(entriesOf(dir));

/**
 * Copies a build into `packRoot/<hash>/` and writes `<hash>.json` beside it: every file, its SHA-256 and its
 * size. A build that still carries the in-place editor tag is refused: that tag belongs to a source build.
 */
export function pack(distDir = path.join(ROOT, "dist"), packRoot = PACK_ROOT) {
	if (!existsSync(distDir)) throw new Error(`pack: ${show(distDir)} not found; run pnpm build first`);
	const entries = entriesOf(distDir);
	if (!entries.length) throw new Error(`pack: ${show(distDir)} holds no files`);
	for (const entry of entries) {
		if (!entry.path.toLowerCase().endsWith(".html")) continue;
		if (EDIT_SOURCE_TAG.test(readFileSync(path.join(distDir, entry.path), "utf8"))) {
			throw new Error(`pack: ${entry.path} carries the in-place editor tag; build with PUBLIC_OUTPUT=true`);
		}
	}
	const hash = digest(entries);
	const dir = path.join(packRoot, hash);
	mkdirSync(packRoot, { recursive: true });
	rmSync(dir, { recursive: true, force: true });
	for (const entry of entries) {
		const dest = path.join(dir, entry.path);
		mkdirSync(path.dirname(dest), { recursive: true });
		writeFileSync(dest, readFileSync(path.join(distDir, entry.path)));
	}
	const manifest = { hash, fileCount: entries.length, files: entries };
	writeFileSync(path.join(packRoot, `${hash}.json`), `${JSON.stringify(manifest, null, 2)}\n`);
	return { hash, dir, manifest };
}

/** The manifest written by pack, or null when there is no such pack. */
export function readManifest(packRoot = PACK_ROOT, hash = "") {
	const file = path.join(packRoot, `${hash}.json`);
	return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

/** Ways `dir` differs from `manifest`: a missing file, a changed one, or one that should not be there. */
export function verifyPack(dir, manifest) {
	if (!existsSync(dir)) return [`pack ${manifest.hash} is missing`];
	const problems = [];
	const wanted = new Map(manifest.files.map((f) => [f.path, f]));
	for (const [rel, want] of wanted) {
		const file = path.join(dir, rel);
		if (!existsSync(file)) {
			problems.push(`missing ${rel}`);
			continue;
		}
		const sha256 = createHash("sha256")
			.update(readFileSync(file))
			.digest("hex");
		if (sha256 !== want.sha256) problems.push(`changed ${rel}`);
	}
	for (const rel of walkFiles(dir)) {
		if (!wanted.has(rel)) problems.push(`unexpected ${rel}`);
	}
	return problems;
}

/**
 * The pack a hash names, proved three ways before anything reads or serves it: it is there, the files now in
 * it add up to that hash, and they match the manifest beside it. A manifest edited to match changed files
 * still fails the second check, because the hash on the command line was never recomputed.
 */
export function openPack(hash, packRoot = PACK_ROOT) {
	const dir = path.join(packRoot, hash);
	if (!existsSync(dir)) return { error: `no pack ${hash} in ${show(packRoot)}; run pack first` };
	let manifest;
	let held;
	try {
		manifest = readManifest(packRoot, hash);
		held = digestOf(dir);
	} catch (error) {
		return { error: error.message };
	}
	if (!manifest) return { error: `no pack ${hash} in ${show(packRoot)}; run pack first` };
	if (held !== hash) return { error: `pack ${hash} does not hold the bytes it names` };
	const problems = verifyPack(dir, manifest);
	if (problems.length) return { error: `pack ${hash} does not match its manifest`, problems };
	return { dir, manifest };
}

const CONTENT_TYPES = new Map([
	[".css", "text/css; charset=utf-8"],
	[".gif", "image/gif"],
	[".html", "text/html; charset=utf-8"],
	[".ico", "image/x-icon"],
	[".jpeg", "image/jpeg"],
	[".jpg", "image/jpeg"],
	[".js", "text/javascript; charset=utf-8"],
	[".json", "application/json; charset=utf-8"],
	[".mjs", "text/javascript; charset=utf-8"],
	[".png", "image/png"],
	[".svg", "image/svg+xml"],
	[".txt", "text/plain; charset=utf-8"],
	[".wasm", "application/wasm"],
	[".webp", "image/webp"],
	[".woff", "font/woff"],
	[".woff2", "font/woff2"],
	[".xml", "application/xml; charset=utf-8"],
]);

/**
 * The file inside `dir` a request path names, or null. Only files under `dir` are reachable: a path that
 * resolves outside it, however it is encoded, is refused.
 */
export function resolvePreviewPath(dir, requestPath) {
	let decoded;
	try {
		decoded = decodeURIComponent(requestPath);
	} catch {
		return null;
	}
	const rel = decoded.replace(/^\/+/, "");
	const stem = rel.replace(/\/+$/, "");
	const candidates = stem === "" ? ["index.html"] : [stem, `${stem}/index.html`];
	for (const candidate of candidates) {
		const file = path.resolve(dir, candidate);
		if (file === dir || !file.startsWith(`${dir}${path.sep}`)) continue;
		if (existsSync(file) && statSync(file).isFile()) return file;
	}
	return null;
}

/**
 * The leak check on a directory. Returns {ok: true} when it passes, or {ok: false, output} when it fails.
 * Shared by publish and stage so the check runs the same way in both.
 */
function runLeakCheck(dir, leakScript = LEAK_SCRIPT) {
	const leak = spawnSync(process.execPath, [leakScript, dir], { encoding: "utf8" });
	return leak.status === 0 ? { ok: true } : { ok: false, output: text(leak) };
}

/**
 * Binds on a loopback port starting from PREVIEW_PORT_START; the reserved dev port is never used. Tries
 * PREVIEW_PORT_START and upward, skipping busy ports, up to PREVIEW_PORT_MAX_ATTEMPTS.
 */
function listenFree(server, host, attempt = 0) {
	if (attempt >= PREVIEW_PORT_MAX_ATTEMPTS) {
		return Promise.reject(new Error(`preview: could not bind a loopback port after ${PREVIEW_PORT_MAX_ATTEMPTS} attempts`));
	}
	const port = PREVIEW_PORT_START + attempt;
	if (port === RESERVED_PORT) {
		// Reserved port: skip it and try the next.
		return listenFree(server, host, attempt + 1);
	}
	return new Promise((resolve, reject) => {
		const onError = (err) => {
			server.removeListener("listening", onListening);
			if (err.code === "EADDRINUSE" || err.code === "EACCES") {
				// Port busy: try the next one.
				resolve(listenFree(server, host, attempt + 1));
				return;
			}
			reject(new Error(`preview: could not bind a loopback port: ${err.message}`));
		};
		const onListening = () => {
			const { port: boundPort } = server.address();
			server.removeListener("error", onError);
			resolve({
				port: boundPort,
				url: `http://${host}:${boundPort}/`,
				close: () => new Promise((done) => server.close(done)),
			});
		};
		server.once("error", onError);
		server.once("listening", onListening);
		server.listen(port, host);
	});
}

/** Serves a pack and nothing else, on the loopback interface. */
export function startPreview(dir, host = LOOPBACK) {
	if (!existsSync(dir)) return Promise.reject(new Error(`preview: ${show(dir)} is not a pack`));
	const server = createServer((req, res) => {
		// One request per connection. Every preview binds the same port, so a client that kept a socket open
		// would send the next preview's first request down the closed one.
		res.setHeader("connection", "close");
		const file = req.url ? resolvePreviewPath(dir, new URL(req.url, "http://preview").pathname) : null;
		if (!file) {
			res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
			res.end("not found");
			return;
		}
		const body = readFileSync(file);
		res.writeHead(200, {
			"content-type": CONTENT_TYPES.get(path.extname(file).toLowerCase()) ?? "application/octet-stream",
			"content-length": body.byteLength,
		});
		res.end(req.method === "HEAD" ? undefined : body);
	});
	return listenFree(server, host);
}

/** The target from the untracked local file, or null when that file is not there. */
export function readTarget(file = TARGET_FILE) {
	if (!existsSync(file)) return null;
	let parsed;
	try {
		parsed = JSON.parse(readFileSync(file, "utf8"));
	} catch {
		throw new Error(`publish: ${show(file)} is not valid JSON`);
	}
	const url = typeof parsed?.url === "string" ? parsed.url.trim() : "";
	if (!url) throw new Error(`publish: ${show(file)} needs a "url"`);
	const branch = typeof parsed?.branch === "string" && parsed.branch.trim() ? parsed.branch.trim() : "main";
	return { url, branch };
}

/**
 * The identity check: a GitHub noreply address or nothing. A personal address in a public repository's
 * history cannot be taken back, so anything else refuses. The address is never echoed.
 */
function requireNoreply(identity) {
	if (!identity?.name || !identity.email?.endsWith(NOREPLY_SUFFIX)) {
		throw new Error("publish: the git identity is not a GitHub noreply address; nothing was changed");
	}
	return { name: identity.name, email: identity.email };
}

/** The identity a publish commits under: this repository's own git config. */
export function readIdentity(root = ROOT) {
	const read = (key) => spawnSync("git", ["-C", root, "config", "--get", key], { encoding: "utf8" }).stdout.trim();
	return requireNoreply({ name: read("user.name"), email: read("user.email") });
}

const git = (cwd, args, env) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env });
const text = (result) => `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();

/**
 * The environment every git call runs in: no git directory state inherited from the caller, and the publish
 * identity set explicitly, so a commit never picks up whatever the machine's global config happens to hold.
 */
function gitEnv(identity) {
	const env = { ...process.env };
	for (const key of INHERITED_GIT_KEYS) delete env[key];
	return {
		...env,
		GIT_AUTHOR_NAME: identity.name,
		GIT_AUTHOR_EMAIL: identity.email,
		GIT_COMMITTER_NAME: identity.name,
		GIT_COMMITTER_EMAIL: identity.email,
	};
}

/**
 * Lays the packed files down as one commit on the target branch and pushes it. The commit holds the pack and
 * nothing else: whatever the branch had is cleared first. History stays linear, so the push is never forced.
 */
function pushPack(dir, manifest, target, packRoot, env) {
	const work = path.join(packRoot, `.work-${process.pid}-${Date.now()}`);
	const refused = (reason, result) => ({ ok: false, reason, output: result ? text(result) : undefined });
	mkdirSync(work, { recursive: true });
	try {
		const init = git(work, ["init", "-q", "--initial-branch", target.branch], env);
		if (init.status !== 0) return refused("the work repository could not be prepared", init);
		// Exit 2 means the branch is not there yet; anything else is a remote we cannot reach.
		const remote = git(work, ["ls-remote", "--exit-code", target.url, `refs/heads/${target.branch}`], env);
		if (remote.status !== 0 && remote.status !== 2) return refused("the target could not be reached", remote);
		const published = remote.status === 0;
		if (published) {
			const fetched = git(work, ["fetch", "-q", target.url, `refs/heads/${target.branch}`], env);
			if (fetched.status !== 0) return refused("the target branch could not be read", fetched);
			// A tip this step did not write means the branch is someone else's. An ordinary push would still
			// replace its whole tree, so it refuses instead.
			const tip = git(work, ["log", "-1", "--format=%s", "FETCH_HEAD"], env).stdout.trim();
			if (!PUBLISHED_TIP.test(tip)) {
				return refused(`${target.branch} was not written by this step; refusing to replace it`);
			}
			const head = git(work, ["rev-parse", "FETCH_HEAD"], env).stdout.trim();
			git(work, ["update-ref", `refs/heads/${target.branch}`, head], env);
		}
		for (const name of readdirSync(work)) {
			if (name === ".git") continue;
			rmSync(path.join(work, name), { recursive: true, force: true });
		}
		cpSync(dir, work, { recursive: true });
		// -f: an exclude file from anywhere on the machine would otherwise drop packed files in silence.
		const added = git(work, ["add", "-A", "-f"], env);
		if (added.status !== 0) return refused("the pack could not be staged", added);
		const staged = git(work, ["ls-files", "-z"], env).stdout.split("\0").filter(Boolean).sort();
		const expected = manifest.files.map((f) => f.path).sort();
		if (staged.join("\n") !== expected.join("\n")) {
			return refused("the staged file list does not match the pack");
		}
		// The same pack again is already on the branch: nothing to commit and nothing to push.
		if (published && git(work, ["diff", "--cached", "--quiet"], env).status === 0) {
			return { ok: true, alreadyPublished: true };
		}
		const committed = git(work, ["commit", "-q", "-m", `${COMMIT_PREFIX}${manifest.hash}`], env);
		if (committed.status !== 0) return refused("the commit could not be made", committed);
		const pushed = git(work, ["push", target.url, `HEAD:refs/heads/${target.branch}`], env);
		return pushed.status === 0 ? { ok: true } : refused("the push was refused; nothing was changed", pushed);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}

/**
 * Publishes one pack: the target must exist, the pack must hold the bytes its hash names, the leak check must
 * pass, and the identity must be a noreply one. Any of those failing changes nothing.
 */
export function publish(hash, options = {}) {
	const targetFile = options.targetFile ?? TARGET_FILE;
	const packRoot = options.packRoot ?? PACK_ROOT;
	const leakScript = options.leakScript ?? LEAK_SCRIPT;

	let identity;
	try {
		identity = requireNoreply(options.identity ?? readIdentity());
	} catch (error) {
		return { ok: false, reason: error.message };
	}
	let target;
	try {
		target = readTarget(targetFile);
	} catch (error) {
		return { ok: false, reason: error.message };
	}
	if (!target) {
		return {
			ok: false,
			reason: `no publish target: ${show(targetFile)} is missing. It is a local, gitignored file; nothing was changed.`,
		};
	}
	const opened = openPack(hash, packRoot);
	if (opened.error) return { ok: false, reason: opened.error, problems: opened.problems };

	const leak = runLeakCheck(opened.dir, leakScript);
	if (!leak.ok) {
		return { ok: false, reason: "the leak check did not pass; nothing was pushed", output: leak.output };
	}

	const pushed = pushPack(opened.dir, opened.manifest, target, packRoot, gitEnv(identity));
	return pushed.ok
		? { ok: true, hash, branch: target.branch, files: opened.manifest.fileCount, alreadyPublished: pushed.alreadyPublished === true }
		: pushed;
}

/**
 * Stages a build: packs it, runs the leak check on the packed directory, and only if it passes serves that
 * pack with the existing preview server. Prints the hash and the URL. If the leak check fails it prints the
 * check's output, serves nothing and exits non-zero. Reads no publish target and never pushes.
 */
export async function stage(distDir, options = {}) {
	const packRoot = options.packRoot ?? PACK_ROOT;
	const leakScript = options.leakScript ?? LEAK_SCRIPT;

	let packed;
	try {
		packed = pack(distDir, packRoot);
	} catch (error) {
		return { ok: false, reason: error.message };
	}
	const leak = runLeakCheck(packed.dir, leakScript);
	if (!leak.ok) {
		return { ok: false, reason: "the leak check did not pass; nothing was served", output: leak.output };
	}

	try {
		const handle = await startPreview(packed.dir);
		return { ok: true, hash: packed.hash, url: handle.url, close: handle.close };
	} catch (error) {
		return { ok: false, reason: error.message };
	}
}

export function main(argv, options = {}) {
	const [command, ...rest] = argv;
	if (command === "pack") {
		const { hash, manifest, dir } = pack(rest[0] ? path.resolve(rest[0]) : undefined);
		console.log(`${hash}  ${manifest.fileCount} file(s)  ${show(dir)}`);
		return 0;
	}
	if (command === "preview") {
		const hash = rest[0];
		if (!hash) {
			console.error("preview: name the pack hash");
			return 2;
		}
		const opened = openPack(hash);
		if (opened.error) {
			console.error(`preview: ${opened.error}`);
			return 1;
		}
		return startPreview(opened.dir)
			.then((handle) => {
				console.log(`${handle.url}  serving ${show(opened.dir)}; Ctrl-C to stop`);
				for (const signal of ["SIGINT", "SIGTERM"]) {
					process.on(signal, () => {
						handle.close().then(() => process.exit(0));
					});
				}
				return 0;
			})
			.catch((error) => {
				console.error(error.message);
				return 1;
			});
	}
	if (command === "stage") {
		const distDir = rest[0] ? path.resolve(rest[0]) : undefined;
		return stage(distDir, options)
			.then((result) => {
				if (result.output) console.error(result.output);
				if (!result.ok) {
					console.error(`stage: ${result.reason}`);
					return 1;
				}
				console.log(`${result.hash}  ${result.url}  serving; Ctrl-C to stop`);
				for (const signal of ["SIGINT", "SIGTERM"]) {
					process.on(signal, () => {
						result.close().then(() => process.exit(0));
					});
				}
				return 0;
			})
			.catch((error) => {
				console.error(error.message);
				return 1;
			});
	}
	if (command === "publish") {
		const hash = rest[0];
		if (!hash) {
			console.error("publish: name the pack hash");
			return 2;
		}
		const result = publish(hash);
		if (result.output) console.error(result.output);
		if (!result.ok) {
			console.error(`publish: ${result.reason}`);
			return 1;
		}
		console.log(
			result.alreadyPublished
				? `${result.hash} was already on ${result.branch}`
				: `published ${result.hash} to ${result.branch} (${result.files} file(s))`,
		);
		return 0;
	}
	console.error("usage: node scripts/publish-site.mjs pack [dist] | preview <hash> | stage [dist] | publish <hash>");
	return 2;
}

// Run only when invoked directly, so the functions can be imported by the unit test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const code = main(process.argv.slice(2));
	if (code instanceof Promise) code.then((value) => (process.exitCode = value));
	else process.exitCode = code;
}