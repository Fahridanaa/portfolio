import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

export const PREFETCH_SELECTOR =
	'a[data-astro-prefetch]:not([data-astro-prefetch="false"]):not([target="_blank"])[href^="/"]:not([href$=".pdf"])';

const SPECULATION_RULES = JSON.stringify({
	prerender: [
		{
			source: "document",
			where: { selector_matches: PREFETCH_SELECTOR },
			eagerness: "moderate",
		},
	],
	prefetch: [
		{
			source: "document",
			where: { selector_matches: PREFETCH_SELECTOR },
			eagerness: "moderate",
		},
	],
});

const SCRIPT_PATTERN = /<script type="speculationrules">([^<]*)<\/script>/;

function digest(value: string) {
	return `sha256-${createHash("sha256").update(value).digest("base64")}`;
}

type RewriteResult = {
	html: string;
	found: boolean;
	updated: boolean;
};

export function rewriteSpeculationRules(
	html: string,
	file: string
): RewriteResult {
	const match = SCRIPT_PATTERN.exec(html);
	if (!match) return { html, found: false, updated: false };
	if (match[1] === SPECULATION_RULES) {
		return { html, found: true, updated: false };
	}
	const oldHash = digest(match[1]);
	if (!html.includes(oldHash)) {
		throw new Error(`CSP hash for speculation rules is missing in ${file}`);
	}
	const nextHtml = html
		.replace(match[0], `<script type="speculationrules">${SPECULATION_RULES}</script>`)
		.replaceAll(oldHash, digest(SPECULATION_RULES));
	return { html: nextHtml, found: true, updated: true };
}

export async function rewriteBuiltHtml(
	root: string
): Promise<{ found: number; updated: number }> {
	const files = (await readdir(root, { recursive: true })).filter((file) =>
		file.endsWith(".html")
	);
	let found = 0;
	let updated = 0;
	for (const file of files) {
		const path = join(root, file);
		const html = await readFile(path, "utf8");
		const result = rewriteSpeculationRules(html, file);
		if (!result.found) continue;
		found++;
		if (!result.updated) continue;
		await writeFile(path, result.html);
		updated++;
	}
	if (found === 0) {
		throw new Error("No speculation rules script found in built HTML");
	}
	return { found, updated };
}

/** Narrows Astro's static speculation rules to opted-in HTML links. */
export const htmlOnlySpeculationRules: AstroIntegration = {
	name: "html-only-speculation-rules",
	hooks: {
		"astro:build:done": async ({ dir, logger }) => {
			const { updated } = await rewriteBuiltHtml(fileURLToPath(dir));
			if (updated > 0) {
				logger.info(`Restricted speculation rules in ${updated} HTML files`);
			}
		},
	},
};
