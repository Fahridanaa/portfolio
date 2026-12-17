export function tagSlug(tag: string) {
	return tag.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-");
}
