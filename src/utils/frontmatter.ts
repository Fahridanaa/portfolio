import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";

export type Frontmatter = Record<string, unknown>;

export type BlogFrontmatter = {
	date: Date;
	tags: string[];
};

export type ProjectFrontmatter = {
	date: Date;
};

export type ContentEntry<T> = {
	id: string;
	path: string;
	data: T;
};

export type SiteContent = {
	blog: ContentEntry<BlogFrontmatter>[];
	projects: ContentEntry<ProjectFrontmatter>[];
};

const FRONTMATTER_PATTERN = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

export function parseFrontmatter(source: string, path: string): Frontmatter {
	const match = FRONTMATTER_PATTERN.exec(source);
	if (!match) {
		throw new Error(`Missing frontmatter in ${path}`);
	}
	const data = parseYaml(match[1]);
	if (!data || typeof data !== "object" || Array.isArray(data)) {
		throw new Error(`Frontmatter is not an object in ${path}`);
	}
	return data as Frontmatter;
}

export function readFrontmatter(path: string): Frontmatter {
	return parseFrontmatter(readFileSync(path, "utf8"), path);
}

function parseDate(
	value: unknown,
	field: string,
	path: string
): Date | undefined {
	if (value === undefined || value === null || value === "") return undefined;
	const date =
		value instanceof Date
			? value
			: typeof value === "string"
				? new Date(value)
				: null;
	if (!date || Number.isNaN(date.getTime())) {
		throw new Error(`Invalid ${field} date in ${path}`);
	}
	return date;
}

function requiredDate(value: unknown, field: string, path: string): Date {
	const date = parseDate(value, field, path);
	if (!date) throw new Error(`Missing ${field} date in ${path}`);
	return date;
}

function contentFiles(dir: string): string[] {
	return readdirSync(dir, { recursive: true, encoding: "utf8" })
		.filter((name) => /\.(md|mdx)$/.test(name))
		.sort();
}

function entryId(fileName: string): string {
	return fileName.replace(/\.(md|mdx)$/, "");
}

function readBlogEntries(blogDir: string): ContentEntry<BlogFrontmatter>[] {
	const entries: ContentEntry<BlogFrontmatter>[] = [];
	for (const file of contentFiles(blogDir)) {
		const path = join(blogDir, file);
		const data = readFrontmatter(path);
		if (data.draft === true) continue;
		const date =
			parseDate(data.updated, "updated", path) ??
			requiredDate(data.date, "date", path);
		entries.push({
			id: entryId(file),
			path,
			data: {
				date,
				tags: Array.isArray(data.tags)
					? data.tags.filter((tag): tag is string => typeof tag === "string")
					: [],
			},
		});
	}
	return entries;
}

function readProjectEntries(
	projectDir: string
): ContentEntry<ProjectFrontmatter>[] {
	return contentFiles(projectDir).map((file) => {
		const path = join(projectDir, file);
		const data = readFrontmatter(path);
		const date =
			parseDate(data.updated, "updated", path) ??
			requiredDate(data.date, "date", path);
		return {
			id: entryId(file),
			path,
			data: { date },
		};
	});
}

export function readSiteContent(contentDir: string): SiteContent {
	return {
		blog: readBlogEntries(join(contentDir, "blog")),
		projects: readProjectEntries(join(contentDir, "projects")),
	};
}
