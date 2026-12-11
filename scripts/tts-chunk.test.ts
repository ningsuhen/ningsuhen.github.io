// Unit tests for the Listen player's chunker, pause table and pronunciation fixes: chunk.ts, pauses.ts and
// pronounce.ts. Run: node --experimental-strip-types --test scripts/tts-chunk.test.ts (also pnpm test:tts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	CHUNK,
	estimateTokens,
	pauseClass,
	prosodyGroups,
	splitFirstSentence,
	splitSentence,
} from "../src/scripts/tts/chunk.ts";
import {
	PAUSE_S,
	pauseAfter,
	type PauseContext,
} from "../src/scripts/tts/pauses.ts";
import type { PauseClass } from "../src/scripts/tts/chunk.ts";
import {
	applyPronunciations,
	mergePronunciations,
} from "../src/scripts/tts/pronounce.ts";

/** What prosodyGroups() takes: a block identity and its units (chunk.ts keeps this type private). */
interface GroupableSentence {
	block: unknown;
	units: Array<{ text: string; pause: PauseClass }>;
}

const WORDS =
	"alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau".split(" ");

/** Deterministic pseudo-random text so failures reproduce. */
function prng(seed: number): (n: number) => number {
	let s = seed;
	return (n) => {
		s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
		return s % n;
	};
}

/** A sentence of ordinary words with clause commas and conjunctions, ending in a full stop. */
function prose(rand: (n: number) => number, words: number): string {
	const out: string[] = [];
	for (let i = 0; i < words; i++) {
		const w = WORDS[rand(WORDS.length)];
		const r = rand(14);
		if (r === 0) out.push(`${w},`);
		else if (r === 1) out.push("and");
		else if (r === 2) out.push("because");
		else out.push(w);
	}
	return `${out.join(" ")}.`;
}

const norm = (s: string): string => s.replace(/\s+/g, " ").trim();

/* ---------- chunk budgets ---------- */

test("chunk: no piece exceeds the token hard cap, even with no spaces at all", () => {
	const unbroken = "x".repeat(CHUNK.hardCapTokens * 3 + 17);
	const pieces = splitSentence(unbroken);
	assert.ok(pieces.length >= 3, `${pieces.length} pieces`);
	for (const p of pieces)
		assert.ok(estimateTokens(p) <= CHUNK.hardCapTokens, `${p.length} chars`);
	assert.equal(pieces.join(""), unbroken, "no characters lost");
});

test("chunk: random long sentences stay under the hard cap and lose no words", () => {
	const rand = prng(42);
	for (let t = 0; t < 300; t++) {
		const sentence = prose(rand, 5 + rand(150));
		const pieces = splitSentence(sentence);
		for (const p of pieces)
			assert.ok(estimateTokens(p) <= CHUNK.hardCapTokens, p);
		assert.equal(pieces.join(" "), norm(sentence), sentence);
	}
});

test("chunk: the first unit of a reading is short when a clause boundary allows it", () => {
	const intro =
		"The model loads once per page, the voice is cached in the browser, the first chunk is kept short so audio starts quickly, and the rest follows.";
	const pieces = splitFirstSentence(intro);
	assert.ok(pieces[0].length <= CHUNK.firstMaxChars, pieces[0]);
	assert.equal(pieces.join(" "), intro);
});

test("chunk: maxChars bounds every piece", () => {
	const rand = prng(7);
	for (let t = 0; t < 100; t++) {
		const sentence = prose(rand, 20 + rand(80));
		for (const max of [40, 100, CHUNK.firstMaxChars]) {
			for (const p of splitSentence(sentence, max))
				assert.ok(p.length <= max, `${p.length} > ${max}: ${p}`);
		}
	}
});

/* ---------- sentence splitting ---------- */

test("chunk: a short sentence is one piece, unchanged", () => {
	assert.deepEqual(splitSentence("Short start."), ["Short start."]);
	assert.deepEqual(splitSentence("  spaced   out  text. "), ["spaced out text."]);
	assert.deepEqual(splitSentence("   "), []);
});

