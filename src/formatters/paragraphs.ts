import type { TranscriptSegment } from "../types.js";

/** A pause this long (seconds) between captions starts a new paragraph. */
const PAUSE = 2;
/** Paragraphs longer than this break at the next sentence end. */
const SOFT_LIMIT = 500;
/** Paragraphs longer than this break at the next caption, even without punctuation. */
const HARD_LIMIT = 1500;

const SPEAKER_CHANGE = /^(>>|-\s)/;
const SENTENCE_END = /[.!?…]["')\]]*$/;

/**
 * Joins caption segments into readable paragraphs. Breaks on speaker changes (`>>`),
 * pauses, and at sentence ends once a paragraph gets long. The text itself is not changed.
 */
export function toParagraphs(segments: TranscriptSegment[]): string[] {
	const paragraphs: string[] = [];
	let current = "";
	let previous: TranscriptSegment | undefined;

	for (const segment of segments) {
		if (current !== "" && previous !== undefined) {
			const pause = segment.start - (previous.start + previous.duration);
			if (
				SPEAKER_CHANGE.test(segment.text) ||
				pause >= PAUSE ||
				(current.length >= SOFT_LIMIT && SENTENCE_END.test(current)) ||
				current.length >= HARD_LIMIT
			) {
				paragraphs.push(current);
				current = "";
			}
		}
		current = current === "" ? segment.text : `${current} ${segment.text}`;
		previous = segment;
	}
	if (current !== "") paragraphs.push(current);
	return paragraphs;
}
