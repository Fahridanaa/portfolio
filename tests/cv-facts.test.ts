import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { OPEN_SOURCE_REPOS } from "../src/data/open-source.ts";

interface ResumeProject {
	id: string;
	date: string;
	points: Record<string, string>;
}

interface Resume {
	basics: { phone?: string };
	projects: ResumeProject[];
}

interface PackageJson {
	dependencies: Record<string, string>;
	devDependencies: Record<string, string>;
}

function readResume(): Resume {
	return JSON.parse(
		readFileSync(new URL("../cv/resume.json", import.meta.url), "utf8"),
	);
}

function readFrontmatter(path: URL): Record<string, unknown> {
	const source = readFileSync(path, "utf8");
	const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
	if (!match) throw new Error(`Missing frontmatter in ${path.pathname}`);
	const data = parseYaml(match[1]);
	if (!data || typeof data !== "object" || Array.isArray(data)) {
		throw new Error(`Frontmatter is not an object in ${path.pathname}`);
	}
	return data as Record<string, unknown>;
}

function frontmatterStack(
	frontmatter: Record<string, unknown>,
	label: string,
): string[] {
	const stack = frontmatter.stack;
	assert.ok(
		Array.isArray(stack) && stack.every((item) => typeof item === "string"),
		`${label} stack must be a list of strings`,
	);
	return stack;
}

function readPackageJson(): PackageJson {
	return JSON.parse(
		readFileSync(new URL("../package.json", import.meta.url), "utf8"),
	);
}

// The phone belongs in the untracked cv/contact.local.json, which cv:apply
// reads. The tracked facts are published with the repository, so they must not
// carry it.
test("the tracked CV facts carry no phone number", () => {
	const resume = readResume();
	assert.equal(resume.basics.phone, undefined);
});

test("the CV portfolio facts match the site stack and dependencies", () => {
	const resume = readResume();
	const portfolio = resume.projects.find((project) => project.id === "portfolio");
	assert.ok(portfolio, 'cv/resume.json has no project "portfolio"');

	const frontmatter = readFrontmatter(
		new URL("../src/content/projects/portfolio.mdx", import.meta.url),
	);
	const stack = frontmatterStack(frontmatter, "portfolio.mdx");
	const point = portfolio.points.astro;
	assert.equal(typeof point, "string", "CV portfolio project has no astro point");

	const pkg = readPackageJson();
	const packages = { ...pkg.dependencies, ...pkg.devDependencies };
	const tech = {
		astro: { label: "Astro", packageName: "astro" },
		react: { label: "React", packageName: "react" },
		typescript: { label: "TypeScript", packageName: "typescript" },
		tailwindcss: { label: "Tailwind", packageName: "tailwindcss" },
	};
	for (const [token, { label, packageName }] of Object.entries(tech)) {
		const inStack = stack.includes(token);
		const mentioned = new RegExp(`\\b${label}\\b`).test(point);
		assert.equal(
			mentioned,
			inStack,
			`CV portfolio point ${mentioned ? "mentions" : "omits"} ${label} but portfolio.mdx stack ${inStack ? "includes" : "omits"} "${token}"`,
		);
		if (inStack) {
			assert.ok(
				packages[packageName],
				`portfolio.mdx stack lists "${token}" but package.json has no "${packageName}" dependency`,
			);
		}
	}

	for (const [packageName, label] of [
		["astro", "Astro"],
		["tailwindcss", "Tailwind"],
	] as const) {
		const version = packages[packageName];
		assert.ok(version, `package.json has no "${packageName}" dependency`);
		const declaredMajor = /(\d+)/.exec(version)?.[1];
		assert.ok(
			declaredMajor,
			`package.json has no major version for "${packageName}"`,
		);
		const claimedMajor = new RegExp(`\\b${label} (\\d+)\\b`).exec(point)?.[1];
		assert.ok(
			claimedMajor,
			`CV portfolio point does not state the ${label} major version`,
		);
		assert.equal(
			claimedMajor,
			declaredMajor,
			`CV portfolio point says ${label} ${claimedMajor}, but package.json declares ${packageName} ${version}`,
		);
	}
});

test("the CV and site Meiro facts match OPEN_SOURCE_REPOS", () => {
	const resume = readResume();
	const meiro = resume.projects.find((project) => project.id === "meiro");
	assert.ok(meiro, 'cv/resume.json has no project "meiro"');

	const repo = OPEN_SOURCE_REPOS.find((entry) => entry.projectSlug === "meiro");
	assert.ok(repo, 'OPEN_SOURCE_REPOS has no project "meiro"');

	const frontmatter = readFrontmatter(
		new URL("../src/content/projects/meiro.mdx", import.meta.url),
	);
	const stack = frontmatterStack(frontmatter, "meiro.mdx");
	assert.ok(
		stack.includes(repo.language.toLowerCase()),
		`meiro.mdx stack does not include repository language "${repo.language}"`,
	);

	const point = meiro.points.prs;
	assert.equal(typeof point, "string", "CV Meiro project has no prs point");
	assert.match(
		point,
		new RegExp(`\\b${repo.language}\\b`),
		`CV Meiro point does not name repository language "${repo.language}"`,
	);

	const countWords = [
		"zero",
		"one",
		"two",
		"three",
		"four",
		"five",
		"six",
		"seven",
		"eight",
		"nine",
		"ten",
		"eleven",
		"twelve",
	];
	const expectedCount =
		countWords[repo.pulls.length] ?? String(repo.pulls.length);
	const claimedCount = /\bMerged (\w+) pull requests?\b/.exec(point)?.[1];
	assert.ok(
		claimedCount,
		"CV Meiro point does not state how many pull requests merged",
	);
	assert.equal(
		claimedCount,
		expectedCount,
		`CV says "${claimedCount}" Meiro pull requests, but OPEN_SOURCE_REPOS has ${repo.pulls.length}`,
	);

	const latestMergedAt = repo.pulls
		.map((pull) => pull.mergedAt)
		.sort()
		.at(-1);
	assert.ok(latestMergedAt, "OPEN_SOURCE_REPOS Meiro entry has no pulls");
	const merged = /^(\d{4})-(\d{2})-\d{2}$/.exec(latestMergedAt);
	assert.ok(merged, `unexpected mergedAt date "${latestMergedAt}"`);
	const monthName = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	][Number(merged[2]) - 1];
	assert.ok(monthName, `unexpected mergedAt month in "${latestMergedAt}"`);

	const siteDate = frontmatter.date;
	const normalizedSiteDate =
		siteDate instanceof Date
			? siteDate.toISOString().slice(0, 10)
			: String(siteDate);
	assert.equal(
		normalizedSiteDate,
		latestMergedAt,
		`meiro.mdx date is "${normalizedSiteDate}", but the newest OPEN_SOURCE_REPOS pull merged on ${latestMergedAt}`,
	);
	assert.equal(
		meiro.date,
		`${monthName} ${merged[1]}`,
		`CV Meiro date is "${meiro.date}", but the newest OPEN_SOURCE_REPOS pull merged on ${latestMergedAt}`,
	);
});
