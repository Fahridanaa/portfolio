import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { OPEN_SOURCE_REPOS } from "../src/data/open-source.ts";

type Frontmatter = Record<string, unknown>;

function readFrontmatter(path: string): Frontmatter {
	const source = readFileSync(path, "utf8");
	const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
	if (!match) {
		throw new Error(`Missing frontmatter in ${path}`);
	}
	const data = parseYaml(match[1]);
	if (!data || typeof data !== "object" || Array.isArray(data)) {
		throw new Error(`Frontmatter is not an object in ${path}`);
	}
	return data as Frontmatter;
}

const projectsDir = fileURLToPath(
	new URL("../src/content/projects", import.meta.url),
);
const projectAssetsDir = fileURLToPath(
	new URL("../src/assets/projects", import.meta.url),
);
const projectEntries = new Map(
	readdirSync(projectsDir)
		.filter((name) => /\.(md|mdx)$/.test(name))
		.map((name) => {
			const slug = name.replace(/\.(md|mdx)$/, "");
			return [slug, readFrontmatter(join(projectsDir, name))] as const;
		}),
);

test("OPEN_SOURCE_REPOS entries agree with their project frontmatter", () => {
	for (const repo of OPEN_SOURCE_REPOS) {
		const project = projectEntries.get(repo.projectSlug);
		assert.ok(
			project,
			`OPEN_SOURCE_REPOS projectSlug "${repo.projectSlug}" has no project file`,
		);
		assert.equal(
			project.repo,
			repo.name,
			`${repo.projectSlug}: frontmatter repo must equal OPEN_SOURCE_REPOS name "${repo.name}"`,
		);
		assert.equal(
			project.sourceClient,
			repo.url,
			`${repo.projectSlug}: frontmatter sourceClient must equal OPEN_SOURCE_REPOS url "${repo.url}"`,
		);
	}
});

test("every project repo links back to its OPEN_SOURCE_REPOS entry", () => {
	const reposByName = new Map(OPEN_SOURCE_REPOS.map((repo) => [repo.name, repo]));
	for (const [slug, project] of projectEntries) {
		if (project.repo === undefined || project.repo === null) continue;
		const repo = reposByName.get(String(project.repo));
		assert.ok(
			repo,
			`${slug}: repo "${String(project.repo)}" is not in OPEN_SOURCE_REPOS`,
		);
		assert.equal(
			project.sourceClient,
			repo.url,
			`${slug}: frontmatter sourceClient must equal OPEN_SOURCE_REPOS url "${repo.url}"`,
		);
		assert.equal(
			repo.projectSlug,
			slug,
			`${slug}: repo "${repo.name}" points at projectSlug "${repo.projectSlug}"`,
		);
	}
});

test("project hasImage agrees with the cover asset", () => {
	for (const [slug, project] of projectEntries) {
		const coverExists = existsSync(join(projectAssetsDir, slug, "cover.webp"));
		// The project content schema defaults hasImage to true when omitted.
		const hasImage = project.hasImage ?? true;
		assert.equal(
			hasImage,
			coverExists,
			`${slug}: hasImage is ${String(hasImage)} but cover.webp ${coverExists ? "exists" : "is missing"}`,
		);
	}
});
