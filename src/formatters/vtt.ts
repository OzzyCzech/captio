import type { Transcript } from "../types.js";
import { cueEnd, formatCueTime } from "./time.js";

/** WebVTT (`.vtt`) subtitles. Cue text is escaped, so `-->`, `<` and `&` survive parsing. */
export function formatVtt(transcript: Transcript): string {
	const { segments } = transcript;
	const cues = segments.map((segment, index) => {
		const time = `${formatCueTime(segment.start, ".")} --> ${formatCueTime(cueEnd(segments, index), ".")}`;
		return `${time}\n${escapeCueText(segment.text)}`;
	});
	return cues.length === 0 ? "WEBVTT\n" : `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

function escapeCueText(text: string): string {
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
