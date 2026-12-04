/**
 * All times and durations are in seconds (fractional, millisecond precision).
 */

/** One caption cue. */
export interface TranscriptSegment {
	/** Normalized caption text: entities decoded, tags removed, whitespace collapsed. */
	text: string;
	/** When the caption appears, in seconds from the start of the video. */
	start: number;
	/**
	 * How long the caption stays on screen, in seconds. This is display time, not speech
	 * time, so consecutive segments can overlap (typical for automatic captions).
	 */
	duration: number;
}

/** Video details reported by YouTube. Fields YouTube does not provide are omitted. */
export interface VideoMetadata {
	/** 11-character video ID. */
	id: string;
	/** Canonical watch URL. */
	url: string;
	title?: string;
	/** Channel name. */
	author?: string;
	channelId?: string;
	/** Video length in seconds. */
	duration?: number;
	/** URL of the largest available thumbnail. */
	thumbnail?: string;
	description?: string;
	/**
	 * Chapters the creator listed in the description, by YouTube's rules: the first at 0:00,
	 * at least three, each at least 10 seconds long. Omitted when the description has none.
	 */
	chapters?: Chapter[];
}

/** A chapter from the video description. */
export interface Chapter {
	title: string;
	/** Start of the chapter in seconds from the start of the video. */
	start: number;
}

/** A caption track available for a video. */
export interface TranscriptTrack {
	/** Human-readable language name, in English (e.g. "Czech"). */
	language: string;
	/** Language code as used by YouTube (e.g. "cs", "en", "pt-BR"). */
	languageCode: string;
	/** `true` for automatic speech recognition (ASR) captions. */
	isGenerated: boolean;
	/** Whether YouTube offers machine translation of this track. */
	isTranslatable: boolean;
	/** Language codes this track can be machine-translated into. */
	translationLanguages: string[];
}

/** A retrieved transcript. */
export interface Transcript {
	video: VideoMetadata;
	/** Language name of the returned text (the target language when translated). */
	language: string;
	/** Language code of the returned text (the target language when translated). */
	languageCode: string;
	/** `true` when the source track is automatic speech recognition (ASR). */
	isGenerated: boolean;
	/** `true` when YouTube machine-translated the source track. */
	isTranslated: boolean;
	/** Language code of the source track, present only when `isTranslated` is `true`. */
	translatedFrom?: string;
	segments: TranscriptSegment[];
}

/** Options accepted by every function that talks to YouTube. */
export interface RequestOptions {
	/** Time limit for the whole operation, in milliseconds. Default: 30000. */
	timeout?: number;
	/** Cancels the operation. */
	signal?: AbortSignal;
	/** Fetch implementation to use instead of `globalThis.fetch`. */
	fetch?: typeof globalThis.fetch;
	/** Retries for transient network errors and HTTP 5xx responses. Default: 2. */
	retries?: number;
}

/** Options for {@link getTranscript}. */
export interface TranscriptOptions extends RequestOptions {
	/**
	 * Language codes in order of preference. Without it, the video's original
	 * (spoken) language is used.
	 */
	languages?: string[];
	/** Prefer automatic captions over manually created ones in the same language. */
	preferGenerated?: boolean;
	/** Only consider automatic captions. */
	generatedOnly?: boolean;
	/**
	 * Language code to translate into. A native track in that language is returned
	 * as-is; otherwise YouTube's machine translation of the selected track is requested.
	 */
	translateTo?: string;
}

/** Output formats supported by {@link formatTranscript}. */
export type TranscriptFormat = "text" | "markdown" | "json" | "srt" | "vtt";

/** Options for {@link formatTranscript}. */
export interface FormatOptions {
	/** Text and Markdown: put each segment on its own line with its timestamp. Default: false. */
	timestamps?: boolean;
	/** Markdown: include the title and video details header. Default: true. */
	metadata?: boolean;
	/** Markdown: split the transcript under the video's chapter headings, when it has chapters. Default: true. */
	chapters?: boolean;
}
