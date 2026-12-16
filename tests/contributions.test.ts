import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { CONTRIBUTION_CALENDAR } from "../src/data/contributions.ts";
import {
	formatContributionModule,
	getContributionGrid,
	parseContributionCalendar,
	summarizeContributions,
} from "../src/utils/contributions.ts";

async function realContributionsPayload() {
	return JSON.parse(
		await readFile(
			new URL("./fixtures/contributions-graphql.json", import.meta.url),
			"utf8",
		),
	);
}

test("parseContributionCalendar reads the real GitHub GraphQL sample", async () => {
	const calendar = parseContributionCalendar(
		await realContributionsPayload(),
		"Fahridanaa",
	);

	assert.equal(calendar.login, "Fahridanaa");
	assert.equal(calendar.from, "2025-12-14");
	assert.equal(calendar.to, "2026-12-16");
	assert.equal(calendar.total, 893);
	assert.equal(calendar.days.length, 368);
	assert.deepEqual(calendar.days[0], {
		date: "2025-12-14",
		count: 0,
		level: 0,
	});
	assert.deepEqual(calendar.days[3], {
		date: "2025-12-17",
		count: 14,
		level: 2,
	});
	assert.deepEqual(calendar.days.at(-1), {
		date: "2026-12-16",
		count: 3,
		level: 1,
	});
});

test("parseContributionCalendar rejects a total that disagrees with the days", async () => {
	const payload = await realContributionsPayload();
	payload.data.user.contributionsCollection.contributionCalendar.totalContributions += 1;

	assert.throws(
		() => parseContributionCalendar(payload, "Fahridanaa"),
		/does not match/,
	);
});

test("getContributionGrid lays out the real calendar in weekday rows", async () => {
	const calendar = parseContributionCalendar(
		await realContributionsPayload(),
		"Fahridanaa",
	);
	const grid = getContributionGrid(calendar.days);

	assert.equal(grid.columns, 53);
	assert.equal(grid.rows.length, 7);
	assert.ok(grid.rows.every((row) => row.length === grid.columns));
	assert.equal(grid.rows[0][0]?.date, "2025-12-14");
	assert.equal(grid.rows[3][52]?.date, "2026-12-16");
	assert.deepEqual(grid.rows.slice(4).map((row) => row[52]), [null, null, null]);
	assert.deepEqual(grid.months[0], { label: "Dec", column: 0, span: 2 });
	assert.deepEqual(grid.months.at(-1), { label: "Dec", column: 50, span: 3 });
	assert.equal(
		grid.months.reduce((total, month) => total + month.span, 0),
		grid.columns,
	);
});

test("summarizeContributions counts active days and the longest streak", async () => {
	const calendar = parseContributionCalendar(
		await realContributionsPayload(),
		"Fahridanaa",
	);

	assert.deepEqual(summarizeContributions(calendar.days), {
		activeDays: 112,
		longestStreak: 6,
	});
	assert.deepEqual(
		summarizeContributions([
			{ date: "2026-01-01", count: 0, level: 0 },
			{ date: "2026-01-02", count: 1, level: 1 },
			{ date: "2026-01-03", count: 2, level: 1 },
			{ date: "2026-01-04", count: 0, level: 0 },
			{ date: "2026-01-05", count: 3, level: 1 },
			{ date: "2026-01-06", count: 1, level: 1 },
		]),
		{ activeDays: 4, longestStreak: 2 },
	);
});

test("formatContributionModule reproduces the checked-in data file", async () => {
	const actual = await readFile(
		new URL("../src/data/contributions.ts", import.meta.url),
		"utf8",
	);
	assert.equal(formatContributionModule(CONTRIBUTION_CALENDAR), actual);
});
