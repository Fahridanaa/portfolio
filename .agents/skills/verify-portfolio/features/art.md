# Art

The art page shows drawings from outside work hours as a grid of captioned images. It is the smallest route and the easiest to break when the image pipeline or the asset folder changes.

## Sub-features

- `art-grid` renders one image per drawing, each with descriptive alt text from `ART_ALT` and a visible caption from the file name.
- `art-entry` reaches the page through the `Art` bookmark in the `Sections` navigation, or by URL.
- `art-active` marks the `Art` bookmark active on this route with `aria-current="page"`.

## How to get to it (user POV)

- Choose the `Art` bookmark.
- Open `/art/` directly; every built route ends with a slash.

## Driving it with drive.mjs

Preconditions:

- `doctor.mjs` prints `doctor: healthy, drivable`.
- A session is open from `drive.mjs open`.

- **Grid.** Run `p.goto("http://127.0.0.1:4400/art/")`, then `return await p.snapshot()`. The h1 reads `Art`. The snapshot holds five images with the captions `box`, `neko neko`, `planet`, `profile`, and `rusa`. Their alt texts are full descriptions from `ART_ALT` in `src/components/ui/ArtGrid.astro`, for example `Line drawing of a smiling cube with two round eyes.` for `box`; the caption is not the alt text.
- **Active bookmark.** The `Art` link in the `Sections` navigation carries the active state on this route. Verify `document.querySelector('nav[aria-label="Sections"] a[href="/art/"]').getAttribute("aria-current")` is `page` (the link also carries the `is-active` class), or read the URL and h1.
- **Proof.** Save the snapshot to `.verify/proofs/art-grid.snap.txt` and take `drive.mjs shot art-grid`.

## Gotchas

- Clicking a drawing does nothing. There is no lightbox, so do not wait for a dialog.
- Images are optimized by Astro at build time, so the src differs from the file name in `public/`. Assert the count, captions, and alt texts, not the src.
- The count follows the assets, so this page fails when a drawing is added and the expected list is not updated. Add a descriptive entry to `ART_ALT` in `src/components/ui/ArtGrid.astro` (a missing entry falls back to the file name with spaces) and update this file with the new caption.
- The grid on the home page caps at five drawings. This page is the full list, and today both are five.
- Every built route ends with `/`. `/art` returns 404 in `astro preview`; use `/art/`.
