import { CaptioError } from "../errors.js";
import type { TranscriptSegment, TranscriptTrack } from "../types.js";
import { isRecord, type PlayerResponse, poTokenError, textOf } from "./client.js";
import { CAPTION_FORMAT, PO_TOKEN_PARAM, TIMEDTEXT_PATH, YOUTUBE_ORIGIN } from "./config.js";

/** A caption track including its (signed, short-lived) download URL. */
export interface CaptionTrack extends TranscriptTrack {
	baseUrl: string;
}

export interface TranslationLanguage {
	languageCode: string;
	language: string;
}

export interface CaptionInfo {
	tracks: CaptionTrack[];
	translationLanguages: TranslationLanguage[];
	/** Index of the track YouTube would show by default, if it says so. */
	defaultTrackIndex?: number;
}

/** Extracts caption tracks from a player response. Returns no tracks when captions are off. */
export function extractCaptions(player: PlayerResponse, videoId: string): CaptionInfo {
	const renderer = player.captions?.playerCaptionsTracklistRenderer;
	if (!isRecord(renderer) || !Array.isArray(renderer.captionTracks)) {
		return { tracks: [], translationLanguages: [] };
	}

	const translationLanguages: TranslationLanguage[] = [];
	for (const item of Array.isArray(renderer.translationLanguages)
		? renderer.translationLanguages
		: []) {
		if (!isRecord(item) || typeof item.languageCode !== "string") continue;
		translationLanguages.push({
			languageCode: item.languageCode,
			language: textOf(item.languageName) || item.languageCode,
		});
	}
	const translationCodes = translationLanguages.map((language) => language.languageCode);

	const tracks = renderer.captionTracks.map((item): CaptionTrack => {
		if (
			!isRecord(item) ||
			typeof item.baseUrl !== "string" ||
			typeof item.languageCode !== "string"
		) {
			throw new CaptioError(
				"API_CHANGED",
				"A caption track in the player response has an unexpected structure.",
				{ videoId },
			);
		}
		const isGenerated = item.kind === "asr";
		const isTranslatable = item.isTranslatable === true;
		return {
			language: cleanTrackName(textOf(item.name)) || item.languageCode,
			languageCode: item.languageCode,
			isGenerated,
			isTranslatable,
			translationLanguages: isTranslatable ? [...translationCodes] : [],
			baseUrl: item.baseUrl,
		};
	});

	const info: CaptionInfo = { tracks, translationLanguages };
	const audioTracks = Array.isArray(renderer.audioTracks) ? renderer.audioTracks : [];
	const audioIndex =
		typeof renderer.defaultAudioTrackIndex === "number" ? renderer.defaultAudioTrackIndex : 0;
	const audioTrack = audioTracks[audioIndex];
	if (isRecord(audioTrack) && typeof audioTrack.defaultCaptionTrackIndex === "number") {
		info.defaultTrackIndex = audioTrack.defaultCaptionTrackIndex;
	}
	return info;
}

/**
 * The video's spoken language: the language of the automatic captions, which YouTube
 * generates from the audio. Falls back to YouTube's default track.
 */
export function originalLanguage(info: CaptionInfo): string | undefined {
	const generated = info.tracks.find((track) => track.isGenerated);
	if (generated) return generated.languageCode;
	if (info.defaultTrackIndex !== undefined)
		return info.tracks[info.defaultTrackIndex]?.languageCode;
	return info.tracks.length === 1 ? info.tracks[0]?.languageCode : undefined;
}

/**
 * Builds the download URL for a track. The URL comes from YouTube's response, so it is
 * only accepted when it points to YouTube's timed text endpoint.
 */
export function captionUrl(track: CaptionTrack, videoId: string, translateTo?: string): string {
	let url: URL;
	try {
		url = new URL(track.baseUrl, YOUTUBE_ORIGIN);
	} catch (cause) {
		throw new CaptioError("API_CHANGED", "A caption track has an invalid URL.", { videoId, cause });
	}
	if (url.origin !== YOUTUBE_ORIGIN || url.pathname !== TIMEDTEXT_PATH) {
		throw new CaptioError(
			"API_CHANGED",
			`A caption track points to an unexpected location (${url.origin}${url.pathname}).`,
			{ videoId },
		);
	}
	if (url.searchParams.get(PO_TOKEN_PARAM.name) === PO_TOKEN_PARAM.value)
		throw poTokenError(videoId);
	url.searchParams.set("fmt", CAPTION_FORMAT);
	if (translateTo !== undefined) url.searchParams.set("tlang", translateTo);
	return url.toString();
}

/**
 * Parses caption data in YouTube's JSON (`json3`) or XML (`srv1`, `srv3`) format
 * into normalized segments.
 */
export function parseCaptions(body: string, videoId?: string): TranscriptSegment[] {
	const data = body.trim();
	const options = videoId === undefined ? {} : { videoId };
	if (data.startsWith("{")) return normalizeSegments(parseJson3(data, options));
	if (data.startsWith("<")) return normalizeSegments(parseXml(data));
	throw new CaptioError("INVALID_RESPONSE", "The caption data is neither JSON nor XML.", options);
}

