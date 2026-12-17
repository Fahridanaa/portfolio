import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { tagSlug } from "../../src/utils/tag-slug.ts";

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const distDir = join(repoRoot, "dist");
const blogDir = join(repoRoot, "src", "content", "blog");

const TAG_PAGE_PATTERN = /^blog\/tags\/([^/]+)\/index\.html$/;
const MIN_INDEXABLE_TAG_POSTS = 2;
const JS_SCRIPT_TYPES = new Set([
	"application/ecmascript",
	"application/javascript",
	"application/x-ecmascript",
	"application/x-javascript",
	"text/ecmascript",
	"text/javascript",
	"text/javascript1.0",
	"text/javascript1.1",
	"text/javascript1.2",
	"text/javascript1.3",
	"text/javascript1.4",
	"text/javascript1.5",
	"text/jscript",
	"text/livescript",
	"text/x-ecmascript",
	"text/x-javascript",
]);

type BuiltPage = {
	path: string;
	html: string;
};

function builtPages(): BuiltPage[] {
	if (!existsSync(distDir)) {
		throw new Error(
			`Built site not found at ${distDir}. Run "npm run build" before "npm run test:built".`,
		);
	}
	const files = readdirSync(distDir, { recursive: true, encoding: "utf8" })
		.map((file) => file.replaceAll("\\", "/"))
		.filter((file) => file.endsWith(".html"))
		.sort();
	return files.map((file) => ({
		path: file,
		html: readFileSync(join(distDir, file), "utf8"),
	}));
}

function parseAttributes(tag: string): Record<string, string> {
	const attributes: Record<string, string> = {};
	const inner = tag
		.replace(/^<\s*\/?\s*[a-zA-Z][\w:-]*/, "")
		.replace(/\/?>\s*$/, "");
	const pattern =
		/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
	for (const match of inner.matchAll(pattern)) {
		const name = match[1].toLowerCase();
		attributes[name] = match[2] ?? match[3] ?? match[4] ?? "";
	}
	return attributes;
}

function metaContent(html: string, attribute: string, value: string) {
	const pattern = /<meta\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
	for (const match of html.matchAll(pattern)) {
		const attrs = parseAttributes(match[0]);
		if (attrs[attribute]?.toLowerCase() === value.toLowerCase()) {
			return attrs.content;
		}
	}
	return undefined;
}

function stripNonMarkup(html: string): string {
	return html
		.replace(
			/<script\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/script\s*>/gi,
			"",
		)
		.replace(
			/<style\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/style\s*>/gi,
			"",
		)
		.replace(/<!--[\s\S]*?-->/g, "");
}

function headingLevels(html: string): number[] {
	const markup = stripNonMarkup(html);
	return [...markup.matchAll(/<h([1-6])\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)].map(
		(match) => Number(match[1]),
	);
}

function findProseSections(html: string): string[] {
	const sections: string[] = [];
	const stack: { prose: boolean; contentStart: number }[] = [];
	const pattern = /<(\/?)section\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
	for (const match of html.matchAll(pattern)) {
		if (match[1] === "/") {
			const open = stack.pop();
			if (open?.prose) {
				sections.push(html.slice(open.contentStart, match.index));
			}
			continue;
		}
		const attrs = parseAttributes(match[0]);
		const classes = (attrs.class ?? "").split(/\s+/);
		stack.push({
			prose: classes.includes("prose"),
			contentStart: (match.index ?? 0) + match[0].length,
		});
	}
	return sections;
}

function imageTags(html: string): Record<string, string>[] {
	return [...html.matchAll(/<img\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi)].map((match) =>
		parseAttributes(match[0]),
	);
}

function readBlogTagCounts(): Map<string, number> {
	const counts = new Map<string, number>();
	const files = readdirSync(blogDir, { recursive: true, encoding: "utf8" })
		.filter((file) => /\.(md|mdx)$/.test(file))
		.sort();
	for (const file of files) {
		const source = readFileSync(join(blogDir, file), "utf8");
		const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(
			source,
		);
		if (!match) continue;
		const data = parseYaml(match[1]);
		if (!data || typeof data !== "object" || Array.isArray(data)) continue;
		const frontmatter = data as Record<string, unknown>;
		if (frontmatter.draft === true) continue;
		const tags = Array.isArray(frontmatter.tags)
			? frontmatter.tags.filter((tag) => typeof tag === "string")
			: [];
		const seen = new Set<string>();
		for (const rawTag of tags) {
			const slug = tagSlug(rawTag as string);
			if (!slug || seen.has(slug)) continue;
			seen.add(slug);
			counts.set(slug, (counts.get(slug) ?? 0) + 1);
		}
	}
	return counts;
}

function sitemapPaths(): Set<string> {
	const files = readdirSync(distDir).filter((file) =>
		/^sitemap.*\.xml$/.test(file),
	);
	assert.ok(files.length > 0, "dist contains no sitemap XML files");
	const paths = new Set<string>();
	for (const file of files) {
		const xml = readFileSync(join(distDir, file), "utf8");
		for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
			const loc = match[1].trim().replaceAll("&amp;", "&");
			paths.add(new URL(loc).pathname);
		}
	}
	return paths;
}

function requiresCspHash(type: string | undefined): boolean {
	if (!type) return true;
	const essence = type.split(";")[0].trim().toLowerCase();
	if (essence === "module" || essence === "speculationrules") return true;
	return JS_SCRIPT_TYPES.has(essence);
}

