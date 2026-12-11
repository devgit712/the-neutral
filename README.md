# The Neutral

Astro 5 static news publication with RSS ingestion, source-linked editorial briefs, article pages, category archives, search, RSS output and sitemap generation.

## Requirements

- Node.js 22.22.1 or newer (the locked sitemap dependency requires this minimum)
- npm
- Python 3.10+ for RSS ingestion

## Local development

```bash
npm ci
npm run dev
```

Open the local URL printed by Astro (normally `http://localhost:4321`).

## Production build

```bash
npm run build
npm run preview
```

The static site is generated in `dist/`. A Cloudflare Workers static-assets configuration is included in `wrangler.jsonc`, matching the existing `workers.dev` hostname configuration. To deploy from a machine with Cloudflare access:

```bash
npx wrangler@latest login
npm run deploy:cloudflare
```

The first deployment may need the Worker name or account subdomain adjusted to match your Cloudflare account. The configured canonical site URL is in `src/config.ts` and `astro.config.mjs`; update both if the production domain changes. `public/robots.txt` must use the same domain.

## Editorial workflow

1. The scheduled GitHub Actions workflow reads `feeds.json`.
2. Matching coverage is grouped into internal Markdown research briefs.
3. A pull request is opened for editorial review.
4. An editor checks the source links and facts, writes an original article, adds a concise description, checks image rights and credits, and reviews the finished page.
5. Keep `draft: true` until final editorial approval. Change it to `draft: false` only when the article is approved and ready to publish.
6. Merge the approved change to deploy it through the configured hosting integration.

The collector does not publish automatically and does not copy full article text from feeds. Feed headlines and short summaries are research leads, not substitutes for checking the linked reporting. GitHub scheduled workflows can be delayed, and the workflow requires Actions to be enabled in the repository.

## Before launch

- Confirm the production domain in `src/config.ts`, `astro.config.mjs` and `public/robots.txt`.
- Add a monitored editorial contact address as `CONTACT_EMAIL` in `src/config.ts`.
- Verify ownership in Google Search Console and submit `/sitemap-index.xml`.
- Review the privacy and terms pages against the actual hosting, analytics, newsletter and advertising services you enable.
- Add only images you own, have permission to use, or can use under a valid licence; complete image alt text, caption and credit fields.
- Enable GitHub Actions and confirm the scheduled workflow runs successfully.
- Protect the production branch and require human review before merging news pull requests.

## Content fields

Each Markdown post supports: `title`, `date`, `updatedDate`, `description`, `category`, `author`, `authorRole`, `authorUrl`, `image`, `imageAlt`, `imageCaption`, `imageCredit`, `imageDate`, `imageWidth`, `imageHeight`, `breaking`, `draft`, `featured`, `sources`, `source`, `sourceUrl`, `license`, `keywords`, `canonicalUrl` and `correction`.

All `draft: true` posts are excluded from public pages, search, RSS and sitemap generation.