function parseJson3(data: string, options: { videoId?: string }): TranscriptSegment[] {
	let json: unknown;
	try {
		json = JSON.parse(data);
	} catch (cause) {
		throw new CaptioError("INVALID_RESPONSE", "The caption data is not valid JSON.", {
			...options,
			cause,
		});
	}
	if (!isRecord(json)) {
		throw new CaptioError(
			"INVALID_RESPONSE",
			"The caption data has an unexpected structure.",
			options,
		);
	}
	if (!Array.isArray(json.events)) {
		if ("wireMagic" in json) return [];
		throw new CaptioError("INVALID_RESPONSE", "The caption data has no events.", options);
	}

	const segments: TranscriptSegment[] = [];
	for (const event of json.events) {
		if (!isRecord(event) || !Array.isArray(event.segs)) continue;
		const text = event.segs
			.map((seg) => (isRecord(seg) && typeof seg.utf8 === "string" ? seg.utf8 : ""))
			.join("");
		segments.push({
			text,
			start: toNumber(event.tStartMs) / 1000,
			duration: toNumber(event.dDurationMs) / 1000,
		});
	}
	return segments;
}

/** Parses `<text start="s" dur="s">` (srv1) and `<p t="ms" d="ms">` (srv3) captions. */
function parseXml(data: string): TranscriptSegment[] {
	const segments: TranscriptSegment[] = [];
	for (const match of data.matchAll(/<text\b([^>]*?)(?:\/>|>([\s\S]*?)<\/text>)/g)) {
		const attributes = parseAttributes(match[1] ?? "");
		segments.push({
			text: decodeEntities(stripTags(match[2] ?? "")),
			start: toNumber(attributes.start),
			duration: toNumber(attributes.dur),
		});
	}
	if (segments.length > 0) return segments;

	for (const match of data.matchAll(/<p\b([^>]*?)(?:\/>|>([\s\S]*?)<\/p>)/g)) {
		const attributes = parseAttributes(match[1] ?? "");
		segments.push({
			text: decodeEntities(stripTags(match[2] ?? "")),
			start: toNumber(attributes.t) / 1000,
			duration: toNumber(attributes.d) / 1000,
		});
	}
	return segments;
}

/**
 * Normalizes text, drops empty segments and removes duplicated cues.
 *
 * A cue is treated as a duplicate only when it repeats the previous text and starts at the
 * same time or while the previous cue is still on screen. Identical text that follows
 * later (repeated speech) is kept.
 */
export function normalizeSegments(segments: TranscriptSegment[]): TranscriptSegment[] {
	const result: TranscriptSegment[] = [];
	for (const segment of segments) {
		const text = normalizeText(segment.text);
		if (text === "") continue;
		const start = round(Math.max(0, segment.start));
		const duration = round(Math.max(0, segment.duration));

		const previous = result.at(-1);
		if (previous && previous.text === text) {
			const previousEnd = previous.start + previous.duration;
			if (Math.abs(start - previous.start) < 0.001 || start < previousEnd - 0.001) {
				previous.duration = round(Math.max(previousEnd, start + duration) - previous.start);
				continue;
			}
		}
		result.push({ text, start, duration });
	}
	return result;
}

/** Decodes entities, removes formatting tags and zero-width characters, collapses whitespace. */
export function normalizeText(text: string): string {
	return stripTags(decodeEntities(text)).replace(/[​﻿]/g, "").replace(/\s+/g, " ").trim();
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	hellip: "…",
	ndash: "–",
	mdash: "—",
	lsquo: "‘",
	rsquo: "’",
	ldquo: "“",
	rdquo: "”",
	laquo: "«",
	raquo: "»",
	bull: "•",
	middot: "·",
	copy: "©",
	reg: "®",
	trade: "™",
	deg: "°",
	shy: "",
};

/** Decodes numeric and common named HTML entities. Unknown entities are left untouched. */
export function decodeEntities(text: string): string {
	return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
		if (body.startsWith("#")) {
			const code =
				body[1] === "x" || body[1] === "X"
					? Number.parseInt(body.slice(2), 16)
					: Number(body.slice(1));
			return Number.isInteger(code) && code > 0 && code <= 0x10ffff
				? String.fromCodePoint(code)
				: entity;
		}
		return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
	});
}

function stripTags(text: string): string {
	return text.replace(/<\/?[a-z][^<>]*>/gi, "");
}

function parseAttributes(source: string): Record<string, string> {
	const attributes: Record<string, string> = {};
	for (const match of source.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) {
		attributes[match[1] ?? ""] = match[2] ?? "";
	}
	return attributes;
}

function cleanTrackName(name: string): string {
	return name.replace(/\s*\(auto-generated\)\s*$/i, "").trim();
}

function toNumber(value: unknown): number {
	const number = typeof value === "number" ? value : Number(value);
	return Number.isFinite(number) ? number : 0;
}

function round(seconds: number): number {
	return Math.round(seconds * 1000) / 1000;
}
