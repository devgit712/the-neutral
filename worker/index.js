// Editorial API. Public pages are served from ./dist; only /api/* reaches this code.
import { Buffer } from 'node:buffer';
import config from '../feeds.json';

const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });
const feeds = [...config.news_feeds, ...config.fulltext_feeds];

const clean = (s = '') => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, n) => clean(x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i'))?.[1]);

async function headlines(feed) {
  const res = await fetch(feed.url, { headers: { 'user-agent': 'TheNeutralDesk/1.0' } });
  if (!res.ok) throw new Error(`${feed.name} returned ${res.status}`);
  return (await res.text()).split(/<(?=(?:item|entry)[\s>])/).slice(1, 26).map((x) => ({
    title: tag(x, 'title'),
    link: tag(x, 'link') || clean(x.match(/<link[^>]*href="([^"]+)"/i)?.[1]),
    summary: (tag(x, 'description') || tag(x, 'summary')).slice(0, 280),
    time: Date.parse(tag(x, 'pubDate') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'dc:date')) || Date.now(),
    source: feed.name,
    category: feed.category,
  })).filter((i) => i.title && /^https?:\/\//.test(i.link));
}

async function github(env, path, content, message) {
  const url = `https://api.github.com/repos/${env.GITHUB_REPO}/contents/${path}`;
  const headers = { authorization: `Bearer ${env.GITHUB_TOKEN}`, 'user-agent': 'the-neutral', accept: 'application/vnd.github+json' };
  const old = await fetch(url, { headers });
  const sha = old.ok ? (await old.json()).sha : undefined;
  const res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify({ message, content, sha }) });
  if (!res.ok) throw new Error(`GitHub refused the file (${res.status}). Check GITHUB_TOKEN and GITHUB_REPO.`);
}

async function publish(env, p) {
  if (!p.title || p.title.trim().length < 8) throw new Error('Headline needs at least 8 characters.');
  if ((p.body || '').replace(/<[^>]*>/g, ' ').trim().length < 100) throw new Error('Write the article before publishing.');
  const date = p.date || new Date().toISOString();
  const slug = `${date.slice(0, 10)}-${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}-${p.id.slice(0, 6)}`;
  const images = [];
  const store = (data) => {
    const file = `${slug}-${images.length + 1}.jpg`;
    images.push([file, data.split(',')[1]]);
    return `/images/uploads/${file}`;
  };
  const body = p.body.replace(/data:image\/jpeg;base64,[A-Za-z0-9+/=]+/g, store);
  const front = {
    title: p.title.trim(), date, description: p.description || '', category: p.category,
    author: p.author || 'The Neutral Editorial Team', breaking: !!p.breaking, featured: !!p.featured, draft: false,
    ...(p.cover ? { image: store(p.cover), imageCaption: p.caption || '', imageCredit: p.credit || '' } : {}),
    sources: (p.sources || []).filter((s) => /^https?:\/\//.test(s.url)),
  };
  for (const [file, data] of images) await github(env, `public/images/uploads/${file}`, data, `Image: ${file}`);
  const md = `---\n${Object.entries(front).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${body}\n`;
  await github(env, `src/content/posts/${slug}.md`, Buffer.from(md).toString('base64'), `Publish: ${p.title}`);
  return { ...p, date };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (!env.EDITOR_PASSWORD || request.headers.get('authorization') !== `Bearer ${encodeURIComponent(env.EDITOR_PASSWORD)}`)
      return json({ error: 'Wrong password, or EDITOR_PASSWORD is not set.' }, 401);
    try {
      if (url.pathname === '/api/headlines') {
        const feed = feeds[Number(url.searchParams.get('feed'))];
        return json({ total: feeds.length, items: feed ? await headlines(feed) : [] });
      }
      await env.DB.prepare('CREATE TABLE IF NOT EXISTS stories (id TEXT PRIMARY KEY, status TEXT, updated INTEGER, data TEXT)').run();
      if (request.method === 'GET') {
        const { results } = await env.DB.prepare('SELECT data, status FROM stories ORDER BY updated DESC LIMIT 100').all();
        return json(results.map((r) => ({ ...JSON.parse(r.data), status: r.status })));
      }
      let story = await request.json();
      const action = url.pathname.split('/').pop();
      if (!['save', 'publish', 'reject'].includes(action)) return json({ error: 'Unknown action' }, 404);
      if (action === 'publish') story = await publish(env, story);
      const status = { save: 'draft', publish: 'published', reject: 'rejected' }[action];
      await env.DB.prepare('INSERT OR REPLACE INTO stories VALUES (?, ?, ?, ?)').bind(story.id, status, Date.now(), JSON.stringify(story)).run();
      return json({ ...story, status });
    } catch (e) {
      return json({ error: e.message }, 400);
    }
  },
};
