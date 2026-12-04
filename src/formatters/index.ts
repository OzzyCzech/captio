import type { FormatOptions, Transcript, TranscriptFormat } from "../types.js";
import { formatJson } from "./json.js";
import { formatMarkdown } from "./markdown.js";
import { formatSrt } from "./srt.js";
import { formatText } from "./text.js";
import { formatVtt } from "./vtt.js";

/** All formats accepted by {@link formatTranscript}. */
export const TRANSCRIPT_FORMATS: readonly TranscriptFormat[] = [
	"text",
	"markdown",
	"json",
	"srt",
	"vtt",
];

/**
 * Formats a transcript. Formatting is independent of retrieval, so a transcript can be
 * fetched once and rendered in several formats.
 *
 * @throws {TypeError} for an unknown format.
 */
export function formatTranscript(
	transcript: Transcript,
	format: TranscriptFormat = "text",
	options: FormatOptions = {},
): string {
	switch (format) {
		case "text":
			return formatText(transcript, options);
		case "markdown":
			return formatMarkdown(transcript, options);
		case "json":
			return formatJson(transcript);
		case "srt":
			return formatSrt(transcript);
		case "vtt":
			return formatVtt(transcript);
		default:
			throw new TypeError(
				`Unknown transcript format "${String(format)}". Use one of: ${TRANSCRIPT_FORMATS.join(", ")}.`,
			);
	}
}
