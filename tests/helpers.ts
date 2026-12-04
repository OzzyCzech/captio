import { readFileSync } from "node:fs";

export function fixture(name: string): string {
	return readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
}

export interface RecordedCall {
	url: URL;
	method: string;
	headers: Headers;
	body?: string;
}

type Responder =
	| Response
	| string
	| ((url: URL, call: RecordedCall) => Response | Promise<Response>);

/** A fetch mock that records calls and answers from a handler. */
export function mockFetch(handler: (url: URL, call: RecordedCall) => Response | Promise<Response>) {
	const calls: RecordedCall[] = [];
	const fetch = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
		const url = new URL(input instanceof Request ? input.url : String(input));
		const call: RecordedCall = {
			url,
			method: init.method ?? "GET",
			headers: new Headers(init.headers),
			...(typeof init.body === "string" ? { body: init.body } : {}),
		};
		calls.push(call);
		init.signal?.throwIfAborted();
		return handler(url, call);
	}) as typeof globalThis.fetch;
	return { fetch, calls };
}

/**
 * Simulates YouTube: watch page, InnerTube player endpoint and timed text endpoint.
 * Any other URL fails the test.
 */
export function youtube(
	routes: { watch?: Responder; player?: Responder; captions?: Responder } = {},
) {
	const {
		watch = fixture("watch.html"),
		player = fixture("player-zoo.json"),
		captions = fixture("zoo-en.json3"),
	} = routes;
	return mockFetch(async (url, call) => {
		if (url.origin !== "https://www.youtube.com")
			throw new Error(`Unexpected request to ${url.href}`);
		const route =
			url.pathname === "/watch"
				? watch
				: url.pathname === "/youtubei/v1/player"
					? player
					: url.pathname === "/api/timedtext"
						? captions
						: undefined;
		if (route === undefined) throw new Error(`Unexpected request to ${url.href}`);
		if (typeof route === "function") return route(url, call);
		if (typeof route === "string") return new Response(route, { status: 200 });
		return route.clone();
	});
}

export function status(code: number, body = "", headers: Record<string, string> = {}): Response {
	return new Response(body, { status: code, headers });
}
