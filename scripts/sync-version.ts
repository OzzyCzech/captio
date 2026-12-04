/**
 * Writes the version from package.json into src/version.ts and the Claude Code plugin manifest.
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

// Replace only the version string to keep the manifest's formatting.
const plugin = new URL(".claude-plugin/plugin.json", root);
const manifest = readFileSync(plugin, "utf8");
const updated = manifest.replace(/("version":\s*")[^"]*"/, `$1${version}"`);
if (updated === manifest && JSON.parse(manifest).version !== version) {
	throw new Error(".claude-plugin/plugin.json has no version field");
}
writeFileSync(plugin, updated);
console.log(`.claude-plugin/plugin.json → ${version}`);
