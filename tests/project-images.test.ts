import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const projectsDir = fileURLToPath(new URL("../dist/projects", import.meta.url));

test(
	"project content images include responsive srcset and sizes",
	{ skip: !existsSync(projectsDir) && "run npm run build first" },
	() => {
		const pages = readdirSync(projectsDir, { withFileTypes: true })
			.filter((entry) => entry.isDirectory())
			.map((entry) => join(projectsDir, entry.name, "index.html"))
			.filter((page) => existsSync(page));

		assert.ok(pages.length > 0, "expected built project pages");

		let imageCount = 0;

		for (const page of pages) {
			const html = readFileSync(page, "utf8");
			const section = html.match(
				/<section\b[^>]*class="[^"]*prose[^"]*"[^>]*>([\s\S]*?)<\/section>/
			);
			assert.ok(section, `expected a prose section in ${page}`);

			for (const tag of section[1].matchAll(/<img\b[^>]*>/g)) {
				imageCount += 1;
				const img = tag[0];
				const srcset = img.match(/\bsrcset="([^"]*)"/);
				const sizes = img.match(/\bsizes="([^"]*)"/);

				assert.ok(srcset, `${page} has an image without srcset: ${img}`);
				const candidates = srcset[1]
					.split(",")
					.map((candidate) => candidate.trim())
					.filter(Boolean);
				assert.ok(
					candidates.length > 1,
					`${page} has an image with only one srcset candidate: ${img}`
				);
				assert.ok(
					sizes?.[1].trim(),
					`${page} has an image without sizes: ${img}`
				);
			}
		}

		assert.ok(imageCount > 0, "expected at least one image in project prose");
	}
);
