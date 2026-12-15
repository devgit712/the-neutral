import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const httpsUrl = z.string().url().refine((value) => /^https?:\/\//i.test(value), 'URL must use HTTP or HTTPS');

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string().min(8),
    date: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    description: z.string().default(''),
    category: z.string().default('World'),
    author: z.string().default('The Neutral Editorial Team'),
    authorRole: z.string().optional(),
    authorUrl: httpsUrl.optional(),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    imageCaption: z.string().optional(),
    imageCredit: z.string().optional(),
    imageDate: z.coerce.date().optional(),
    imageWidth: z.number().int().positive().optional(),
    imageHeight: z.number().int().positive().optional(),
    breaking: z.boolean().default(false),
    draft: z.boolean().default(true),
    featured: z.boolean().default(false),
    source: z.string().optional(),
    sourceUrl: httpsUrl.optional(),
    sources: z.array(z.object({ name: z.string(), url: httpsUrl })).default([]),
    license: z.string().optional(),
    keywords: z.array(z.string()).default([]),
    canonicalUrl: httpsUrl.optional(),
    correction: z.string().optional(),
  }),
});

export const collections = { posts };