test("chunk: a long sentence splits at clause punctuation, not mid-clause", () => {
	const sentence =
		"The model loads once per page, the voice is cached in the browser, the first chunk is kept short so audio starts quickly, and the rest follows in sentence groups that keep the prosody natural.";
	const pieces = splitSentence(sentence);
	assert.ok(pieces.length >= 2, `${pieces.length}`);
	for (const p of pieces) assert.ok(p.split(" ").length >= 2, p);
	assert.equal(pieces.join(" "), sentence);
	// Every boundary falls after a comma (or at a conjunction): no piece starts mid-clause.
	for (const p of pieces.slice(0, -1)) assert.match(p, /,$|\.$/, p);
});

test("chunk: short clauses are merged so 'However,' never stands alone", () => {
	const sentence =
		"However, the numbers from the last quarter were good, and most of the team agreed with the plan that followed.";
	const pieces = splitSentence(sentence);
	for (const p of pieces) assert.ok(p.split(" ").length >= CHUNK.minClauseWords, p);
});

/* ---------- pause lengths ---------- */

test("pauses: the table values are the ones the voice was tuned with", () => {
	assert.equal(PAUSE_S.sentence, 0.4);
	assert.equal(PAUSE_S.paragraph, 0.7);
	assert.equal(PAUSE_S.heading, 0.8);
	assert.equal(PAUSE_S.listItem, 0.3);
	assert.equal(PAUSE_S.clause, 0.15);
});

test("pauses: lower-case tag names get the same pause as upper-case ones", () => {
	// pauseClass() in chunk.ts upper-cases the tag; pauseAfter() must agree for every spelling.
	for (const tag of ["h2", "li", "p"]) {
		for (const endsBlock of [false, true]) {
			const context: PauseContext = { tag, endsBlock };
			const upper = pauseAfter({ ...context, tag: tag.toUpperCase() });
			assert.equal(pauseAfter(context), upper, `${tag} endsBlock=${endsBlock}`);
		}
	}
	assert.equal(pauseAfter({ tag: "h2", endsBlock: true }), PAUSE_S.heading);
	assert.equal(pauseAfter({ tag: "li", endsBlock: true }), PAUSE_S.listItem);
});

test("pauses: chunk.ts and pauses.ts classify every block the same way", () => {
	const classes = { sentence: PAUSE_S.sentence, paragraph: PAUSE_S.paragraph, heading: PAUSE_S.heading, listItem: PAUSE_S.listItem };
	for (const tag of ["P", "p", "H1", "h2", "H6", "LI", "li", "DIV", "BLOCKQUOTE"]) {
		for (const endsBlock of [false, true]) {
			const named = pauseClass(tag, endsBlock);
			assert.equal(pauseAfter({ tag, endsBlock }), classes[named], `${tag} ${endsBlock} -> ${named}`);
		}
	}
});

test("pauses: a clause pause is shorter than any sentence-level pause", () => {
	assert.ok(PAUSE_S.clause < PAUSE_S.listItem);
	assert.ok(PAUSE_S.listItem < PAUSE_S.sentence);
	assert.ok(PAUSE_S.sentence < PAUSE_S.paragraph);
	assert.ok(PAUSE_S.paragraph < PAUSE_S.heading);
});

/* ---------- synthesis groups ---------- */

test("groups: consecutive sentences of one block share a group inside the window", () => {
	const block = {};
	const sentences: GroupableSentence[] = [];
	for (let i = 0; i < 12; i++)
		sentences.push({
			block,
			units: [{ text: `This is sentence number ${i} with some words in it to pad.`, pause: "sentence" }],
		});
	sentences[11].units[0].pause = "paragraph";
	const groups = prosodyGroups(sentences);
	// The first unit of a reading is its own group for a fast start.
	assert.equal(groups[0].parts.length, 1);
	for (const g of groups.slice(1, -1)) {
		assert.ok(g.text.length >= CHUNK.targetMinChars, g.text);
		assert.ok(g.text.length <= CHUNK.targetMaxChars, g.text);
	}
	assert.equal(groups[groups.length - 1].pause, "paragraph");
});

