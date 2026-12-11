import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().default(''),
    category: z.string().default('World'),
    author: z.string().default('Staff Reporter'),
    image: z.string().optional(),
    imageAlt: z.string().optional(),
    imageCaption: z.string().optional(),
    imageCredit: z.string().optional(),
    imageDate: z.coerce.date().optional(),
    breaking: z.boolean().default(false),
    draft: z.boolean().default(false),
    source: z.string().optional(),
    sourceUrl: z.string().url().optional(),
    sources: z.array(z.object({ name: z.string(), url: z.string().url() })).default([]),
    license: z.string().optional(),
  }),
});

export const collections = { posts };
