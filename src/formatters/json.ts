import type { Transcript } from "../types.js";

/** The complete transcript object as indented JSON. Times are in seconds. */
export function formatJson(transcript: Transcript): string {
	return JSON.stringify(transcript, null, 2);
}
