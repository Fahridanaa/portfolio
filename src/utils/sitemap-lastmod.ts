import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { tagSlug } from "./tag-slug.ts";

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

function newest(dates: Date[]): Date | undefined {
	return dates.reduce<Date | undefined>(
		(latest, date) => (!latest || date > latest ? date : latest),
		undefined
	);
}

function contentFiles(dir: string): string[] {
	return readdirSync(dir)
		.filter((name) => /\.(md|mdx)$/.test(name))
		.sort();
}

function entryId(fileName: string): string {
	return fileName.replace(/\.(md|mdx)$/, "");
}

export function sitemapLastmods(contentDir: string): Map<string, Date> {
	const lastmods = new Map<string, Date>();
	const blogDates: Date[] = [];
	const projectDates: Date[] = [];
	const tagDates = new Map<string, Date>();

	const blogDir = join(contentDir, "blog");
	for (const file of contentFiles(blogDir)) {
		const path = join(blogDir, file);
		const data = readFrontmatter(path);
		if (data.draft === true) continue;
		const date =
			parseDate(data.updated, "updated", path) ??
			requiredDate(data.date, "date", path);
		lastmods.set(`/blog/${entryId(file)}/`, date);
		blogDates.push(date);

		if (!Array.isArray(data.tags)) continue;
		for (const tag of data.tags) {
			if (typeof tag !== "string") continue;
			const slug = tagSlug(tag);
			if (!slug) continue;
			const current = tagDates.get(slug);
			if (!current || date > current) tagDates.set(slug, date);
		}
	}
	for (const [slug, date] of tagDates) {
		lastmods.set(`/blog/tags/${slug}/`, date);
	}

	const projectDir = join(contentDir, "projects");
	for (const file of contentFiles(projectDir)) {
		const path = join(projectDir, file);
		const data = readFrontmatter(path);
		const date = requiredDate(data.date, "date", path);
		lastmods.set(`/projects/${entryId(file)}/`, date);
		projectDates.push(date);
	}

	const latestBlog = newest(blogDates);
	if (latestBlog) lastmods.set("/blog/", latestBlog);
	const latestProject = newest(projectDates);
	if (latestProject) lastmods.set("/projects/", latestProject);
	const latest = newest(
		[latestBlog, latestProject].filter((date): date is Date => Boolean(date))
	);
	if (latest) lastmods.set("/", latest);

	return lastmods;
}
