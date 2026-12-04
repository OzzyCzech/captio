import type { TranscriptSegment } from "../types.js";

/** `m:ss`-style clock (`03:07`, or `1:03:07` when `withHours`), rounded down to whole seconds. */
export function formatClock(seconds: number, withHours: boolean): string {
	const total = Math.max(0, Math.floor(seconds));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	return withHours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Subtitle cue time: `HH:MM:SS,mmm` (SRT) or `HH:MM:SS.mmm` (WebVTT). */
export function formatCueTime(seconds: number, separator: "," | "."): string {
	const total = Math.max(0, Math.round(seconds * 1000));
	const ms = total % 1000;
	const s = Math.floor(total / 1000) % 60;
	const m = Math.floor(total / 60_000) % 60;
	const h = Math.floor(total / 3_600_000);
	return `${pad(h)}:${pad(m)}:${pad(s)}${separator}${String(ms).padStart(3, "0")}`;
}

/** Whether clocks in this transcript need an hour field. */
export function needsHours(segments: TranscriptSegment[]): boolean {
	const last = segments.at(-1);
	return last !== undefined && last.start + last.duration >= 3600;
}

/**
 * End time of a cue for subtitle output. Overlapping cues are cut at the start of the
 * next cue, so players do not stack rolling automatic captions.
 */
export function cueEnd(segments: TranscriptSegment[], index: number): number {
	const segment = segments[index] as TranscriptSegment;
	const end = segment.start + segment.duration;
	const next = segments[index + 1];
	return next !== undefined && next.start < end && next.start >= segment.start ? next.start : end;
}

function pad(value: number): string {
	return String(value).padStart(2, "0");
}
