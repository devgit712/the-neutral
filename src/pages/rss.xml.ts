import type { APIContext } from 'astro';
import { getPosts } from '../lib/posts';
import { SITE_NAME, SITE_TAGLINE } from '../config';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function GET(context: APIContext) {
  const site = (context.site as URL).href.replace(/\/$/, '');
  const posts = (await getPosts()).slice(0, 30);
  const items = posts
    .map(
      (p) => `<item><title>${esc(p.data.title)}</title><link>${site}/posts/${p.id}/</link><guid>${site}/posts/${p.id}/</guid><pubDate>${p.data.date.toUTCString()}</pubDate><category>${esc(p.data.category)}</category><description>${esc(p.data.description)}</description></item>`
    )
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(SITE_NAME)}</title><link>${site}/</link><description>${esc(SITE_TAGLINE)}</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
