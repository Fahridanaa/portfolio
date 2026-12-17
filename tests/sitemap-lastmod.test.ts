import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readSiteContent } from "../src/utils/frontmatter.ts";
import { sitemapLastmods } from "../src/utils/sitemap-lastmod.ts";

test("sitemapLastmods reads dates from the real site content", () => {
	const contentDir = fileURLToPath(new URL("../src/content", import.meta.url));
	const lastmods = sitemapLastmods(readSiteContent(contentDir));

	assert.equal(
		lastmods.get("/blog/good-will-hunting/")?.toISOString(),
		"2026-06-08T00:00:00.000Z"
	);
	assert.equal(
		lastmods.get("/projects/komikrr/")?.toISOString(),
		"2024-11-23T00:00:00.000Z"
	);
	assert.equal(lastmods.has("/"), false);
	assert.ok(lastmods.has("/blog/"));
	assert.ok(lastmods.has("/projects/"));
	assert.ok(lastmods.has("/blog/tags/learning/"));
});

test("sitemapLastmods prefers updated dates and skips drafts", () => {
	const root = mkdtempSync(join(tmpdir(), "sitemap-lastmod-"));
	try {
		const blogDir = join(root, "blog");
		const projectDir = join(root, "projects");
		mkdirSync(blogDir);
		mkdirSync(projectDir);
		writeFileSync(
			join(blogDir, "post.mdx"),
			`---\ntitle: Post\ndate: 2026-01-01\nupdated: 2026-02-03\ntags: ["Web Dev"]\ndraft: false\n---\n`
		);
		writeFileSync(
			join(blogDir, "draft.mdx"),
			`---\ntitle: Draft\ndate: 2026-05-05\ntags: ["learning"]\ndraft: true\n---\n`
		);
		writeFileSync(
			join(projectDir, "updated.mdx"),
			`---\ntitle: Updated\ndate: 2026-03-04\nupdated: 2026-04-05\n---\n`
		);
		writeFileSync(
			join(projectDir, "sample.mdx"),
			`---\ntitle: Sample\ndate: 2026-03-04\n---\n`
		);

		const lastmods = sitemapLastmods(readSiteContent(root));

		assert.equal(
			lastmods.get("/blog/post/")?.toISOString(),
			"2026-02-03T00:00:00.000Z"
		);
		assert.equal(
			lastmods.get("/blog/tags/web-dev/")?.toISOString(),
			"2026-02-03T00:00:00.000Z"
		);
		assert.equal(lastmods.has("/blog/draft/"), false);
		assert.equal(lastmods.has("/blog/tags/learning/"), false);
		assert.equal(
			lastmods.get("/blog/")?.toISOString(),
			"2026-02-03T00:00:00.000Z"
		);
		assert.equal(
			lastmods.get("/projects/updated/")?.toISOString(),
			"2026-04-05T00:00:00.000Z"
		);
		assert.equal(
			lastmods.get("/projects/sample/")?.toISOString(),
			"2026-03-04T00:00:00.000Z"
		);
		assert.equal(
			lastmods.get("/projects/")?.toISOString(),
			"2026-04-05T00:00:00.000Z"
		);
		assert.equal(lastmods.has("/"), false);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
