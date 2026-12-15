import type { APIContext } from 'astro';
import { getPosts } from '../lib/posts';
import { SITE_NAME, SITE_TAGLINE } from '../config';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
export async function GET(context: APIContext) {
  const site = (context.site as URL).href.replace(/\/$/, '');
  const posts = (await getPosts()).slice(0, 30);
  const items = posts.map((p) => `<item><title>${esc(p.data.title)}</title><link>${site}/posts/${p.id}/</link><guid isPermaLink="true">${site}/posts/${p.id}/</guid><pubDate>${p.data.date.toUTCString()}</pubDate><category>${esc(p.data.category)}</category><description>${esc(p.data.description)}</description><author>${esc(p.data.author)}</author></item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(SITE_NAME)}</title><link>${site}/</link><description>${esc(SITE_TAGLINE)}</description><language>en</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}
