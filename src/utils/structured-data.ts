// Schema.org JSON-LD. Callers pass the visible page data. Keep telephone out:
// the number is private and must never be published.

export type JsonLd = Record<string, unknown>;

export interface PersonSource {
	name: string;
	jobTitle: string;
	description: string;
	image: string;
	email: string;
	sameAs: string[];
}

export interface BlogPostingSource {
	id: string;
	data: {
		title: string;
		description: string;
		date: Date;
		updated?: Date;
		tags: string[];
		lang?: string;
	};
}

export interface ProjectSource {
	id: string;
	data: {
		title: string;
		description: string;
		date: Date;
		repo: string | null;
		sourceClient: string | null;
		stack: string[];
	};
}

function personId(origin: URL) {
	return new URL("/#person", origin).href;
}

function personNode(origin: URL, name: string) {
	return {
		"@type": "Person",
		"@id": personId(origin),
		name,
		url: new URL("/", origin).href,
	};
}

function repositoryUrl(repo: string | null) {
	if (!repo) return null;
	return /^https?:\/\//.test(repo) ? repo : `https://github.com/${repo}`;
}

export function personJsonLd(site: URL | string, person: PersonSource): JsonLd {
	const origin = new URL(site);

	return {
		"@context": "https://schema.org",
		"@type": "Person",
		"@id": personId(origin),
		name: person.name,
		url: new URL("/", origin).href,
		image: new URL(person.image, origin).href,
		jobTitle: person.jobTitle,
		description: person.description,
		email: person.email,
		sameAs: person.sameAs,
	};
}

export function blogPostingJsonLd(
	entry: BlogPostingSource,
	options: { site: URL | string; image: string; authorName: string }
): JsonLd {
	const origin = new URL(options.site);
	const pageUrl = new URL(`/blog/${entry.id}/`, origin).href;
	const author = personNode(origin, options.authorName);

	return {
		"@context": "https://schema.org",
		"@type": "BlogPosting",
		headline: entry.data.title,
		description: entry.data.description,
		datePublished: entry.data.date.toISOString(),
		dateModified: (entry.data.updated ?? entry.data.date).toISOString(),
		inLanguage: entry.data.lang ?? "en",
		url: pageUrl,
		mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
		image: {
			"@type": "ImageObject",
			url: new URL(options.image, origin).href,
			width: 1200,
			height: 630,
		},
		author,
		publisher: { "@id": author["@id"] },
		...(entry.data.tags.length > 0
			? { keywords: entry.data.tags.join(", ") }
			: {}),
		isPartOf: {
			"@type": "Blog",
			name: "Blog Notes",
			url: new URL("/blog/", origin).href,
		},
	};
}

export function projectJsonLd(
	entry: ProjectSource,
	options: { site: URL | string; authorName: string }
): JsonLd {
	const origin = new URL(options.site);
	const pageUrl = new URL(`/projects/${entry.id}/`, origin).href;
	const repository = entry.data.sourceClient ?? repositoryUrl(entry.data.repo);

	return {
		"@context": "https://schema.org",
		"@type": "SoftwareSourceCode",
		name: entry.data.title,
		description: entry.data.description,
		dateCreated: entry.data.date.toISOString(),
		url: pageUrl,
		mainEntityOfPage: { "@type": "WebPage", "@id": pageUrl },
		author: personNode(origin, options.authorName),
		...(repository ? { codeRepository: repository } : {}),
		...(entry.data.stack.length > 0
			? { keywords: entry.data.stack.join(", ") }
			: {}),
	};
}

/**
 * Serializes JSON-LD for a script element. Escaping `<` keeps a title or
 * description from closing the script tag early.
 */
export function serializeJsonLd(data: JsonLd): string {
	return JSON.stringify(data).replace(/</g, "\\u003c");
}
