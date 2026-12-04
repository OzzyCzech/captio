#!/usr/bin/env node
/**
 * CLI entry point: wires the process (arguments, streams, signals, files) to `run()`.
 * All runtime-specific code lives here; it uses Node.js APIs that Bun and Deno also provide.
 */
import { writeFile } from "node:fs/promises";
import http from "node:http";
import process from "node:process";
import { EXIT, run } from "./run.js";

// Node.js's fetch ignores HTTP_PROXY and HTTPS_PROXY unless told otherwise (Bun and Deno honor them),
// so behind a proxy, such as Claude Code's sandbox, every request would fail. Node.js versions
// without setGlobalProxyFromEnv need NODE_USE_ENV_PROXY=1 instead.
if (["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"].some((name) => process.env[name])) {
	http.setGlobalProxyFromEnv?.();
}

const controller = new AbortController();
process.once("SIGINT", () => {
	controller.abort(new Error("Interrupted"));
	process.once("SIGINT", () => process.exit(EXIT.ABORTED));
});

// Downstream commands like `head` may close the pipe early; that is not an error.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
	if (error.code === "EPIPE") process.exit(EXIT.OK);
	throw error;
});

const exitCode = await run(process.argv.slice(2), {
	stdout: (text) =>
		new Promise<void>((resolve, reject) => {
			process.stdout.write(text, (error) => (error ? reject(error) : resolve()));
		}),
	stderr: (text) => {
		process.stderr.write(text);
	},
	readStdin: process.stdin.isTTY ? undefined : readStdin,
	writeFile: (path, content) => writeFile(path, content, "utf8"),
	signal: controller.signal,
});
process.exitCode = exitCode;

async function readStdin(): Promise<string> {
	const chunks: Buffer[] = [];
	for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
	return Buffer.concat(chunks).toString("utf8");
}
