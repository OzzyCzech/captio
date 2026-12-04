import type { Transcript } from "../types.js";
import { cueEnd, formatCueTime } from "./time.js";

/** SubRip (`.srt`) subtitles. */
export function formatSrt(transcript: Transcript): string {
	const { segments } = transcript;
	const cues = segments.map((segment, index) => {
		const time = `${formatCueTime(segment.start, ",")} --> ${formatCueTime(cueEnd(segments, index), ",")}`;
		return `${index + 1}\n${time}\n${segment.text}`;
	});
	return cues.length === 0 ? "" : `${cues.join("\n\n")}\n`;
}
