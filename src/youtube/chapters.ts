import type { Chapter } from "../types.js";

/** YouTube only shows description chapters when there are at least this many… */
const MIN_CHAPTERS = 3;
/** …and every chapter lasts at least this many seconds. */
const MIN_CHAPTER_SECONDS = 10;

/**
 * A line that starts with a timestamp (`0:00`, `12:30`, `1:02:03`), optionally after a bullet or
 * inside brackets, followed by an optional separator and the chapter title.
 */
const CHAPTER_LINE =
	/^[\s•·*▶►-]*[([]?(?:(\d{1,2}):)?(\d{1,3}):(\d{2})[)\]]?(?=[\s\-–—|:.]|$)[\s\-–—|:.]*(.*)$/u;

/**
 * Chapters from a video description, by the rules YouTube uses to show them: a list of lines
 * starting with timestamps, the first at 0:00, at least three, in ascending order, each at least
 * 10 seconds long (the last one too, when the video's duration is known). Anything else, such as
 * timestamps inside prose, yields no chapters rather than a guess.
 */
export function parseChapters(description: string, duration?: number): Chapter[] | undefined {
	const lines = description.split(/\r?\n/);
	const first = lines.findIndex((line) => parseLine(line)?.start === 0);
	if (first === -1) return undefined;

	const chapters: Chapter[] = [];
	for (const line of lines.slice(first)) {
		if (line.trim() === "") continue;
		const chapter = parseLine(line);
		if (chapter === undefined) break;
		chapters.push(chapter);
	}
	return isValid(chapters, duration) ? chapters : undefined;
}

function parseLine(line: string): Chapter | undefined {
	const match = CHAPTER_LINE.exec(line);
	if (match === null) return undefined;
	const [, hours, minutes = "", seconds = "", rest = ""] = match;
	const title = rest.trim();
	if (title === "" || Number(seconds) > 59) return undefined;
	if (hours !== undefined && (minutes.length !== 2 || Number(minutes) > 59)) return undefined;
	return { title, start: Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds) };
}

function isValid(chapters: Chapter[], duration: number | undefined): boolean {
	if (chapters.length < MIN_CHAPTERS) return false;
	for (let index = 1; index < chapters.length; index++) {
		const previous = chapters[index - 1] as Chapter;
		if ((chapters[index] as Chapter).start - previous.start < MIN_CHAPTER_SECONDS) return false;
	}
	const last = chapters.at(-1) as Chapter;
	return duration === undefined || duration - last.start >= MIN_CHAPTER_SECONDS;
}
