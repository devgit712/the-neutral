import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://the-neutral.davidodenniyi.workers.dev',
  integrations: [sitemap()],
});
