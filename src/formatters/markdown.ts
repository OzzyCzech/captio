import type { Chapter, FormatOptions, Transcript, TranscriptSegment } from "../types.js";
import { toParagraphs } from "./paragraphs.js";
import { formatClock, needsHours } from "./time.js";

/**
 * Markdown document for people and AI agents: a header with the video details
 * (unless `metadata: false`) followed by the transcript. With `timestamps`, each
 * segment is a list item linking to that moment of the video. When the video has
 * chapters (unless `chapters: false`), each chapter gets a heading linking to its
 * start, and paragraphs never cross a chapter boundary.
 */
export function formatMarkdown(transcript: Transcript, options: FormatOptions = {}): string {
	const body = transcriptBody(transcript, options);
	if (options.metadata === false) return body;

	const { video } = transcript;
	const lines = [`# ${video.title ?? "Transcript"}`, "", `- Source: ${video.url}`];
	if (video.author !== undefined) lines.push(`- Author: ${video.author}`);
	if (video.duration !== undefined)
		lines.push(`- Duration: ${formatClock(video.duration, video.duration >= 3600)}`);
	lines.push(`- Language: ${transcript.language} (${transcript.languageCode})`);
	lines.push(`- Transcript: ${describeKind(transcript)}`);
	lines.push("", "## Transcript");
	return body === "" ? lines.join("\n") : `${lines.join("\n")}\n\n${body}`;
}

function transcriptBody(transcript: Transcript, options: FormatOptions): string {
	const chapters = options.chapters === false ? [] : (transcript.video.chapters ?? []);
	const hours = needsHours(transcript.segments) || (chapters.at(-1)?.start ?? 0) >= 3600;
	const render = (segments: TranscriptSegment[]) =>
		options.timestamps
			? segments
					.map((segment) => `- ${link(transcript, segment.start, hours)} ${segment.text}`)
					.join("\n")
			: toParagraphs(segments).join("\n\n");
	if (chapters.length === 0) return render(transcript.segments);

	return chapters
		.map((chapter, index) => {
			const end = chapters[index + 1]?.start ?? Number.POSITIVE_INFINITY;
			const segments = transcript.segments.filter(
				(segment) => (index === 0 || segment.start >= chapter.start) && segment.start < end,
			);
			const heading = chapterHeading(transcript, chapter, hours);
			const text = render(segments);
			return text === "" ? heading : `${heading}\n\n${text}`;
		})
		.join("\n\n");
}

function chapterHeading(transcript: Transcript, chapter: Chapter, hours: boolean): string {
	return `### ${link(transcript, chapter.start, hours)} ${chapter.title}`;
}

/** `[mm:ss](watch URL&t=…s)`: a clock linking to that moment of the video. */
function link(transcript: Transcript, seconds: number, hours: boolean): string {
	return `[${formatClock(seconds, hours)}](${transcript.video.url}&t=${Math.floor(seconds)}s)`;
}

function describeKind(transcript: Transcript): string {
	const source = transcript.isGenerated ? "Automatically generated" : "Manually created";
	if (!transcript.isTranslated) return source;
	return `Machine-translated from ${transcript.translatedFrom ?? "another language"} (${source.toLowerCase()})`;
}
