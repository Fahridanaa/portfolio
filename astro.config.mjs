// @ts-check
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { defineConfig } from 'astro/config';
import mdx from "@astrojs/mdx";
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { collectBlogTags, isTagIndexable } from './src/utils/blog';
import { sitemapLastmods } from './src/utils/sitemap-lastmod.ts';

const lastmods = sitemapLastmods(
    fileURLToPath(new URL('./src/content', import.meta.url))
);

const blogDir = fileURLToPath(new URL('./src/content/blog/', import.meta.url));

/** Reads the public blog tags without starting Astro's content layer. */
function readPublicBlogTagCounts() {
    const entries = [];
    for (const name of readdirSync(blogDir, { recursive: true, encoding: 'utf8' })) {
        if (!/\.(md|mdx)$/.test(name)) continue;
        const source = readFileSync(join(blogDir, name), 'utf8');
        const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
        if (!frontmatter) continue;
        const data = parseYaml(frontmatter[1]) ?? {};
        if (data.draft === true) continue;
        entries.push({
            data: { tags: Array.isArray(data.tags) ? data.tags : [] },
        });
    }
    return collectBlogTags(entries);
}

const thinTagSlugs = new Set(
    readPublicBlogTagCounts()
        .filter((tag) => !isTagIndexable(tag.count))
        .map((tag) => tag.slug),
);

const tagPagePattern = /^\/blog\/tags\/([^/]+)\/?$/;

/** @param {string} page */
function isThinTagPage(page) {
    const match = tagPagePattern.exec(new URL(page).pathname);
    if (!match) return false;
    return thinTagSlugs.has(decodeURIComponent(match[1]));
}

/** Opens markdown links in a new tab, leaving in-page anchors alone. */
const newTabLinks = {
    name: 'new-tab-links',
    element: {
        filter: ['a'],
        /**
         * @param {import('hast').Element} node
         * @param {import('satteri').HastVisitorContext} ctx
         */
        visit(node, ctx) {
            const href = node.properties?.href;
            if (typeof href !== 'string' || !href || href.startsWith('#')) return;
            ctx.setProperty(node, 'target', '_blank');
            ctx.setProperty(node, 'rel', 'noopener');
        },
    },
};

/** Wraps tables so wide content scrolls inside the reading measure. */
const wrapTables = {
    name: 'wrap-tables',
    element: {
        filter: ['table'],
        /**
         * @param {import('hast').Element} node
         * @param {import('satteri').HastVisitorContext} ctx
         */
        visit(node, ctx) {
            ctx.wrapNode(node, {
                type: 'element',
                tagName: 'div',
                properties: { className: ['table-scroll'], tabIndex: 0 },
                children: [],
            });
        },
    },
};

/** Adds the outer container that shows the narrow-width scroll hint. */
const wrapTableScrolls = {
    name: 'wrap-table-scrolls',
    element: {
        filter: ['div'],
        /**
         * @param {import('hast').Element} node
         * @param {import('satteri').HastVisitorContext} ctx
         */
        visit(node, ctx) {
            const classes = node.properties?.className;
            if (!Array.isArray(classes) || !classes.includes('table-scroll')) return;
            ctx.wrapNode(node, {
                type: 'element',
                tagName: 'div',
                properties: { className: ['table-scroll-wrap'] },
                children: [],
            });
        },
    },
};

// The home head scripts are inlined as classic scripts so they run before
// first paint without a request. Their exact content is hashed for the CSP.
const inlineHeadScriptHashes = [
    "src/scripts/entry-intro.js",
    "src/scripts/scroll-reveal.js",
].map((file) => {
    const digest = createHash("sha256")
        .update(readFileSync(new URL(`./${file}`, import.meta.url)))
        .digest("base64");
    return /** @type {`sha256-${string}`} */ (`sha256-${digest}`);
});

const PREFETCH_SELECTOR =
    'a[data-astro-prefetch]:not([data-astro-prefetch="false"]):not([target="_blank"])[href^="/"]:not([href$=".pdf"])';

