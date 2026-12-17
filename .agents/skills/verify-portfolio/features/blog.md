# Blog

The blog index groups notes by year and offers tag filters. Each note opens a post with its date, read time, prose, a table of contents on desktop, tags, and links to older and newer notes. Tag pages reuse the year grouping.

## Sub-features

- `blog-index` renders the h1 `Blog Notes`, a `Filter notes by tag` navigation, one h2 per year, and one card per post with a date, a read time, a title, tags, and a description.
- `blog-post` renders the title as the h1, then the date, the read time, tags, the prose, and the `More notes` pager. Detail pages hide the site header and use `Blog navigation` tabs for `Back` to `/blog/` and `Home` to `/`.
- `blog-toc` renders a `Table of contents` navigation on desktop whose anchors jump to the post headings. It is hidden below `lg` (1024px).
- `blog-tags` renders a `Blog tags` list with the post's tags. On a post the tags link to tag pages; on index and home cards they are plain text.
- `blog-filter` renders the `Filter notes by tag` navigation with an `All notes` link and one link per tag with its count. Tag pages list the matching notes and add `noindex, follow` when fewer than two notes share the tag.
- `blog-entry` reaches a post from an index card, a home Latest Notes card, a tag page card, or the URL.

## How to get to it (user POV)

- Choose the `Notes` bookmark.
- Choose the `All Notes` card at the end of the home Latest Notes section.
- Choose any note card on the home page.
- Choose a tag in the `Filter notes by tag` navigation or a tag link on a post.
- Open `/blog/` or `/blog/<slug>/` directly. Some slugs are Indonesian; every built route ends with a slash.

## Driving it with drive.mjs

Preconditions:

- `doctor.mjs` prints `doctor: healthy, drivable`.
- A session is open from `drive.mjs open`. Use a desktop viewport for the table of contents check; the aside is hidden below `lg`.

- **Index.** Run `p.goto("http://127.0.0.1:4400/blog/")`, then `return await p.snapshot()`. The h1 reads `Blog Notes`, the year `2026` appears as an h2, and each card link carries a date and a read time.
- **Count.** Count links whose `/url` matches `/blog/<slug>/` and compare with `ls src/content/blog/*.mdx | wc -l`. The two numbers match (today 5). Do not count the `Notes` bookmark `/blog/`, the `All notes` filter link, or the `/blog/tags/...` filter links.
- **Post.** Read the ref for the `Mengapa React membuat arsitektur baru bernama Fiber?` card and click it. The h1 equals the card title, the URL is `/blog/mengapa-react-membuat-arsitektur-baru-bernama-fiber/`, and the snapshot holds `Blog navigation` with `Back` to `/blog/` and `Home` to `/`.
- **Table of contents.** The same snapshot holds a navigation named `Table of contents` with an anchor link such as `#referensi`. It is present at desktop width and hidden below `lg`.
- **Tags.** The same snapshot holds a list named `Blog tags` (not a navigation) with links `#reactv16` and `#learning` pointing at `/blog/tags/reactv16/` and `/blog/tags/learning/`.
- **Pager.** The same snapshot holds a `More notes` navigation with an `Older note` card; on the newest note there is no newer card.
- **Filter and tag page.** On the index snapshot, the `Filter notes by tag` navigation holds `All notes` and tag links with counts. Click the `#learning` tag link. The URL becomes `/blog/tags/learning/`, the h1 reads `Notes tagged #learning`, and the card count matches the count shown in the filter. A tag with one note, such as `#movies`, also carries `<meta name="robots" content="noindex, follow">`.
- **Proof.** Save the index snapshot to `.verify/proofs/blog-index.snap.txt`, take `drive.mjs shot blog-index`, then save the post snapshot and take `drive.mjs shot blog-post`.

## Gotchas

- Titles are not all English. Take the ref from the card; do not retype the title into a selector.
- Read time is computed at build, so it changes when a post body changes. Assert that it exists, not its value.
- The table of contents appears only when the post has headings, and the aside is hidden below `lg` (1024px). Assert it at desktop width or check its computed display.
- `Blog tags` is a list, not a navigation. On a post the tag names are links; on index and home cards they are plain text.
- A naive `/blog/` link count includes the `Notes` bookmark, the `All notes` filter link, and the `/blog/tags/...` filter links. Count only links whose `/url` matches `/blog/<slug>/`.
- The post body is styled by the prose plugin. A missing style is a CSS problem, not a content problem.
- Every built route ends with `/`. `/blog` and `/blog/just-do-it` return 404 in `astro preview`; use `/blog/` and `/blog/<slug>/`.
- Detail pages pass `hideNavbar`, so the bookmark bar is absent. Use the `Back` and `Home` tabs, the footer links, or the URL.
