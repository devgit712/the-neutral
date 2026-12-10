"""Fetch RSS feeds and write new items as markdown posts.

Each run writes only NEW items (tracked in data/seen.json). The GitHub
Action then opens a Pull Request, so nothing goes live until you merge it.
"""
import hashlib
import html
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path

import feedparser

ROOT = Path(__file__).resolve().parent.parent
FEEDS = ROOT / "feeds.json"
SEEN = ROOT / "data" / "seen.json"
POSTS = ROOT / "src" / "content" / "posts"

MAX_PER_FEED = 5       # newest items taken from each feed per run
EXCERPT_CHARS = 300    # keep excerpts short (copyright + SEO)


def clean(text: str) -> str:
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def slugify(title: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug[:60] or "post"


def main() -> None:
    feeds = json.loads(FEEDS.read_text())
    seen = set(json.loads(SEEN.read_text())) if SEEN.exists() else set()
    POSTS.mkdir(parents=True, exist_ok=True)
    SEEN.parent.mkdir(parents=True, exist_ok=True)

    new_items = []
    for feed in feeds:
        parsed = feedparser.parse(feed["url"])
        for entry in parsed.entries[:MAX_PER_FEED]:
            link = entry.get("link", "")
            if not link:
                continue
            uid = hashlib.sha1(link.encode()).hexdigest()
            if uid in seen:
                continue

            title = clean(entry.get("title", "Untitled"))
            excerpt = clean(entry.get("summary", ""))[:EXCERPT_CHARS]
            today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
            path = POSTS / f"{today}-{slugify(title)}-{uid[:6]}.md"

            # json.dumps gives safely quoted YAML strings
            path.write_text(
                "---\n"
                f"title: {json.dumps(title)}\n"
                f"date: {today}\n"
                f"source: {json.dumps(feed['name'])}\n"
                f"sourceUrl: {json.dumps(link)}\n"
                f"description: {json.dumps(excerpt[:160])}\n"
                "---\n\n"
                f"{excerpt}\n\n"
                "**Our take:** <!-- ADD 2-3 ORIGINAL SENTENCES BEFORE MERGING -->\n\n"
                f"Source: [{feed['name']}]({link})\n",
                encoding="utf-8",
            )
            seen.add(uid)
            new_items.append(f"- {title} ({feed['name']})")

    SEEN.write_text(json.dumps(sorted(seen), indent=1))

    # Pass a summary to the GitHub Action
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        body = "\n".join(new_items) or "No new items."
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"count={len(new_items)}\n")
            f.write(f"body<<EOF\n{body}\nEOF\n")
    print(f"{len(new_items)} new items")


if __name__ == "__main__":
    main()
