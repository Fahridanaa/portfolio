export type ContributionLevel = 0 | 1 | 2 | 3 | 4;

export interface ContributionDay {
	date: string;
	count: number;
	level: ContributionLevel;
}

export interface ContributionCalendar {
	login: string;
	from: string;
	to: string;
	total: number;
	days: ContributionDay[];
}

export interface ContributionMonth {
	label: string;
	column: number;
	span: number;
}

export interface ContributionGrid {
	columns: number;
	months: ContributionMonth[];
	/** Seven weekday rows (Sunday first), each holding one slot per week. */
	rows: Array<Array<ContributionDay | null>>;
}

export interface ContributionSummary {
	activeDays: number;
	longestStreak: number;
}

const LEVELS: Record<string, ContributionLevel> = {
	NONE: 0,
	FIRST_QUARTILE: 1,
	SECOND_QUARTILE: 2,
	THIRD_QUARTILE: 3,
	FOURTH_QUARTILE: 4,
};

const MONTH_LABELS = [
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
];

function asRecord(value: unknown, path: string): Record<string, unknown> {
	if (typeof value !== "object" || value === null || Array.isArray(value)) {
		throw new Error(`Expected an object at ${path}.`);
	}
	return value as Record<string, unknown>;
}

function isIsoDate(value: string) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const [year, month, day] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year &&
		date.getUTCMonth() === month - 1 &&
		date.getUTCDate() === day
	);
}

export function contributionDate(date: string) {
	return new Date(`${date}T00:00:00Z`);
}

export function parseContributionCalendar(
	payload: unknown,
	login: string,
): ContributionCalendar {
	const response = asRecord(payload, "response");
	if (Array.isArray(response.errors) && response.errors.length > 0) {
		const messages = response.errors
			.map((error) => (typeof error === "object" && error && "message" in error ? String(error.message) : String(error)))
			.join("; ");
		throw new Error(`GitHub GraphQL returned errors: ${messages}`);
	}
	const data = asRecord(response.data, "data");
	const user = asRecord(data.user, "data.user");
	const collection = asRecord(
		user.contributionsCollection,
		"data.user.contributionsCollection",
	);
	const calendar = asRecord(
		collection.contributionCalendar,
		"data.user.contributionsCollection.contributionCalendar",
	);
	if (!Array.isArray(calendar.weeks)) {
		throw new Error("Contribution calendar is missing weeks.");
	}
	const total = calendar.totalContributions;
	if (typeof total !== "number" || !Number.isInteger(total) || total < 0) {
		throw new Error("Contribution calendar totalContributions is not a valid count.");
	}

	const days: ContributionDay[] = [];
	let previousDate = "";
	for (const weekValue of calendar.weeks) {
		const week = asRecord(weekValue, "week");
		if (!Array.isArray(week.contributionDays)) {
			throw new Error("Contribution week is missing contributionDays.");
		}
		for (const dayValue of week.contributionDays) {
			const day = asRecord(dayValue, "day");
			const date = day.date;
			if (typeof date !== "string" || !isIsoDate(date)) {
				throw new Error(`Invalid contribution date: ${String(date)}`);
			}
			if (previousDate && date <= previousDate) {
				throw new Error(`Contribution dates are not in order at ${date}.`);
			}
			const count = day.contributionCount;
			if (
				typeof count !== "number" ||
				!Number.isInteger(count) ||
				count < 0
			) {
				throw new Error(`Invalid contribution count on ${date}.`);
			}
			const rawLevel = day.contributionLevel;
			const level =
				typeof rawLevel === "string" && rawLevel in LEVELS
					? LEVELS[rawLevel]
					: undefined;
			if (level === undefined) {
				throw new Error(`Unknown contribution level on ${date}: ${String(rawLevel)}`);
			}
			days.push({ date, count, level });
			previousDate = date;
		}
	}
	if (days.length === 0) {
		throw new Error("Contribution calendar has no days.");
	}
	const counted = days.reduce((sum, day) => sum + day.count, 0);
	if (counted !== total) {
		throw new Error(
			`Contribution total ${total} does not match the ${counted} counted in its days.`,
		);
	}

	return {
		login,
		from: days[0].date,
		to: days[days.length - 1].date,
		total,
		days,
	};
}

export function getContributionGrid(days: ContributionDay[]): ContributionGrid {
	if (days.length === 0) {
		throw new Error("Cannot build a contribution grid without days.");
	}
	const startWeekday = contributionDate(days[0].date).getUTCDay();
	const slots = startWeekday + days.length;
	const columns = Math.ceil(slots / 7);
	const rows: ContributionGrid["rows"] = Array.from({ length: 7 }, () =>
		Array<ContributionDay | null>(columns).fill(null),
	);
	const monthStarts: Array<{ key: string; label: string; column: number }> = [];

	for (let index = 0; index < days.length; index++) {
		const day = days[index];
		const slot = startWeekday + index;
		rows[slot % 7][Math.floor(slot / 7)] = day;

		const key = day.date.slice(0, 7);
		if (monthStarts.at(-1)?.key === key) continue;
		const column = Math.floor(slot / 7);
		const label = MONTH_LABELS[Number(day.date.slice(5, 7)) - 1];
		if (monthStarts.length > 0 && monthStarts.at(-1)!.column === column) {
			// A partial month in the same week as the next month cannot get its own label.
			monthStarts[monthStarts.length - 1] = { key, label, column };
		} else {
			monthStarts.push({ key, label, column });
		}
	}

	const months = monthStarts.map((month, index) => ({
		label: month.label,
		column: month.column,
		span: (monthStarts[index + 1]?.column ?? columns) - month.column,
	}));

	return { columns, months, rows };
}

export function summarizeContributions(
	days: ContributionDay[],
): ContributionSummary {
	let activeDays = 0;
	let longestStreak = 0;
	let streak = 0;
	for (const day of days) {
		if (day.count > 0) {
			activeDays++;
			streak++;
			longestStreak = Math.max(longestStreak, streak);
		} else {
			streak = 0;
		}
	}
	return { activeDays, longestStreak };
}

export function formatContributionModule(
	calendar: ContributionCalendar,
): string {
	const lines = [
		'import type { ContributionCalendar } from "../utils/contributions";',
		"",
		"/**",
		` * GitHub contributions for ${calendar.login} over the trailing year.`,
		" * Generated by `npm run contributions:refresh`. Do not edit by hand.",
		" */",
		"export const CONTRIBUTION_CALENDAR: ContributionCalendar = {",
		`\tlogin: ${JSON.stringify(calendar.login)},`,
		`\tfrom: ${JSON.stringify(calendar.from)},`,
		`\tto: ${JSON.stringify(calendar.to)},`,
		`\ttotal: ${calendar.total},`,
		"\tdays: [",
		...calendar.days.map(
			(day) =>
				`\t\t{ date: ${JSON.stringify(day.date)}, count: ${day.count}, level: ${day.level} },`,
		),
		"\t],",
		"};",
		"",
	];
	return lines.join("\n");
}
