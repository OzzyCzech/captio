import { describe, expect, test } from "bun:test";
import { toParagraphs } from "../../src/formatters/paragraphs.js";
import { cueEnd, formatClock, formatCueTime } from "../../src/formatters/time.js";
import {
	formatTranscript,
	TRANSCRIPT_FORMATS,
	type Transcript,
	type TranscriptFormat,
} from "../../src/index.js";

const transcript: Transcript = {
	video: {
		id: "jNQXAC9IVRw",
		url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
		title: "Me at the zoo",
		author: "jawed",
		duration: 19,
	},
	language: "English",
	languageCode: "en",
	isGenerated: false,
	isTranslated: false,
	segments: [
		{ text: "All right, so here we are", start: 1.2, duration: 2.16 },
		{ text: "in front of the elephants.", start: 3.36, duration: 2 },
		{ text: "Tom & Jerry say a --> b <i>", start: 5, duration: 4 },
		{ text: "and that's cool", start: 8, duration: 1.5 },
	],
};

describe("text", () => {
	test("joins segments into paragraphs without metadata", () => {
		expect(formatTranscript(transcript, "text")).toBe(
			"All right, so here we are in front of the elephants. Tom & Jerry say a --> b <i> and that's cool",
		);
	});

	test("puts each segment on its own line with timestamps", () => {
		expect(formatTranscript(transcript, "text", { timestamps: true })).toBe(
			[
				"[00:01] All right, so here we are",
				"[00:03] in front of the elephants.",
				"[00:05] Tom & Jerry say a --> b <i>",
				"[00:08] and that's cool",
			].join("\n"),
		);
	});

	test("uses hours for long videos", () => {
		const long = { ...transcript, segments: [{ text: "late", start: 3725.5, duration: 1 }] };
		expect(formatTranscript(long, "text", { timestamps: true })).toBe("[1:02:05] late");
	});

	test("is empty for an empty transcript", () => {
		expect(formatTranscript({ ...transcript, segments: [] }, "text")).toBe("");
	});
});

describe("paragraphs", () => {
	test("break on pauses and speaker changes", () => {
		expect(
			toParagraphs([
				{ text: "First.", start: 0, duration: 1 },
				{ text: "Still first.", start: 1, duration: 1 },
				{ text: "After a pause.", start: 5, duration: 1 },
				{ text: ">> Another speaker.", start: 6, duration: 1 },
			]),
		).toEqual(["First. Still first.", "After a pause.", ">> Another speaker."]);
	});

	test("break long paragraphs at sentence ends, and very long ones anywhere", () => {
		const sentence = { text: `${"word ".repeat(30).trim()}.`, start: 0, duration: 0 };
		const paragraphs = toParagraphs(
			Array.from({ length: 6 }, (_, i) => ({ ...sentence, start: i })),
		);
		expect(paragraphs.length).toBe(2);
		expect(paragraphs.join(" ")).toBe(Array(6).fill(sentence.text).join(" "));

		const unpunctuated = Array.from({ length: 100 }, (_, i) => ({
			text: "no punctuation here",
			start: i,
			duration: 1,
		}));
		expect(toParagraphs(unpunctuated).every((paragraph) => paragraph.length <= 1520)).toBe(true);
	});
});

describe("markdown", () => {
	test("renders a header with video details", () => {
		expect(formatTranscript(transcript, "markdown")).toBe(
			[
				"# Me at the zoo",
				"",
				"- Source: https://www.youtube.com/watch?v=jNQXAC9IVRw",
				"- Author: jawed",
				"- Duration: 00:19",
				"- Language: English (en)",
				"- Transcript: Manually created",
				"",
				"## Transcript",
				"",
				"All right, so here we are in front of the elephants. Tom & Jerry say a --> b <i> and that's cool",
			].join("\n"),
		);
	});

	test("labels generated and translated transcripts", () => {
		expect(formatTranscript({ ...transcript, isGenerated: true }, "markdown")).toContain(
			"- Transcript: Automatically generated",
		);
		const translated = {
			...transcript,
			language: "French",
			languageCode: "fr",
			isTranslated: true,
			translatedFrom: "en",
		};
		const markdown = formatTranscript(translated, "markdown");
		expect(markdown).toContain("- Language: French (fr)");
		expect(markdown).toContain("- Transcript: Machine-translated from en (manually created)");
	});

	test("omits unknown details instead of inventing them", () => {
		const bare = { ...transcript, video: { id: "jNQXAC9IVRw", url: transcript.video.url } };
		const markdown = formatTranscript(bare, "markdown");
		expect(markdown).toStartWith("# Transcript\n");
		expect(markdown).not.toContain("Author");
		expect(markdown).not.toContain("Duration");
	});

	test("links timestamps to the video", () => {
		const markdown = formatTranscript(transcript, "markdown", {
			timestamps: true,
			metadata: false,
		});
		expect(markdown.split("\n")[0]).toBe(
			"- [00:01](https://www.youtube.com/watch?v=jNQXAC9IVRw&t=1s) All right, so here we are",
		);
	});

	test("can omit the header", () => {
		expect(formatTranscript(transcript, "markdown", { metadata: false })).toBe(
			formatTranscript(transcript, "text"),
		);
	});
});

