// setup-site.mjs  -  creates the whole news website in the current folder.
// Run:  node setup-site.mjs
// (add --skip-install to create files only, without running npm install)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { execSync } from 'node:child_process';

const skipInstall = process.argv.includes('--skip-install');

const FILES = {
  ".github/workflows/fetch-news.yml": "name: Fetch news\n\non:\n  schedule:\n    - cron: \"0 * * * *\"   # every hour\n  workflow_dispatch:       # lets you run it manually\n\npermissions:\n  contents: write\n  pull-requests: write\n\njobs:\n  fetch:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n\n      - uses: actions/setup-python@v5\n        with:\n          python-version: \"3.12\"\n\n      - run: pip install feedparser\n\n      - id: fetch\n        run: python scripts/fetch_news.py\n\n      - id: pr\n        if: steps.fetch.outputs.count != '0'\n        uses: peter-evans/create-pull-request@v7\n        with:\n          branch: news/incoming\n          title: \"Review: ${{ steps.fetch.outputs.count }} new articles\"\n          commit-message: \"Add ${{ steps.fetch.outputs.count }} fetched articles\"\n          body: |\n            Edit each post (add your own take), delete any you don't want, then merge to publish.\n\n            ${{ steps.fetch.outputs.body }}\n          add-paths: |\n            src/content/posts/**\n            data/seen.json\n\n      # Optional Telegram alert. Add secrets TELEGRAM_TOKEN and TELEGRAM_CHAT_ID.\n      - name: Telegram notify\n        if: steps.pr.outputs.pull-request-url != '' && env.TG_TOKEN != ''\n        env:\n          TG_TOKEN: ${{ secrets.TELEGRAM_TOKEN }}\n          TG_CHAT: ${{ secrets.TELEGRAM_CHAT_ID }}\n          PR_URL: ${{ steps.pr.outputs.pull-request-url }}\n        run: |\n          curl -s \"https://api.telegram.org/bot${TG_TOKEN}/sendMessage\" \\\n            -d chat_id=\"${TG_CHAT}\" \\\n            -d text=\"New articles to review: ${PR_URL}\"\n",
  ".gitignore": "node_modules/\ndist/\n.astro/\n.env\n",
  "astro.config.mjs": "import { defineConfig } from 'astro/config';\nimport sitemap from '@astrojs/sitemap';\n\n// CHANGE THIS to your real address once Cloudflare gives you one\nexport default defineConfig({\n  site: 'https://YOUR-SITE.pages.dev',\n  integrations: [sitemap()],\n});\n",
  "data/.gitkeep": "",
  "feeds.json": "[\n  { \"name\": \"BBC News\", \"url\": \"https://feeds.bbci.co.uk/news/rss.xml\" },\n  { \"name\": \"Al Jazeera\", \"url\": \"https://www.aljazeera.com/xml/rss/all.xml\" }\n]\n",
  "package.json": "{\n  \"name\": \"my-news\",\n  \"type\": \"module\",\n  \"version\": \"1.0.0\",\n  \"private\": true,\n  \"scripts\": {\n    \"dev\": \"astro dev\",\n    \"build\": \"astro build\",\n    \"preview\": \"astro preview\"\n  },\n  \"dependencies\": {\n    \"@astrojs/sitemap\": \"^3.2.0\",\n    \"astro\": \"^5.0.0\"\n  }\n}\n",
  "public/robots.txt": "User-agent: *\nAllow: /\n\nSitemap: https://YOUR-SITE.pages.dev/sitemap-index.xml\n",
  "scripts/fetch_news.py": "\"\"\"Fetch RSS feeds and write new items as markdown posts.\n\nEach run writes only NEW items (tracked in data/seen.json). The GitHub\nAction then opens a Pull Request, so nothing goes live until you merge it.\n\"\"\"\nimport hashlib\nimport html\nimport json\nimport os\nimport re\nfrom datetime import datetime, timezone\nfrom pathlib import Path\n\nimport feedparser\n\nROOT = Path(__file__).resolve().parent.parent\nFEEDS = ROOT / \"feeds.json\"\nSEEN = ROOT / \"data\" / \"seen.json\"\nPOSTS = ROOT / \"src\" / \"content\" / \"posts\"\n\nMAX_PER_FEED = 5       # newest items taken from each feed per run\nEXCERPT_CHARS = 300    # keep excerpts short (copyright + SEO)\n\n\ndef clean(text: str) -> str:\n    text = re.sub(r\"<[^>]+>\", \" \", text or \"\")\n    return re.sub(r\"\\s+\", \" \", html.unescape(text)).strip()\n\n\ndef slugify(title: str) -> str:\n    slug = re.sub(r\"[^a-z0-9]+\", \"-\", title.lower()).strip(\"-\")\n    return slug[:60] or \"post\"\n\n\ndef main() -> None:\n    feeds = json.loads(FEEDS.read_text())\n    seen = set(json.loads(SEEN.read_text())) if SEEN.exists() else set()\n    POSTS.mkdir(parents=True, exist_ok=True)\n    SEEN.parent.mkdir(parents=True, exist_ok=True)\n\n    new_items = []\n    for feed in feeds:\n        parsed = feedparser.parse(feed[\"url\"])\n        for entry in parsed.entries[:MAX_PER_FEED]:\n            link = entry.get(\"link\", \"\")\n            if not link:\n                continue\n            uid = hashlib.sha1(link.encode()).hexdigest()\n            if uid in seen:\n                continue\n\n            title = clean(entry.get(\"title\", \"Untitled\"))\n            excerpt = clean(entry.get(\"summary\", \"\"))[:EXCERPT_CHARS]\n            today = datetime.now(timezone.utc).strftime(\"%Y-%m-%d\")\n            path = POSTS / f\"{today}-{slugify(title)}-{uid[:6]}.md\"\n\n            # json.dumps gives safely quoted YAML strings\n            path.write_text(\n                \"---\\n\"\n                f\"title: {json.dumps(title)}\\n\"\n                f\"date: {today}\\n\"\n                f\"source: {json.dumps(feed['name'])}\\n\"\n                f\"sourceUrl: {json.dumps(link)}\\n\"\n                f\"description: {json.dumps(excerpt[:160])}\\n\"\n                \"---\\n\\n\"\n                f\"{excerpt}\\n\\n\"\n                \"**Our take:** <!-- ADD 2-3 ORIGINAL SENTENCES BEFORE MERGING -->\\n\\n\"\n                f\"Source: [{feed['name']}]({link})\\n\",\n                encoding=\"utf-8\",\n            )\n            seen.add(uid)\n            new_items.append(f\"- {title} ({feed['name']})\")\n\n    SEEN.write_text(json.dumps(sorted(seen), indent=1))\n\n    # Pass a summary to the GitHub Action\n    out = os.environ.get(\"GITHUB_OUTPUT\")\n    if out:\n        body = \"\\n\".join(new_items) or \"No new items.\"\n        with open(out, \"a\", encoding=\"utf-8\") as f:\n            f.write(f\"count={len(new_items)}\\n\")\n            f.write(f\"body<<EOF\\n{body}\\nEOF\\n\")\n    print(f\"{len(new_items)} new items\")\n\n\nif __name__ == \"__main__\":\n    main()\n",
  "src/content.config.ts": "import { defineCollection, z } from 'astro:content';\nimport { glob } from 'astro/loaders';\n\nconst posts = defineCollection({\n  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),\n  schema: z.object({\n    title: z.string(),\n    date: z.coerce.date(),\n    source: z.string(),\n    sourceUrl: z.string().url(),\n    description: z.string(),\n  }),\n});\n\nexport const collections = { posts };\n",
  "src/content/posts/2026-01-01-hello.md": "---\ntitle: 'Hello world'\ndate: 2026-01-01\nsource: 'Test'\nsourceUrl: 'https://example.com'\ndescription: 'First test post.'\n---\n\nThis is a test post. Delete this file once the bot has added real articles.\n",
  "src/layouts/Base.astro": "---\nconst { title, description = 'Latest news, summarised.' } = Astro.props;\nconst canonical = new URL(Astro.url.pathname, Astro.site);\n---\n<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"utf-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n    <title>{title} | My News</title>\n    <meta name=\"description\" content={description} />\n    <link rel=\"canonical\" href={canonical} />\n    <style>\n      body { font-family: system-ui, sans-serif; max-width: 720px; margin: 0 auto; padding: 1rem; line-height: 1.6; color: #1a1a1a; }\n      header, footer { padding: 0.75rem 0; border-bottom: 1px solid #ddd; }\n      footer { border-top: 1px solid #ddd; border-bottom: none; margin-top: 2rem; color: #666; font-size: 0.9rem; }\n      header a { margin-right: 0.75rem; font-weight: 600; text-decoration: none; }\n      li { margin-bottom: 0.75rem; }\n      a { color: #0a58ca; }\n    </style>\n  </head>\n  <body>\n    <header>\n      <a href=\"/\">My News</a>\n      <a href=\"/about/\">About</a>\n      <a href=\"/contact/\">Contact</a>\n      <a href=\"/privacy/\">Privacy</a>\n    </header>\n    <main><slot /></main>\n    <footer>&copy; My News</footer>\n  </body>\n</html>\n",
  "src/pages/about.astro": "---\nimport Base from '../layouts/Base.astro';\n---\n<Base title=\"About\" description=\"About this news site.\">\n  <h1>About us</h1>\n  <p>EDIT ME: who runs this site, what topics you cover, and how you choose, summarise and credit your sources.</p>\n</Base>\n",
  "src/pages/contact.astro": "---\nimport Base from '../layouts/Base.astro';\n---\n<Base title=\"Contact\" description=\"Contact this news site.\">\n  <h1>Contact</h1>\n  <p>EDIT ME: add your real email address, for example hello@yourdomain.com.</p>\n</Base>\n",
  "src/pages/index.astro": "---\nimport { getCollection } from 'astro:content';\nimport Base from '../layouts/Base.astro';\n\nconst posts = (await getCollection('posts')).sort(\n  (a, b) => b.data.date.valueOf() - a.data.date.valueOf()\n);\n---\n<Base title=\"Latest news\" description=\"Latest news summaries with links to the original sources.\">\n  <h1>Latest news</h1>\n  <ul>\n    {posts.map((p) => (\n      <li>\n        <a href={`/posts/${p.id}/`}>{p.data.title}</a><br />\n        <small>{p.data.date.toISOString().slice(0, 10)} &middot; {p.data.source}</small>\n      </li>\n    ))}\n  </ul>\n</Base>\n",
  "src/pages/posts/[...slug].astro": "---\nimport { getCollection, render } from 'astro:content';\nimport Base from '../../layouts/Base.astro';\n\nexport async function getStaticPaths() {\n  const posts = await getCollection('posts');\n  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));\n}\n\nconst { post } = Astro.props;\nconst { Content } = await render(post);\n---\n<Base title={post.data.title} description={post.data.description}>\n  <article>\n    <h1>{post.data.title}</h1>\n    <p><small>{post.data.date.toISOString().slice(0, 10)} &middot; Source: {post.data.source}</small></p>\n    <Content />\n  </article>\n</Base>\n",
  "src/pages/privacy.astro": "---\nimport Base from '../layouts/Base.astro';\n---\n<Base title=\"Privacy Policy\" description=\"Privacy policy of this news site.\">\n  <h1>Privacy Policy</h1>\n  <p>EDIT ME: explain what data you collect (for example analytics), whether you use cookies, and whether you show ads. Update this before applying for ads.</p>\n</Base>\n",
  "tsconfig.json": "{\n  \"extends\": \"astro/tsconfigs/strict\",\n  \"include\": [\".astro/types.d.ts\", \"**/*\"],\n  \"exclude\": [\"dist\"]\n}\n"
};

let created = 0, skipped = 0;
for (const [path, content] of Object.entries(FILES)) {
  if (existsSync(path)) {
    console.log('skipped (already exists): ' + path);
    skipped++;
    continue;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, 'utf8');
  console.log('created: ' + path);
  created++;
}
console.log('\n' + created + ' files created, ' + skipped + ' skipped.');

if (!existsSync('.git')) {
  try { execSync('git init -b main', { stdio: 'ignore' }); console.log('Git repository created.'); }
  catch { try { execSync('git init', { stdio: 'ignore' }); } catch {} }
}

if (!skipInstall) {
  console.log('\nInstalling packages (this can take a minute)...\n');
  execSync('npm install', { stdio: 'inherit' });
}

console.log(`
DONE. Next:
  1. npm run dev        -> open http://localhost:4321
  2. Edit src/pages/about, contact and privacy
  3. npm run build      -> must finish without errors
  4. Push to GitHub (guide Step 9), then deploy on Cloudflare Pages (Step 10)
`);
