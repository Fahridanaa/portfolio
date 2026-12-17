# Projects

The projects index groups every published project as a paper scrap under Personal, Open source, and University sections. Each scrap opens a detail page with a description, date and type, a facts rail of links and stack, the write-up, and merged pull requests when the project has a `repo`. Detail pages hide the site header, so use their `Back` and `Home` tabs, the footer links, or the URL.

## Sub-features

- `projects-index` renders the h1 `Projects`, the project total, a `Project groups` navigation, one h2 group heading per group, and one card per published project with an h3 title, type, date, description, and stack chips.
- `project-detail` renders the title as the h1, the description under it, the date and type, a `Project facts` block with `links` and `stack`, and the MDX body with h2 headings.
- `project-pull-requests` adds an h2 `Merged pull requests` section with the upstream pull request list when the project frontmatter sets `repo` (Meiro and VeriWorkly today).
- `project-back` provides `Back` to `/projects/` and `Home` to `/` in the `Project navigation` tabs.
- `projects-count` keeps the card count equal to the number of files in `src/content/projects/`.

## How to get to it (user POV)

- Choose the `Projects` bookmark in the `Sections` navigation.
- Choose the `All projects` link in the home Projects section.
- Choose any card on `/projects/`.
- Open `/projects/<slug>/` directly; every built route ends with a slash.

## Driving it with drive.mjs

Preconditions:

- `doctor.mjs` prints `doctor: healthy, drivable`.
- A session is open from `drive.mjs open`.

- **Index.** Run `p.goto("http://127.0.0.1:4400/projects/")`, then `return await p.snapshot()`. The h1 reads `Projects`. Count card links whose `/url` matches `/projects/<slug>/` and compare with `ls src/content/projects/*.mdx | wc -l`. The two numbers match (today 11). Do not count the `Projects` bookmark, which points at `/projects/`. The snapshot also holds the group headings `Personal projects`, `Open source projects`, and `University projects`, each with its count, and cards carry a type, a date, a description, and stack chips.
- **Detail through a card.** Start from the index with `p.goto("http://127.0.0.1:4400/projects/")`, snapshot, read the ref on the line for the `HRIS` card link, then click it. The URL becomes `/projects/hris/`, the h1 reads `HRIS`, and the snapshot holds `Project navigation` with `Back` to `/projects/` and `Home` to `/`. The footer also carries `Site sections` links.
- **Links and stack.** In the same snapshot, the visible `Project facts` block holds a `links` paragraph with a `Client` link to `https://github.com/SukaMajuu/hris2`, and a `stack` paragraph with one list item per stack slug, such as `nextjs`, `typescript`, and `go`. Open-source projects label the source link `Repository`; projects with `sourceServer` add an `API` link (Komikrr and Leafolyze today). No project sets `demo` today, so assert `Demo` only when a project's frontmatter has one.
- **Merged pull requests.** Open `/projects/meiro/` and snapshot. The detail page has an h2 `Merged pull requests` and the merged pull request links for the repo. HRIS has no `repo`, so it has no merged pull request section.
- **Back path.** Click `Back`. The URL becomes `/projects/` and the index h1 returns.
- **Proof.** Save the index snapshot to `.verify/proofs/projects-index.snap.txt`, take `drive.mjs shot projects-index`, then save the detail snapshot and take `drive.mjs shot project-hris`.

## Gotchas

- MDX headings render as h2, so a detail page has one h1 and h2 sections. Do not wait for an h3. A project with `repo` adds another h2, `Merged pull requests`, after the body.
- The card accessible name is the whole card text, so match a title prefix and take the ref from the snapshot.
- A naive count of `href` values includes the absolute canonical URL `https://fahridanaa.my.id/projects/<slug>/` and the `Projects` bookmark to `/projects/`. Count only links whose `/url` matches `/projects/<slug>/`.
- Source links vary per project. Today every project has `sourceClient`; `sourceServer` adds `API` on Komikrr and Leafolyze; no project has a `demo` link. Assert per project, not across the index.
- The facts block is rendered twice in the DOM, once in the desktop rail and once above the body for mobile. Match the visible copy at your viewport; the ARIA snapshot shows only the visible one.
- Detail pages pass `hideNavbar`, so the bookmark bar is absent. Navigate out with `Back`, `Home`, the footer `Site sections` links, or the URL.
- Every built route ends with `/`. `/projects` and `/projects/hris` return 404 in `astro preview`; use `/projects/` and `/projects/hris/`.
