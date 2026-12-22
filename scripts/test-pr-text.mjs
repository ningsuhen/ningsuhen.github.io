// Tests for the PR title and description leak scan (check-public-leaks.mjs --pr-text) and its workflow.
// Run: pnpm test:pr-text. Leaky samples are the rules' own canaries, so this file holds nothing the repo
// scan would flag.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { RULES, scanPrText } from "./check-public-leaks.mjs";

const SCRIPT = fileURLToPath(new URL("./check-public-leaks.mjs", import.meta.url));
const canary = (id) => RULES.find((r) => r.id === id).canary;

/** Runs `--pr-text` over an event file; a string is written as is. */
function run(event) {
	const dir = mkdtempSync(path.join(tmpdir(), "pr-text-"));
	try {
		const file = path.join(dir, "event.json");
		writeFileSync(file, typeof event === "string" ? event : JSON.stringify(event));
		const r = spawnSync(process.execPath, [SCRIPT, "--pr-text"], { env: { ...process.env, GITHUB_EVENT_PATH: file }, encoding: "utf8" });
		return { status: r.status, log: r.stdout + r.stderr };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

test("title and body are scanned, one finding per rule and field", () => {
	const home = canary("home-path");
	assert.deepEqual(scanPrText({ title: `on ${canary("machine-name")}`, body: `one\r\n${home}\r\ntwo ${home}` }), [
		{ rule: "machine-name", field: "title" },
		{ rule: "home-path", field: "body" },
	]);
});

test("clean text, an empty body and the public repo's own dev names pass", () => {
	for (const body of [null, "", `Dev server ${canary("loopback-port")}, worktrees under ${canary("worktree-path")}.`]) {
		const { status, log } = run({ pull_request: { title: "fix: a link", body } });
		assert.equal(status, 0, log);
	}
});

test("a leak fails, and the log names the rule without the text", () => {
	const samples = ["home-path", "secret", "email"].map(canary);
	const ip = canary("private-ip");
	const { status, log } = run({ pull_request: { title: `serve on ${ip}`, body: samples.join("\n") } });
	assert.equal(status, 1, log);
	for (const line of ["[private-ip] PR title", "[home-path] PR body", "[secret] PR body", "[email] PR body"]) assert.ok(log.includes(`FAIL ${line}`), line);
	for (const leak of [ip, ...samples]) assert.ok(!log.includes(leak.slice(0, 5)), "matched text in the log");
});

test("an event without a readable pull request fails closed, echoing nothing", () => {
	for (const event of [`{ ${canary("home-path")}`, { push: {} }]) {
		const { status, log } = run(event);
		assert.equal(status, 2, log);
		assert.ok(!log.includes(canary("home-path").slice(0, 5)), "event text in the log");
	}
});

test("the workflow reruns on an edit, only reads, and neither holds the PR text nor installs", () => {
	const yml = readFileSync(new URL("../.github/workflows/pr-text.yml", import.meta.url), "utf8");
	assert.match(yml, /types: \[opened, edited, reopened, synchronize\]/);
	assert.match(yml, /\npermissions:\n {2}contents: read\n\n/);
	assert.match(yml, /cancel-in-progress:/);
	assert.doesNotMatch(yml, /pull_request\.(title|body)|\b(p?npm|yarn) /);
});