test("groups: never cross a block boundary", () => {
	const a = {};
	const b = {};
	const sentences: GroupableSentence[] = [
		{ block: a, units: [{ text: "Last of block a.", pause: "paragraph" }] },
		{ block: b, units: [{ text: "First of block b.", pause: "sentence" }] },
		{ block: b, units: [{ text: "Second of block b.", pause: "paragraph" }] },
	];
	const groups = prosodyGroups(sentences);
	assert.equal(groups.length, 2);
	assert.equal(groups[0].text, "Last of block a.");
	assert.equal(groups[1].text, "First of block b. Second of block b.");
});

test("groups: part offsets slice back to the exact unit text", () => {
	const rand = prng(99);
	const block = {};
	const sentences: GroupableSentence[] = [];
	for (let i = 0; i < 60; i++) {
		const units = [
			{ text: prose(rand, 3 + rand(12)).replace(/\.$/, ","), pause: "clause" as const },
			{ text: prose(rand, 3 + rand(12)), pause: "sentence" as const },
		];
		sentences.push({ block: rand(5) === 0 ? {} : block, units });
	}
	const groups = prosodyGroups(sentences, 3);
	let covered = 0;
	for (const g of groups) {
		for (const part of g.parts) {
			const unit = sentences[part.sentenceIndex].units[part.unitIndex];
			assert.equal(g.text.slice(part.start, part.end), unit.text);
			covered++;
		}
	}
	assert.equal(covered, (sentences.length - 3) * 2, "every unit from `from` onward is in a group");
});

test("groups: a reading starting at `from` skips the sentences before it", () => {
	const sentences: GroupableSentence[] = [
		{ block: {}, units: [{ text: "Skipped sentence.", pause: "sentence" }] },
		{ block: {}, units: [{ text: "Kept sentence.", pause: "paragraph" }] },
	];
	const groups = prosodyGroups(sentences, 1);
	assert.equal(groups.length, 1);
	assert.equal(groups[0].text, "Kept sentence.");
	assert.equal(groups[0].parts[0].sentenceIndex, 1);
});

/* ---------- pronunciations ---------- */

test("pronounce: a per-post term overrides the same global term", () => {
	const global = { Wikipedia: "wicky pedia", Qwen: "kwen" };
	const post = { Wikipedia: "wiki pedia" };
	const merged = mergePronunciations(global, post);
	assert.equal(applyPronunciations("Wikipedia and Qwen.", merged), "wiki pedia and kwen.");
	// The override does not change the global map it was built from.
	assert.equal(global.Wikipedia, "wicky pedia");
});

test("pronounce: a post map applied after the global map wins, and the order matters", () => {
	const global = { GPU: "gee pee you" };
	const post = { GPU: "graphics chip" };
	assert.equal(mergePronunciations(global, post).GPU, "graphics chip");
	assert.equal(mergePronunciations(post, global).GPU, "gee pee you");
});

test("pronounce: an empty per-post override does not blank a global term", () => {
	const merged = mergePronunciations({ Wikipedia: "wicky pedia" }, { Wikipedia: "  " });
	assert.equal(applyPronunciations("Wikipedia", merged), "wicky pedia");
});

test("pronounce: whole words only, case-sensitive, longest term first", () => {
	const map = { US: "U S", "Open Tofu": "open toe foo", Open: "oh pen" };
	assert.equal(applyPronunciations("Give it to us.", map), "Give it to us.");
	assert.equal(applyPronunciations("USA and US.", map), "USA and U S.");
	assert.equal(applyPronunciations("open Tofu", map), "open Tofu");
	assert.equal(applyPronunciations("Open Tofu wins", map), "open toe foo wins");
	assert.equal(applyPronunciations("Open the door", map), "oh pen the door");
});

test("pronounce: terms with regex characters match literally", () => {
	const map = { "U.S.": "U S", "C++": "see plus plus" };
	assert.equal(applyPronunciations("the U.S. economy", map), "the U S economy");
	assert.equal(applyPronunciations("UxS. economy", map), "UxS. economy");
	assert.equal(applyPronunciations("C++ code", map), "see plus plus code");
});

test("pronounce: an empty map leaves text untouched", () => {
	assert.equal(applyPronunciations("anything at all", {}), "anything at all");
	assert.equal(applyPronunciations("anything at all", mergePronunciations(null, undefined)), "anything at all");
});
