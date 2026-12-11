# The Neutral — source audit and upgrade notes

Audit date: 11 December 2026

## What was present before the upgrade

- Astro 5 static-site project with a homepage, article pages, category pages, search, RSS, sitemap integration and basic site information pages.
- RSS collection through a Python script and a scheduled GitHub Actions workflow that opened editorial pull requests.
- Markdown content with source attribution and a draft flag.

## What has been improved

- Expanded the navigation and category system to include Africa, Politics and Opinion, in addition to the existing sections.
- Added article metadata fields for updated date, author role/profile, image alt text/caption/credit/date/dimensions, featured status, keywords, canonical URL and correction notes.
- Made draft status default to `true`. Drafts are excluded from public pages, search, RSS and sitemap generation.
- Added structured NewsArticle metadata, canonical URL support, social metadata and more complete RSS output.
- Added a paginated latest-news archive, a site favicon and a web manifest.
- Reworked About, Contact, Editorial Policy and Privacy pages; added Terms of Use.
- Corrected the malformed sitemap URL in `robots.txt`.
- Expanded RSS coverage with Africa, politics and entertainment feeds.
- Changed full-text-feed ingestion so it creates a short editorial brief rather than copying and publishing the full article. All generated stories require human editorial approval.
- Added a requirements file, project documentation and a Cloudflare Workers static-assets configuration.
- Retired two old setup/upgrade scripts that contained stale templates and could overwrite current project files.

## Current content state

There are 12 Markdown stories in the repository: 9 are drafts and 3 are marked for publication. The three published stories include material attributed to Global Voices under a stated Creative Commons licence. Review the source licence, image permissions, byline and attribution before republishing or changing those articles.

## Important items still requiring the site owner

1. Confirm that `https://the-neutral.davidodenniyi.workers.dev` is the final production address. If it is not, update `src/config.ts`, `astro.config.mjs` and `public/robots.txt` together.
2. Add a real, monitored editorial contact email in `src/config.ts`.
3. Confirm the Cloudflare account and Worker name, authenticate with Wrangler, and deploy using `npm run deploy:cloudflare`.
4. Enable GitHub Actions and protect the production branch. Require a human review before merging the news-ingestion pull request.
5. Confirm that the RSS feed URLs are still active and that their publishers' terms permit the planned use. Headlines and short summaries are research leads, not publishable copy.
6. Review all existing image rights and complete image alt text, captions and credits where required.
7. Review the privacy and terms pages against the actual hosting, analytics, newsletter and advertising services enabled on the live site. No analytics, advertising, newsletter or contact-form backend has been added.
8. Verify the site in Google Search Console and submit the sitemap at `/sitemap-index.xml` after deployment. A Google verification HTML file was already present in the original project and has been retained.

## Architecture boundary

This is a static Astro publication, not a database-backed CMS. It has no built-in administrator login, browser-based article editor, user accounts, comments, newsletter subscription backend or contact-form processor. Editorial changes are made through Markdown files and reviewed GitHub pull requests. Those dynamic features require additional services and should not be represented as working until connected and tested.

## Validation status

- Python source syntax: checked successfully.
- Node setup/upgrade helper syntax: checked successfully.
- JSON feed and package metadata: checked successfully.
- All 12 Markdown frontmatter blocks: parsed successfully.
- Feed configuration: checked for required fields and duplicate URLs.
- Full Astro production build: not completed in this environment. The available Node runtime is 22.16.0, below the locked dependency requirement of Node 22.22.1, and dependency installation could not finish because package downloads timed out. The included GitHub workflow installs Node 22.22.1 and runs `npm ci` plus `npm run build` before opening an editorial pull request.
