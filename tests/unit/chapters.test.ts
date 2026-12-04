import { describe, expect, test } from "bun:test";
import { getVideoMetadata } from "../../src/index.js";
import { parseChapters } from "../../src/youtube/chapters.js";
import { fixture, youtube } from "../helpers.js";

const player = fixture("player-chapters.json");
const description: string = JSON.parse(player).videoDetails.shortDescription;

describe("parseChapters", () => {
	test("reads the chapter list of a real description and skips the timestamp in prose", () => {
		const chapters = parseChapters(description, 1120);
		expect(chapters).toHaveLength(12);
		expect(chapters?.[0]).toEqual({ title: "Introduction example", start: 0 });
		expect(chapters?.[2]).toEqual({ title: "What are neurons?", start: 162 });
		expect(chapters?.at(-1)).toEqual({ title: "ReLU vs Sigmoid", start: 1023 });
		expect(chapters?.some((chapter) => chapter.title.includes("Correction"))).toBe(false);
	});

	test("accepts common separators, brackets and bullets", () => {
		const text = [
			"0:00 Intro",
			"00:15 - Setup",
			"0:30 – Demo",
			"0:45 — Live coding",
			"1:00 | Q&A",
			"[1:15] Bracketed",
			"(1:30) In parentheses",
			"• 1:45 Bullet",
			"- 2:00 Dash bullet",
			"2:15: Colon",
		].join("\n");
		expect(parseChapters(text)).toEqual([
			{ title: "Intro", start: 0 },
			{ title: "Setup", start: 15 },
			{ title: "Demo", start: 30 },
			{ title: "Live coding", start: 45 },
			{ title: "Q&A", start: 60 },
			{ title: "Bracketed", start: 75 },
			{ title: "In parentheses", start: 90 },
			{ title: "Bullet", start: 105 },
			{ title: "Dash bullet", start: 120 },
			{ title: "Colon", start: 135 },
		]);
	});

	test("reads hours", () => {
		expect(parseChapters("0:00 Start\n59:59 Almost an hour\n1:02:03 Later", 4000)).toEqual([
			{ title: "Start", start: 0 },
			{ title: "Almost an hour", start: 3599 },
			{ title: "Later", start: 3723 },
		]);
	});

	test("finds the list after other text and ends it at the first other line", () => {
		const text =
			"Great talk!\n\nChapters:\n0:00 One\n\n1:00 Two\n2:00 Three\nThanks, see 3:00 for more\n4:00 Four";
		expect(parseChapters(text)?.map((chapter) => chapter.title)).toEqual(["One", "Two", "Three"]);
	});

	test("requires the first chapter at 0:00", () => {
		expect(parseChapters("0:30 One\n1:00 Two\n2:00 Three")).toBeUndefined();
	});

	test("requires at least three chapters", () => {
		expect(parseChapters("0:00 One\n1:00 Two")).toBeUndefined();
	});

	test("requires every chapter to last at least 10 seconds", () => {
		expect(parseChapters("0:00 One\n0:09 Two\n1:00 Three")).toBeUndefined();
		expect(parseChapters("0:00 One\n0:10 Two\n1:00 Three")).toHaveLength(3);
		expect(parseChapters("0:00 One\n1:00 Two\n2:00 Three", 125)).toBeUndefined();
		expect(parseChapters("0:00 One\n1:00 Two\n2:00 Three", 130)).toHaveLength(3);
	});

	test("rejects lists out of order", () => {
		expect(parseChapters("0:00 One\n2:00 Two\n1:00 Three\n3:00 Four")).toBeUndefined();
	});

	test("ignores timestamps inside prose and times of day", () => {
		expect(parseChapters("At 0:00 we start, at 1:00 we code and at 2:00 we stop.")).toBeUndefined();
		expect(parseChapters("0:00pm doors\n1:00pm talk\n2:00pm drinks")).toBeUndefined();
	});

	test("ignores lines without a title or with an impossible time", () => {
		expect(parseChapters("0:00\n1:00 Two\n2:00 Three")).toBeUndefined();
		expect(parseChapters("0:00 One\n1:75 Two\n2:00 Three\n3:00 Four")).toBeUndefined();
		expect(parseChapters("0:00 One\n1:5:00 Two\n2:00:00 Three")).toBeUndefined();
	});
});

describe("getVideoMetadata", () => {
	test("includes chapters from the description", async () => {
		const metadata = await getVideoMetadata("aircAruvnKk", { fetch: youtube({ player }).fetch });
		expect(metadata.duration).toBe(1120);
		expect(metadata.chapters).toHaveLength(12);
		expect(metadata.chapters?.[1]).toEqual({ title: "Series preview", start: 67 });
	});

	test("omits chapters when the description has none", async () => {
		const metadata = await getVideoMetadata("jNQXAC9IVRw", { fetch: youtube().fetch });
		expect(metadata.description).toBeDefined();
		expect("chapters" in metadata).toBe(false);
	});
});
