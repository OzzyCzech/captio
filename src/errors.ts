/**
 * Machine-readable error codes. Every error thrown by Captio is a {@link CaptioError}
 * carrying one of these codes.
 */
export type CaptioErrorCode =
	/** The input is not a YouTube video ID or a supported YouTube URL. */
	| "INVALID_VIDEO_ID"
	/** The video does not exist, is private, or cannot be played. */
	| "VIDEO_UNAVAILABLE"
	/** The video has no captions at all. */
	| "TRANSCRIPTS_DISABLED"
	/** Captions exist, but none match the requested type (e.g. `generatedOnly`). */
	| "TRANSCRIPT_NOT_FOUND"
	/** None of the requested languages is available. */
	| "LANGUAGE_NOT_AVAILABLE"
	/** The requested translation cannot be retrieved. */
	| "TRANSLATION_NOT_AVAILABLE"
	/** The video requires sign-in to confirm the viewer's age. */
	| "AGE_RESTRICTED"
	/** YouTube showed a cookie consent wall that could not be accepted. */
	| "CONSENT_REQUIRED"
	/** YouTube identified the requests as automated (bot check or CAPTCHA). */
	| "IP_BLOCKED"
	/** YouTube answered with HTTP 429 Too Many Requests. */
	| "RATE_LIMITED"
	/** The caption URL requires a Proof of Origin token, which Captio does not generate. */
	| "PO_TOKEN_REQUIRED"
	/** The request failed at the network level or with an unexpected HTTP status. */
	| "NETWORK_ERROR"
	/** The operation exceeded the configured timeout. */
	| "TIMEOUT"
	/** The operation was cancelled through an AbortSignal. */
	| "ABORTED"
	/** YouTube returned an empty or malformed response. */
	| "INVALID_RESPONSE"
	/** The response no longer has the structure Captio expects. */
	| "API_CHANGED";

export interface CaptioErrorOptions {
	cause?: unknown;
	videoId?: string;
	/** HTTP status code of the failed response. */
	status?: number;
	/** Seconds to wait before retrying, from the `Retry-After` header. */
	retryAfter?: number;
	/** Language codes that are available, for language-related errors. */
	availableLanguages?: string[];
}

/** The single error type thrown by Captio. Check `code` to handle specific failures. */
export class CaptioError extends Error {
	override readonly name = "CaptioError";
	readonly code: CaptioErrorCode;
	readonly videoId?: string;
	readonly status?: number;
	readonly retryAfter?: number;
	readonly availableLanguages?: string[];

	constructor(code: CaptioErrorCode, message: string, options: CaptioErrorOptions = {}) {
		super(message, options.cause === undefined ? undefined : { cause: options.cause });
		this.code = code;
		if (options.videoId !== undefined) this.videoId = options.videoId;
		if (options.status !== undefined) this.status = options.status;
		if (options.retryAfter !== undefined) this.retryAfter = options.retryAfter;
		if (options.availableLanguages !== undefined) {
			this.availableLanguages = options.availableLanguages;
		}
	}
}

/** Type guard for {@link CaptioError}, optionally narrowed to a specific code. */
export function isCaptioError(error: unknown, code?: CaptioErrorCode): error is CaptioError {
	return error instanceof CaptioError && (code === undefined || error.code === code);
}
