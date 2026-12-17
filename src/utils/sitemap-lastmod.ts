import type { SiteContent } from "./frontmatter.ts";
import { tagSlug } from "./tag-slug.ts";

function newest(dates: Date[]): Date | undefined {
	return dates.reduce<Date | undefined>(
		(latest, date) => (!latest || date > latest ? date : latest),
		undefined
	);
}

export function sitemapLastmods(content: SiteContent): Map<string, Date> {
	const lastmods = new Map<string, Date>();
	const blogDates: Date[] = [];
	const projectDates: Date[] = [];
	const tagDates = new Map<string, Date>();

	for (const entry of content.blog) {
		const { date, tags } = entry.data;
		lastmods.set(`/blog/${entry.id}/`, date);
		blogDates.push(date);

		for (const tag of tags) {
			const slug = tagSlug(tag);
			if (!slug) continue;
			const current = tagDates.get(slug);
			if (!current || date > current) tagDates.set(slug, date);
		}
	}
	for (const [slug, date] of tagDates) {
		lastmods.set(`/blog/tags/${slug}/`, date);
	}

	for (const entry of content.projects) {
		const { date } = entry.data;
		lastmods.set(`/projects/${entry.id}/`, date);
		projectDates.push(date);
	}

	const latestBlog = newest(blogDates);
	if (latestBlog) lastmods.set("/blog/", latestBlog);
	const latestProject = newest(projectDates);
	if (latestProject) lastmods.set("/projects/", latestProject);

	return lastmods;
}
