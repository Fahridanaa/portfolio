---
name: verify-portfolio
description: Drive the portfolio site (Astro static site published at fahridanaa.my.id) in a real browser and prove a change works. Use after changing pages, components, content, styles, navigation, or the CV asset, when a build passing is not evidence.
---

# Verify portfolio

The user touches a static Astro site. The home page is a notebook sheet with a title-page hero, experience cards, a personal project shelf with open-source repositories and a contribution graph, an art preview, and latest note cards. `/projects/` and `/blog/` list entries, each with a detail page, and `/art/` shows drawings. `/assets/cv.pdf` is the full-stack CV; the lane builds stay in the git-ignored `cv/.build/` and are not deployed. Everything is baked at build time, so the target is `dist/`, served by `astro preview`, not the dev server.

Requires Node 22.23.4 or newer, `npm install` already run, and `bb` on PATH for the browser steps.

All paths below are repo relative.

## Launch

```sh
node .agents/skills/verify-portfolio/scripts/serve.mjs start
```

- Builds with `npm run build` when `dist/` is missing or older than `src/`, `public/`, `astro.config.mjs`, or `package.json`. The build log is `.verify/build.log`.
- Spawns `node_modules/.bin/astro preview --port 4400 --host 127.0.0.1 --ignore-lock` detached, records its pid in `.verify/preview.pid`, logs to `.verify/preview.log`. `--ignore-lock` keeps Astro 7 from auto-backgrounding or writing its own lock file, so the recorded pid is the listener.
- Ready when it prints `serving http://127.0.0.1:4400`. It polls `/` for up to 30 seconds and fails loudly with the log path.
- A second `start` while healthy prints `already serving` and changes nothing.
- If port 4400 answers while no pid file exists, it refuses. That server is not ours. Stop it or set `VERIFY_PORT`.
- Override the port with `VERIFY_PORT=4401` on every command, including the browser URLs.

There is no database and no seed step. Content comes from `src/content/**` and the data files in `src/data/`, and is read at build time.

Teardown:

```sh
node .agents/skills/verify-portfolio/scripts/serve.mjs stop
node .agents/skills/verify-portfolio/scripts/serve.mjs status
```

`stop` sends SIGTERM to the recorded pid and SIGKILL only after two seconds. Never stop the server by process name. A dev server the user already runs on 4321 is not this server.

## Doctor

```sh
node .agents/skills/verify-portfolio/scripts/doctor.mjs
```

Read-only, exits 1 on any failure. It checks that the server answers, that eight routes return 200, that the removed `/cv` and lane PDF routes return 404, that the home title is `Fahridana Ahmad Rayyansyah — Full-stack Developer`, that `dist/` is not stale against the sources, and that the served `cv.pdf` is byte-identical to its `dist/` and `public/` copy. Run it first whenever a drive looks wrong. A stale `dist/` is the most common cause.

## Drive

The harness is DevBrowser through the BB browser-automation plugin. `drive.mjs` owns the volatile ids, so recipes never pass a session id by hand.

```sh
node .agents/skills/verify-portfolio/scripts/drive.mjs open
node .agents/skills/verify-portfolio/scripts/drive.mjs run --label home <<'JS'
const p = await browser.getPage("main");
await p.goto("http://127.0.0.1:4400/");
return await p.snapshot();
JS
node .agents/skills/verify-portfolio/scripts/drive.mjs shot home
node .agents/skills/verify-portfolio/scripts/drive.mjs close
```

- `open` reuses a live session from `.verify/session.json` and otherwise opens one desktop tab in the user's BB browser. That backend is the default because this host has no Chrome for the headless backend. Set `VERIFY_BACKEND=local` on a host with Chrome installed.
- `run` reads a DevBrowser script from stdin, executes it with a 90 second timeout, prints the returned text, and copies any `p.shot()` images into `.verify/proofs/`. Pass `--label` to name the artifacts.
- `shot <label>` captures the current viewport.
- `close` closes the session and deletes `.verify/session.json`. Closing is required: a desktop session holds a browser tab.
- The page API used here: `p.goto(url)`, `p.snapshot()`, `p.click("ref/e12")`, `p.evaluate(fn)`, `p.url()`, `p.shot({type:"jpeg",maxEdge:960,quality:70})`.
- Take a fresh snapshot before every click. Refs belong to one snapshot and change after any re-render.
- Return `JSON.stringify({...})` when a recipe needs a machine-checkable result.

## Evidence

- Artifacts go to `.verify/proofs/`. Name them `<feature-id>-<step>`. Redirect snapshot text to a file (`> .verify/proofs/projects-index.snap.txt`), and screenshots are written by `run` or `shot`.
- A proof has three parts: the action, the resulting state, and the side effect. Example: the card ref that was clicked, the URL and heading after it, and the count of cards on the index.
- A screenshot of the final screen is weak proof for behavior that lives in hidden state. Include the ARIA snapshot or a `p.evaluate` value.
- `dist/` is build output. Never edit it to make a check pass. Rebuild with `serve.mjs start` instead.

## Cleanup

```sh
node .agents/skills/verify-portfolio/scripts/drive.mjs close
node .agents/skills/verify-portfolio/scripts/serve.mjs stop
```

Both act only on the ids recorded in `.verify/`. Proofs under `.verify/proofs/` survive teardown, because `drive.mjs` copies them out of the browser's temporary directory before the session closes. `.verify/` is gitignored.

## Traps

- The h1 accessible name is `Fahri dana Ahmad Rayyansyah`, because a span splits the word. Assert the level 1 heading or the `/url`, not the exact name.
- Every built route ends with `/`. `astro preview` returns 404 for `/projects`, `/blog`, and `/art` without the trailing slash. Use `/projects/`, `/projects/<slug>/`, `/blog/`, `/blog/<slug>/`, and `/art/` in recipes and scripts.
- There is no work/personal site mode or stored preference. All home sections and all three section bookmarks (`Projects`, `Art`, `Notes`) render for every visitor; project and blog detail pages hide the header (`hideNavbar`), so use their `Back` and `Home` tabs or the footer links.
- Home sections below the hero reveal on scroll and start at `opacity: 0`. Scroll a lower section into view before screenshotting it. The first home load in a tab session also plays an entry animation; append `?intro=0` to skip it.
- The page sets `scroll-behavior: smooth`. For the sticky bar check, scroll with `window.scrollTo({ top: 1200, behavior: "instant" })` (or wait for the scroll to finish) before reading `window.scrollY` and the bar position; a plain `window.scrollTo(0, 1200)` read immediately still reports `0`.
- Content is baked at build time. An MDX edit without a rebuild changes nothing. Doctor catches it as `dist is current` failing.
- The CV PDF layout is owned by `npm run cv:build` and `scripts/cv-check.mjs`. This harness proves the served CV file is current, not that its spacing is right. The lane selection lives in `cv/resume.json`.

## Helpers

- `scripts/serve.mjs start | stop | status` builds when stale and serves `dist/` on 4400.
- `scripts/doctor.mjs` is the read-only health check.
- `scripts/drive.mjs open | run [--label name] | shot <label> | close` wraps the browser session.

Read [features/README.md](features/README.md) before driving. It holds the baseline state, the proof standards, and one file per feature.
