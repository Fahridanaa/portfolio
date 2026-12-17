import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const assetPath = z.string().regex(/^\/assets\//, "must be a path under /assets/");

const projectCollection = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projects" }),
    schema: z.object({
        title: z.string(),
        type: z.string(),
        group: z.enum(["university", "personal", "open-source"]).default("personal"),
        repo: z.string().nullable().default(null),
        hasImage: z.boolean().default(true),
        date: z.coerce.date(),
        updated: z.coerce.date().optional(),
        description: z.string(),
        demo: z.url().nullable().default(null),
        sourceClient: z.url().nullable().default(null),
        sourceServer: z.url().nullable().default(null),
        stack: z.array(z.string()),
    }),
});

const experienceCollection = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/experiences" }),
    schema: z.object({
        company: z.string(),
        role: z.string(),
        type: z.string(),
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
        location: z.string(),
        isRemote: z.boolean(),
        bullets: z.array(z.string()),
        techStack: z.array(z.string()),
        logo: assetPath,
    }),
});

const blogCollection = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
    schema: ({ image }) =>
        z.object({
            title: z.string(),
            date: z.coerce.date(),
            updated: z.coerce.date().optional(),
            description: z.string(),
            tags: z.array(z.string()).default([]),
            banner: image().nullable().default(null),
            draft: z.boolean().default(false),
            lang: z.string().default("en"),
        }),
});

export const collections = {
    projects: projectCollection,
    experiences: experienceCollection,
    blog: blogCollection,
};
