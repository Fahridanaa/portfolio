import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
	mkdtempSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rewriteBuiltHtml } from "../src/utils/speculation-rules.ts";

const PREFETCH_SELECTOR =
	'a[data-astro-prefetch]:not([data-astro-prefetch="false"]):not([target="_blank"])[href^="/"]:not([href$=".pdf"])';

const EXPECTED_RULES = JSON.stringify({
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

const STALE_RULES = JSON.stringify({
	prefetch: [
		{ source: "document", where: { selector_matches: "a[href]" } },
	],
});

function hash(value: string) {
	return `sha256-${createHash("sha256").update(value).digest("base64")}`;
}

function page(rules: string, cspHash = hash(rules)) {
	return `<!doctype html><html><head><meta http-equiv="content-security-policy" content="default-src 'self'; script-src 'self' '${cspHash}'"><script type="speculationrules">${rules}</script></head><body>ok</body></html>`;
}

function withTempRoot(run: (root: string) => Promise<void>) {
	return async () => {
		const root = mkdtempSync(join(tmpdir(), "speculation-rules-"));
		try {
			await run(root);
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	};
}

test(
	"rewriteBuiltHtml replaces stale speculation rules and their CSP hashes",
	withTempRoot(async (root) => {
		mkdirSync(join(root, "blog", "post"), { recursive: true });
		writeFileSync(join(root, "index.html"), page(STALE_RULES));
		writeFileSync(join(root, "blog", "post", "index.html"), page(STALE_RULES));
		writeFileSync(join(root, "fresh.html"), page(EXPECTED_RULES));
		writeFileSync(join(root, "plain.html"), "<!doctype html><p>no rules</p>");
		writeFileSync(join(root, "notes.txt"), page(STALE_RULES));

		const result = await rewriteBuiltHtml(root);

		assert.deepEqual(result, { found: 3, updated: 2 });
		for (const file of ["index.html", join("blog", "post", "index.html")]) {
			const html = readFileSync(join(root, file), "utf8");
			assert.ok(
				html.includes(
					`<script type="speculationrules">${EXPECTED_RULES}</script>`
				)
			);
			assert.ok(html.includes(hash(EXPECTED_RULES)));
			assert.ok(!html.includes(STALE_RULES));
			assert.ok(!html.includes(hash(STALE_RULES)));
		}
		assert.equal(
			readFileSync(join(root, "fresh.html"), "utf8"),
			page(EXPECTED_RULES)
		);
		assert.equal(
			readFileSync(join(root, "plain.html"), "utf8"),
			"<!doctype html><p>no rules</p>"
		);
		assert.equal(
			readFileSync(join(root, "notes.txt"), "utf8"),
			page(STALE_RULES)
		);
	})
);

test(
	"rewriteBuiltHtml fails when the CSP hash is missing for stale rules",
	withTempRoot(async (root) => {
		const html = page(STALE_RULES, hash("another script"));
		writeFileSync(join(root, "index.html"), html);

		await assert.rejects(
			rewriteBuiltHtml(root),
			/CSP hash for speculation rules is missing in index\.html/
		);
		assert.equal(readFileSync(join(root, "index.html"), "utf8"), html);
	})
);

test(
	"rewriteBuiltHtml fails when no built HTML has speculation rules",
	withTempRoot(async (root) => {
		mkdirSync(join(root, "blog"), { recursive: true });
		writeFileSync(join(root, "index.html"), "<!doctype html><p>home</p>");
		writeFileSync(
			join(root, "blog", "index.html"),
			"<!doctype html><p>blog</p>"
		);

		await assert.rejects(
			rewriteBuiltHtml(root),
			/No speculation rules script found in built HTML/
		);
	})
);
