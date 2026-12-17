import { test } from "node:test";
import assert from "node:assert/strict";
import { groupBlogEntriesByYear } from "../src/utils/blog.ts";
import { formatBlogDate, formatMonthYear } from "../src/utils/date.ts";

test("date formatters keep UTC dates under a negative-offset timezone", () => {
	const originalTz = process.env.TZ;
	process.env.TZ = "America/Los_Angeles";
	try {
		assert.equal(formatBlogDate(new Date("2026-06-08")), "Jun 8, 2026");
		assert.equal(formatBlogDate(new Date("2026-01-01")), "Jan 1, 2026");
		assert.equal(formatMonthYear(new Date("2026-01-01")), "Jan 2026");

		const entries = [
			{ data: { date: new Date("2026-01-01") } },
			{ data: { date: new Date("2025-12-31") } },
		] as unknown as Parameters<typeof groupBlogEntriesByYear>[0];
		const groups = groupBlogEntriesByYear(entries);
		assert.deepEqual(
			groups.map((group) => [group.year, group.entries.length]),
			[
				[2026, 1],
				[2025, 1],
			],
		);
	} finally {
		if (originalTz === undefined) delete process.env.TZ;
		else process.env.TZ = originalTz;
	}
});
