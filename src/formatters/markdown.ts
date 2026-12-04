import type { FormatOptions, Transcript } from "../types.js";
import { toParagraphs } from "./paragraphs.js";
import { formatClock, needsHours } from "./time.js";

/**
 * Markdown document for people and AI agents: a header with the video details
 * (unless `metadata: false`) followed by the transcript. With `timestamps`, each
 * segment is a list item linking to that moment of the video.
 */
export function formatMarkdown(transcript: Transcript, options: FormatOptions = {}): string {
	const body = options.timestamps
		? timestampedBody(transcript)
		: toParagraphs(transcript.segments).join("\n\n");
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

function timestampedBody(transcript: Transcript): string {
	const hours = needsHours(transcript.segments);
	return transcript.segments
		.map((segment) => {
			const clock = formatClock(segment.start, hours);
			return `- [${clock}](${transcript.video.url}&t=${Math.floor(segment.start)}s) ${segment.text}`;
		})
		.join("\n");
}

function describeKind(transcript: Transcript): string {
	const source = transcript.isGenerated ? "Automatically generated" : "Manually created";
	if (!transcript.isTranslated) return source;
	return `Machine-translated from ${transcript.translatedFrom ?? "another language"} (${source.toLowerCase()})`;
}