describe("chapters", () => {
	const url = transcript.video.url;
	const chaptered: Transcript = {
		...transcript,
		video: {
			...transcript.video,
			chapters: [
				{ title: "Intro", start: 0 },
				{ title: "Elephants", start: 3 },
				{ title: "Silence", start: 6 },
				{ title: "Outro", start: 8 },
			],
		},
	};

	test("markdown puts each chapter under a linked heading", () => {
		expect(formatTranscript(chaptered, "markdown")).toEndWith(
			[
				"## Transcript",
				"",
				`### [00:00](${url}&t=0s) Intro`,
				"",
				"All right, so here we are",
				"",
				`### [00:03](${url}&t=3s) Elephants`,
				"",
				"in front of the elephants. Tom & Jerry say a --> b <i>",
				"",
				`### [00:06](${url}&t=6s) Silence`,
				"",
				`### [00:08](${url}&t=8s) Outro`,
				"",
				"and that's cool",
			].join("\n"),
		);
	});

	test("markdown with timestamps lists segments under the chapter headings", () => {
		const markdown = formatTranscript(chaptered, "markdown", { timestamps: true, metadata: false });
		expect(markdown.split("\n").slice(0, 6)).toEqual([
			`### [00:00](${url}&t=0s) Intro`,
			"",
			`- [00:01](${url}&t=1s) All right, so here we are`,
			"",
			`### [00:03](${url}&t=3s) Elephants`,
			"",
		]);
	});

	test("markdown uses hours when a chapter starts after an hour", () => {
		const long: Transcript = {
			...chaptered,
			video: {
				...chaptered.video,
				chapters: [...(chaptered.video.chapters ?? []), { title: "Encore", start: 3725 }],
			},
		};
		const markdown = formatTranscript(long, "markdown", { metadata: false });
		expect(markdown).toStartWith(`### [0:00:00](${url}&t=0s) Intro`);
		expect(markdown).toEndWith(`### [1:02:05](${url}&t=3725s) Encore`);
	});

	test("markdown can leave the chapters out", () => {
		expect(formatTranscript(chaptered, "markdown", { chapters: false })).toBe(
			formatTranscript(transcript, "markdown"),
		);
	});

	test("text, SRT and WebVTT ignore chapters; JSON includes them", () => {
		for (const format of ["text", "srt", "vtt"] as const) {
			expect(formatTranscript(chaptered, format)).toBe(formatTranscript(transcript, format));
		}
		expect(JSON.parse(formatTranscript(chaptered, "json")).video.chapters).toHaveLength(4);
	});
});

describe("json", () => {
	test("contains the complete transcript", () => {
		expect(JSON.parse(formatTranscript(transcript, "json"))).toEqual(transcript);
	});
});

describe("srt", () => {
	test("numbers cues and cuts overlaps at the next cue", () => {
		expect(formatTranscript(transcript, "srt")).toBe(
			[
				"1",
				"00:00:01,200 --> 00:00:03,360",
				"All right, so here we are",
				"",
				"2",
				"00:00:03,360 --> 00:00:05,000",
				"in front of the elephants.",
				"",
				"3",
				"00:00:05,000 --> 00:00:08,000",
				"Tom & Jerry say a --> b <i>",
				"",
				"4",
				"00:00:08,000 --> 00:00:09,500",
				"and that's cool",
				"",
			].join("\n"),
		);
	});

	test("is empty for an empty transcript", () => {
		expect(formatTranscript({ ...transcript, segments: [] }, "srt")).toBe("");
	});
});

describe("vtt", () => {
	test("has a header and escapes cue text", () => {
		const vtt = formatTranscript(transcript, "vtt");
		expect(vtt).toStartWith(
			"WEBVTT\n\n00:00:01.200 --> 00:00:03.360\nAll right, so here we are\n\n",
		);
		expect(vtt).toContain(
			"00:00:05.000 --> 00:00:08.000\nTom &amp; Jerry say a --&gt; b &lt;i&gt;\n",
		);
		expect(vtt).toEndWith("and that's cool\n");
		expect(vtt.match(/-->/g)).toHaveLength(4);
	});

	test("is a valid empty file for an empty transcript", () => {
		expect(formatTranscript({ ...transcript, segments: [] }, "vtt")).toBe("WEBVTT\n");
	});
});

describe("timestamps", () => {
	test.each([
		[0, false, "00:00"],
		[59.999, false, "00:59"],
		[61, false, "01:01"],
		[3599, false, "59:59"],
		[3600, true, "1:00:00"],
		[36000.4, true, "10:00:00"],
	])("clock %p (hours: %p) → %p", (seconds, hours, expected) => {
		expect(formatClock(seconds, hours)).toBe(expected);
	});

	test.each([
		[0, "00:00:00,000"],
		[1.2, "00:00:01,200"],
		[6.93, "00:00:06,930"],
		[59.9999, "00:01:00,000"],
		[3725.004, "01:02:05,004"],
		[-1, "00:00:00,000"],
	])("cue time %p → %p", (seconds, expected) => {
		expect(formatCueTime(seconds, ",")).toBe(expected);
		expect(formatCueTime(seconds, ".")).toBe(expected.replace(",", "."));
	});

	test("cue end ignores out-of-order next cues", () => {
		const segments = [
			{ text: "a", start: 5, duration: 2 },
			{ text: "b", start: 1, duration: 1 },
		];
		expect(cueEnd(segments, 0)).toBe(7);
		expect(cueEnd(segments, 1)).toBe(2);
	});
});

describe("formatTranscript", () => {
	test("supports every listed format", () => {
		for (const format of TRANSCRIPT_FORMATS)
			expect(typeof formatTranscript(transcript, format)).toBe("string");
	});

	test("defaults to text and rejects unknown formats", () => {
		expect(formatTranscript(transcript)).toBe(formatTranscript(transcript, "text"));
		expect(() => formatTranscript(transcript, "pdf" as TranscriptFormat)).toThrow(TypeError);
	});
});
