export function formatBlogDate(date: Date) {
	return new Intl.DateTimeFormat("en", {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	}).format(date);
}

export function formatMonthYear(date: Date) {
	return new Intl.DateTimeFormat("en", {
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	}).format(date);
}
