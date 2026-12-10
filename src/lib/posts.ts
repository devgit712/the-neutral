import { getCollection } from 'astro:content';

// All published posts (drafts are hidden), newest first.
export async function getPosts() {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export function slugCategory(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

export function fmtDate(d: Date) {
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
