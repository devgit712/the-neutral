import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// CHANGE THIS to your real address once Cloudflare gives you one
export default defineConfig({
  site: 'https://YOUR-SITE.pages.dev',
  integrations: [sitemap()],
});
