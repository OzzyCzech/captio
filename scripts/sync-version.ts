/**
 * Writes the version from package.json into src/version.ts.
 * Runs automatically from the npm `version` lifecycle script (`npm version patch`).
 */
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
writeFileSync(
	new URL("src/version.ts", root),
	`/** Captio version. Kept in sync with package.json by \`scripts/sync-version.ts\`. */\nexport const VERSION = "${version}";\n`,
);
console.log(`src/version.ts → ${version}`);
