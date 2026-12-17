# Home page

The home page is a single notebook sheet: a title-page hero with a name, role, intro, contact buttons, and profile links, then Experience, Projects (personal cards, open-source repositories, and a contribution graph), Art & Drawings, and Latest Notes. It is the first page a recruiter sees, so a broken hero or a missing CV link is a lost contact.

## Sub-features

- `home-hero` renders the name as the only h1, the role `Full-stack Developer`, and the intro paragraph with `Two roles` and the merged-PR jump link. The hero has no portrait or image.
- `home-contact` renders the `Email me` button to the mailto address, the `CV (PDF)` button to `/assets/cv.pdf`, and the email address link.
- `home-profiles` renders the `Profiles` navigation with the `GitHub` and `LinkedIn` links; both open in a new tab.
- `home-experience` renders one expandable disclosure per experience entry, open by default, each holding an h3 with the employer.
- `home-projects` renders every personal project card, the open-source repository rows with merged counts, the `All projects` link to `/projects/`, and the GitHub contributions graph.
- `home-art` renders the `Art & Drawings` section with up to five drawings.
- `home-notes` renders up to five latest note cards plus the `All Notes` card to `/blog/`.
- `home-sticky-tabs` keeps the bookmark bar at the top of the viewport while the page scrolls.

## How to get to it (user POV)

- Open `/` directly.
- Choose the `Fahridana.` brand tag in the bookmark bar from any page.

## Driving it with drive.mjs

Preconditions:

- `doctor.mjs` prints `doctor: healthy, drivable`.
- A session is open from `drive.mjs open`. The site has no stored mode or preference to reset.

- **Hero.** Navigate to `/`. Run `drive.mjs run --label home-hero` with `p.goto("http://127.0.0.1:4400/")` then `return await p.snapshot()`. The snapshot holds one `heading [level=1]`, the paragraph `Full-stack Developer`, and the intro paragraph linking to `#experience` and `#projects`. The hero holds no portrait or image; `p.evaluate(() => document.querySelectorAll("#hero img").length)` is `0`.
- **Contact links.** Read the same snapshot. The `Email me` link points at a `mailto:` address, the `CV (PDF)` link points at `/assets/cv.pdf` and its accessible name includes `(opens in a new tab)`, and the email address appears as a link. Confirm the target in the terminal with `curl -sI http://127.0.0.1:4400/assets/cv.pdf`. Expect `200` and `content-type: application/pdf`.
- **Profile links.** In the same snapshot, the `Profiles` navigation holds two links, `GitHub` and `LinkedIn`, each with `(opens in a new tab)` in its accessible name.
- **Experience.** The snapshot lists one expandable entry per experience entry (today two: `PT. Multi Spunindo Jaya` and `80&Company`) and an h3 with the employer inside each. Write both employer names down; that is the baseline for the next run.
- **Project preview.** The snapshot holds the `Projects` section with the personal project cards, the open-source repository rows, and the `All projects` link to `/projects/`. The personal card count follows the `personal` group in `src/content/projects/` (today 4); the repository rows follow `OPEN_SOURCE_REPOS` in `src/data/open-source.ts` (today 2). Do not count every `/projects/` link: the `Projects` bookmark and the `All projects` link also point at `/projects/`.
- **Contribution graph.** The same section holds a `GitHub contributions` region with a table of day cells and a link to the GitHub profile that opens in a new tab.
- **Open the index.** Click the `All projects` ref from the snapshot. The URL becomes `/projects/` and the h1 reads `Projects`.
- **Art preview.** The snapshot holds the `Art & Drawings` section with up to five figures. Today it shows five captioned drawings; the full list is on `/art/`.
- **Note preview.** The snapshot holds the `Latest Notes` section with up to five note cards and one `All Notes` card linking to `/blog/`.
- **Pinned bookmark bar.** Read `document.querySelector("a.bookmark-projects").getBoundingClientRect().top`, then scroll with `p.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }))`, then read `window.scrollY` and the same top in a second `p.evaluate`. `window.scrollY` is 1200 and the top keeps its first value. The bar is `position: sticky`, so the tabs stay reachable on a long page.
- **Proof.** Save the snapshot to `.verify/proofs/home-hero.snap.txt` and take `drive.mjs shot home-hero`. The image shows the name, role, contact buttons, profile links, and the top of Experience.

## Gotchas

- The h1 accessible name is `Fahri dana Ahmad Rayyansyah` because a span splits the first word. Match the level 1 heading or the text, never the exact full name.
- There is no work/personal mode and no stored preference. Every section on this page renders for every visitor; a missing section or note card is a real failure, not a hidden mode.
- The project shelf shows every personal project and the open-source repository rows, not every published project. University projects appear only on `/projects/`, so the home card count is lower than the project file count by design.
- The hero labels are `Email me`, `CV (PDF)`, `GitHub`, and `LinkedIn`; the new-tab links add `(opens in a new tab)` to their accessible names. Match those labels, including casing.
- The `CV (PDF)` link opens the full-stack PDF. Do not assert on the browser's PDF viewer; assert the link target and the file headers.
- The bookmark bar is hidden on project and blog detail pages, which pass `hideNavbar` to the layout. A missing bar there is by design.
- Home sections below the hero start at `opacity: 0` and reveal when scrolled into view. Scroll a lower section into view before taking its screenshot. The first home load in a tab session also plays an entry animation; append `?intro=0` to skip it.
- The page sets `scroll-behavior: smooth`. Use `behavior: "instant"` when scrolling in the sticky-bar check; a plain `window.scrollTo(0, 1200)` read synchronously still shows `0`.
- The CV layout itself is owned by `npm run cv:build` and `scripts/cv-check.mjs`. This page proves the link; the full-stack PDF is the artifact.