test("every built page has exactly one h1", () => {
	const pages = builtPages();
	assert.ok(pages.length > 0, "dist contains no HTML pages");
	for (const page of pages) {
		const count = headingLevels(page.html).filter((level) => level === 1).length;
		assert.equal(
			count,
			1,
			`${page.path}: expected exactly one h1, found ${count}`,
		);
	}
});

test("built heading levels do not skip a level", () => {
	for (const page of builtPages()) {
		const levels = headingLevels(page.html);
		assert.ok(levels.length > 0, `${page.path}: no headings found`);
		assert.equal(
			levels[0],
			1,
			`${page.path}: first heading is h${levels[0]}, expected h1`,
		);
		for (let index = 1; index < levels.length; index++) {
			const previous = levels[index - 1];
			const current = levels[index];
			assert.ok(
				current <= previous + 1,
				`${page.path}: heading order skips from h${previous} to h${current}`,
			);
		}
	}
});

test("thin tag pages are noindex and stay out of the sitemap", () => {
	const pages = builtPages();
	const pagesByPath = new Map(pages.map((page) => [page.path, page]));
	const tagCounts = readBlogTagCounts();
	const expectedSlugs = [...tagCounts.keys()].sort();
	assert.ok(expectedSlugs.length > 0, "no public blog tags found");

	const builtSlugs = pages
		.map((page) => TAG_PAGE_PATTERN.exec(page.path)?.[1])
		.filter((slug) => slug !== undefined)
		.map((slug) => decodeURIComponent(slug))
		.sort();
	assert.deepEqual(
		builtSlugs,
		expectedSlugs,
		"built tag pages should match tags in public blog content",
	);

	const sitemap = sitemapPaths();
	for (const slug of expectedSlugs) {
		const pagePath = `blog/tags/${slug}/index.html`;
		const page = pagesByPath.get(pagePath);
		assert.ok(page, `missing built tag page for ${slug}`);
		const count = tagCounts.get(slug) ?? 0;
		const robots = metaContent(page.html, "name", "robots") ?? "";
		const tagPath = `/blog/tags/${slug}/`;
		if (count < MIN_INDEXABLE_TAG_POSTS) {
			assert.match(
				robots,
				/\bnoindex\b/,
				`${page.path}: thin tag (${count} posts) is not noindex`,
			);
			assert.ok(
				!sitemap.has(tagPath),
				`${tagPath}: thin tag should not be in the sitemap`,
			);
		} else {
			assert.doesNotMatch(
				robots,
				/\bnoindex\b/,
				`${page.path}: indexable tag (${count} posts) is marked noindex`,
			);
			assert.ok(
				sitemap.has(tagPath),
				`${tagPath}: indexable tag should be in the sitemap`,
			);
		}
	}
});

test("content images are responsive with srcset and sizes", () => {
	let responsiveImages = 0;
	for (const page of builtPages()) {
		const markup = stripNonMarkup(page.html);
		for (const attrs of imageTags(markup)) {
			if (attrs["data-astro-image"] !== "constrained") continue;
			responsiveImages++;
			assert.ok(
				attrs.srcset?.trim(),
				`${page.path}: constrained image "${attrs.alt ?? attrs.src}" is missing srcset`,
			);
			assert.ok(
				attrs.sizes?.trim(),
				`${page.path}: constrained image "${attrs.alt ?? attrs.src}" is missing sizes`,
			);
		}
		if (page.path.startsWith("blog/")) {
			for (const section of findProseSections(markup)) {
				for (const attrs of imageTags(section)) {
					const label = attrs.alt ?? attrs.src ?? "unknown";
					assert.ok(
						attrs.srcset?.trim(),
						`${page.path}: content image "${label}" is missing srcset`,
					);
					assert.ok(
						attrs.sizes?.trim(),
						`${page.path}: content image "${label}" is missing sizes`,
					);
				}
			}
		}
	}
	assert.ok(responsiveImages > 0, "no constrained responsive images found");
});

test("CSP hashes match every inline script that needs one", () => {
	for (const page of builtPages()) {
		const policy = metaContent(
			page.html,
			"http-equiv",
			"content-security-policy",
		);
		assert.ok(policy, `${page.path}: missing Content-Security-Policy meta`);

		const scriptSrc = policy
			.split(";")
			.map((directive) => directive.trim().split(/\s+/))
			.find((tokens) => tokens[0]?.toLowerCase() === "script-src");
		assert.ok(scriptSrc, `${page.path}: CSP is missing script-src`);
		assert.ok(
			!scriptSrc.includes("'unsafe-inline'"),
			`${page.path}: script-src allows 'unsafe-inline'`,
		);

		const tokens = new Set(scriptSrc.slice(1));
		const scriptPattern =
			/<script\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/script\s*>/gi;
		for (const match of page.html.matchAll(scriptPattern)) {
			const attrs = parseAttributes(`<script${match[1]}>`);
			if ("src" in attrs || !requiresCspHash(attrs.type)) continue;
			const digest = createHash("sha256")
				.update(match[2], "utf8")
				.digest("base64");
			const hash = `'sha256-${digest}'`;
			assert.ok(
				tokens.has(hash),
				`${page.path}: CSP script-src is missing ${hash} for an inline script`,
			);
		}
	}
});
