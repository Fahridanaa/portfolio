#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import process from "node:process";
import {
	formatContributionModule,
	parseContributionCalendar,
} from "../src/utils/contributions.ts";

const LOGIN = "Fahridanaa";
const DATA_PATH = new URL("../src/data/contributions.ts", import.meta.url);
const USAGE = `Usage: node --experimental-strip-types scripts/refresh-contributions.mjs

Fetches the trailing year of GitHub contributions for ${LOGIN} and rewrites
src/data/contributions.ts. Requires GITHUB_TOKEN or GH_TOKEN. Run it with:

  GITHUB_TOKEN=$(gh auth token) npm run contributions:refresh`;

const CONTRIBUTIONS_QUERY = `query Contributions($login: String!) {
	user(login: $login) {
		contributionsCollection {
			contributionCalendar {
				totalContributions
				weeks {
					contributionDays {
						date
						contributionCount
						contributionLevel
					}
				}
			}
		}
	}
}`;

async function fetchContributions(token) {
	const response = await fetch("https://api.github.com/graphql", {
		method: "POST",
		headers: {
			authorization: `bearer ${token}`,
			"content-type": "application/json",
			"user-agent": "fahridanaa-portfolio-contributions-refresh",
		},
		body: JSON.stringify({
			query: CONTRIBUTIONS_QUERY,
			variables: { login: LOGIN },
		}),
	});
	const text = await response.text();
	let payload;
	try {
		payload = JSON.parse(text);
	} catch {
		throw new Error(
			`GitHub returned ${response.status}: ${text.slice(0, 300)}`,
		);
	}
	if (!response.ok) {
		throw new Error(
			`GitHub GraphQL failed (${response.status}): ${text.slice(0, 300)}`,
		);
	}
	return parseContributionCalendar(payload, LOGIN);
}

async function main() {
	if (process.argv.includes("--help") || process.argv.includes("-h")) {
		console.log(USAGE);
		return;
	}
	const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
	if (!token) {
		throw new Error(
			"Set GITHUB_TOKEN or GH_TOKEN. Locally: GITHUB_TOKEN=$(gh auth token) npm run contributions:refresh",
		);
	}

	const calendar = await fetchContributions(token);
	const before = await readFile(DATA_PATH, "utf8").catch(() => "");
	const after = formatContributionModule(calendar);
	if (after !== before) {
		await writeFile(DATA_PATH, after, "utf8");
		console.log(
			`Updated src/data/contributions.ts (${calendar.total} contributions across ${calendar.days.length} days).`,
		);
	} else {
		console.log(
			`No changes (${calendar.total} contributions across ${calendar.days.length} days).`,
		);
	}
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	main().catch((error) => {
		console.error(`refresh-contributions: ${error.message}`);
		process.exitCode = 1;
	});
}
