import type { FormatOptions, Transcript } from "../types.js";
import { toParagraphs } from "./paragraphs.js";
import { formatClock, needsHours } from "./time.js";

/**
 * Plain text without metadata. Paragraphs by default; with `timestamps`, one
 * `[mm:ss] text` line per segment.
 */
export function formatText(transcript: Transcript, options: FormatOptions = {}): string {
	if (options.timestamps) {
		const hours = needsHours(transcript.segments);
		return transcript.segments
			.map((segment) => `[${formatClock(segment.start, hours)}] ${segment.text}`)
			.join("\n");
	}
	return toParagraphs(transcript.segments).join("\n\n");
}