/** Narrows Astro's static speculation rules to opted-in HTML links. */
const htmlOnlySpeculationRules = {
    name: 'html-only-speculation-rules',
    hooks: {
        /**
         * @param {{ dir: URL, logger: import('astro').AstroIntegrationLogger }} options
         */
        'astro:build:done': async ({ dir, logger }) => {
            const content = JSON.stringify({
                prerender: [{
                    source: 'document',
                    where: { selector_matches: PREFETCH_SELECTOR },
                    eagerness: 'moderate',
                }],
                prefetch: [{
                    source: 'document',
                    where: { selector_matches: PREFETCH_SELECTOR },
                    eagerness: 'moderate',
                }],
            });
            /**
             * @param {string} value
             */
            const digest = (value) =>
                `sha256-${createHash('sha256').update(value).digest('base64')}`;
            const root = fileURLToPath(dir);
            const files = (await readdir(root, { recursive: true })).filter((file) =>
                file.endsWith('.html')
            );
            let found = 0;
            let updated = 0;
            for (const file of files) {
                const path = join(root, file);
                const html = await readFile(path, 'utf8');
                const match = html.match(/<script type="speculationrules">([^<]*)<\/script>/);
                if (!match) continue;
                found++;
                if (match[1] === content) continue;
                const oldHash = digest(match[1]);
                if (!html.includes(oldHash)) {
                    throw new Error(`CSP hash for speculation rules is missing in ${file}`);
                }
                const nextHtml = html
                    .replace(match[0], `<script type="speculationrules">${content}</script>`)
                    .replaceAll(oldHash, digest(content));
                await writeFile(path, nextHtml);
                updated++;
            }
            if (found === 0) {
                throw new Error('No speculation rules script found in built HTML');
            }
            if (updated > 0) {
                logger.info(`Restricted speculation rules in ${updated} HTML files`);
            }
        },
    },
};

// https://astro.build/config
export default defineConfig({
    site: 'https://fahridanaa.my.id',
    trailingSlash: 'always',
    integrations: [
        mdx(),
        sitemap({
            filter: (page) => !isThinTagPage(page),
            serialize(item) {
                const lastmod = lastmods.get(new URL(item.url).pathname);
                return lastmod ? { ...item, lastmod: lastmod.toISOString() } : item;
            },
        }),
        htmlOnlySpeculationRules,
    ],
    markdown: {
        processor: satteri({
            hastPlugins: [newTabLinks, wrapTables, wrapTableScrolls],
        }),
    },
    prefetch: {
        prefetchAll: false,
        defaultStrategy: 'tap',
    },
    experimental: {
        // Chrome prerenders the document behind an opted-in link on intent, so
        // the click lands on a page that is already built.
        clientPrerender: true,
    },
    vite: {
        plugins: [tailwindcss()],
    },
    security: {
        csp: {
            directives: [
                "default-src 'self'",
                "base-uri 'self'",
                "object-src 'none'",
                "form-action 'self'",
                // Decoration is painted with inline SVG data URIs, which no
                // other directive covers, so img-src must name data:.
                "img-src 'self' data:",
            ],
            // Cloudflare injects its Web Analytics beacon from this host. The
            // path carries a version stamp, so allow the host, not one file.
            // JavaScript Detections is different: it injects an inline script
            // with per-request values no build-time hash can match, and its
            // nonce support applies only to CSP response headers, not meta.
            // Keep JavaScript Detections off in Cloudflare instead.
            scriptDirective: {
                resources: ["'self'", "https://static.cloudflareinsights.com"],
                hashes: inlineHeadScriptHashes,
            },
            // Shiki emits inline style attributes; allow them only on
            // style-src-attr, keeping style-src at 'self' + hashes.
            styleDirective: {
                resources: [{ resource: "'unsafe-inline'", kind: "attribute" }],
            },
        },
    },
});
