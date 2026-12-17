import { test } from "node:test";
import assert from "node:assert/strict";
import {
	blogPostingJsonLd,
	personJsonLd,
	projectJsonLd,
	serializeJsonLd,
} from "../src/utils/structured-data.ts";

const site = "https://fahridanaa.my.id";

const person = {
	name: "Fahridana Ahmad Rayyansyah",
	jobTitle: "Full-stack Developer",
	description:
		"Full-stack developer building web apps and keeping the work simple. Projects, open-source contributions, notes, and drawings by Fahridana Ahmad Rayyansyah.",
	image: "/assets/me.jpg",
	email: "fahridanaaa@gmail.com",
	sameAs: [
		"https://www.linkedin.com/in/fahridana-ahmad-rayyansyah/",
		"https://github.com/Fahridanaa",
	],
};

test("personJsonLd describes the owner without a phone number", () => {
	const data = personJsonLd(site, person);
	const serialized = JSON.stringify(data);

	assert.equal(data["@type"], "Person");
	assert.equal(data.name, "Fahridana Ahmad Rayyansyah");
	assert.equal(data.url, "https://fahridanaa.my.id/");
	assert.equal(data.image, "https://fahridanaa.my.id/assets/me.jpg");
	assert.equal(data.jobTitle, "Full-stack Developer");
	assert.equal(data.description, person.description);
	assert.deepEqual(data.sameAs, person.sameAs);
	assert.ok(!("telephone" in data));
	assert.ok(!serialized.includes("+62"));
});

test("blogPostingJsonLd describes a post with its author and share image", () => {
	const entry = {
		id: "just-do-it",
		data: {
			title: "Just Do It",
			description: "Tentang overthinking.",
			date: new Date("2026-08-07T00:00:00.000Z"),
			tags: ["personal", "reflection"],
			lang: "id",
		},
	};

	const post = blogPostingJsonLd(entry, {
		site,
		image: "/blog/just-do-it/og.png?v=abc123",
		authorName: "Fahridana Ahmad Rayyansyah",
	});

	assert.equal(post["@type"], "BlogPosting");
	assert.equal(post.headline, "Just Do It");
	assert.equal(post.datePublished, "2026-08-07T00:00:00.000Z");
	assert.equal(post.dateModified, "2026-08-07T00:00:00.000Z");
	assert.equal(post.inLanguage, "id");
	assert.equal(post.url, "https://fahridanaa.my.id/blog/just-do-it/");
	assert.deepEqual(post.mainEntityOfPage, {
		"@type": "WebPage",
		"@id": "https://fahridanaa.my.id/blog/just-do-it/",
	});
	assert.deepEqual(post.image, {
		"@type": "ImageObject",
		url: "https://fahridanaa.my.id/blog/just-do-it/og.png?v=abc123",
		width: 1200,
		height: 630,
	});
	assert.equal(post.keywords, "personal, reflection");
	assert.equal((post.author as { name: string }).name, "Fahridana Ahmad Rayyansyah");
});

test("blogPostingJsonLd uses the updated date and one author entity", () => {
	const entry = {
		id: "just-do-it",
		data: {
			title: "Just Do It",
			description: "Tentang overthinking.",
			date: new Date("2026-08-07T00:00:00.000Z"),
			updated: new Date("2026-08-20T00:00:00.000Z"),
			tags: ["personal"],
			lang: "id",
		},
	};

	const post = blogPostingJsonLd(entry, {
		site,
		image: "/blog/just-do-it/og.png?v=abc123",
		authorName: "Fahridana Ahmad Rayyansyah",
	});
	const author = post.author as { "@id": string };
	const publisher = post.publisher as { "@id": string };

	assert.equal(post.datePublished, "2026-08-07T00:00:00.000Z");
	assert.equal(post.dateModified, "2026-08-20T00:00:00.000Z");
	assert.equal(author["@id"], "https://fahridanaa.my.id/#person");
	assert.deepEqual(publisher, { "@id": author["@id"] });
});

test("projectJsonLd describes a project with author, date, repository, and stack", () => {
	const entry = {
		id: "hris",
		data: {
			title: "HRIS",
			description: "A human resource information system.",
			date: new Date("2025-04-18T00:00:00.000Z"),
			repo: null,
			sourceClient: "https://github.com/SukaMajuu/hris2",
			stack: ["nextjs", "typescript", "go"],
		},
	};

	const project = projectJsonLd(entry, {
		site,
		authorName: "Fahridana Ahmad Rayyansyah",
	});

	assert.equal(project["@type"], "SoftwareSourceCode");
	assert.equal(project.name, "HRIS");
	assert.equal(project.description, entry.data.description);
	assert.equal(project.dateCreated, "2025-04-18T00:00:00.000Z");
	assert.equal(project.url, "https://fahridanaa.my.id/projects/hris/");
	assert.deepEqual(project.mainEntityOfPage, {
		"@type": "WebPage",
		"@id": "https://fahridanaa.my.id/projects/hris/",
	});
	assert.equal(project.codeRepository, "https://github.com/SukaMajuu/hris2");
	assert.equal(project.keywords, "nextjs, typescript, go");
	assert.deepEqual(project.author, {
		"@type": "Person",
		"@id": "https://fahridanaa.my.id/#person",
		name: "Fahridana Ahmad Rayyansyah",
		url: "https://fahridanaa.my.id/",
	});
});

test("projectJsonLd falls back to the GitHub repo and omits an empty stack", () => {
	const entry = {
		id: "meiro",
		data: {
			title: "Meiro",
			description: "A YouTube Music client in Go.",
			date: new Date("2026-10-24T00:00:00.000Z"),
			repo: "elianiva/meiro",
			sourceClient: null,
			stack: [],
		},
	};

	const project = projectJsonLd(entry, {
		site,
		authorName: "Fahridana Ahmad Rayyansyah",
	});

	assert.equal(project.codeRepository, "https://github.com/elianiva/meiro");
	assert.ok(!("keywords" in project));
});

test("serializeJsonLd escapes markup without changing the parsed value", () => {
	const value = { title: "</script><script>alert(1)</script>" };
	const serialized = serializeJsonLd(value);

	assert.ok(!serialized.includes("</script>"));
	assert.deepEqual(JSON.parse(serialized), value);
});
