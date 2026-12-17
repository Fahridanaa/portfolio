// @ts-check
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from 'astro/config';
import mdx from "@astrojs/mdx";
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { collectBlogTags, isTagIndexable } from './src/utils/blog';
import { readSiteContent } from './src/utils/frontmatter.ts';
import { sitemapLastmods } from './src/utils/sitemap-lastmod.ts';
import { htmlOnlySpeculationRules } from './src/utils/speculation-rules.ts';

const contentDir = fileURLToPath(new URL('./src/content', import.meta.url));
const content = readSiteContent(contentDir);
const lastmods = sitemapLastmods(content);

const thinTagSlugs = new Set(
    collectBlogTags(content.blog)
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
            ctx.setProperty(node, 'rel', 'noopener noreferrer');
            ctx.appendChild(node, {
                type: 'element',
                tagName: 'span',
                properties: { className: ['sr-only'] },
                children: [{ type: 'text', value: '(opens in a new tab)' }],
            });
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
