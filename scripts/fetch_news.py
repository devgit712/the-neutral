"""News desk bot.

1. Reads many news RSS feeds and groups headlines about the SAME story.
2. A story covered by several outlets is a "story brief" (marked BREAKING when
   covered by `breaking_sources` or more outlets). The brief lists the sources and
   facts; YOU write the article in your own words, set `draft: false` and merge.
3. The collector creates short internal research briefs only. It never republishes
   full feed articles or publishes a story automatically.

Every generated item stays hidden (`draft: true`) until an editor verifies,
rewrites and approves it.
"""
import hashlib
import html
import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

import feedparser

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / "feeds.json").read_text(encoding="utf-8"))
SEEN_FILE = ROOT / "data" / "seen.json"
POSTS = ROOT / "src" / "content" / "posts"
S = CONFIG.get("settings", {})

MAX_AGE = timedelta(hours=S.get("max_age_hours", 18))
MIN_SOURCES = S.get("min_sources", 2)
BREAKING_SOURCES = S.get("breaking_sources", 3)
MAX_BRIEFS = S.get("max_briefs", 8)

STOP = set(
    "the a an and or of to in on for with at by from as is are was were be been it its this that "
    "after over into amid says say said new will has have had not but their his her they you your "
    "more than about up out off who what when why how could would may can us uk live news".split()
)


def clean(text):
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def tokens(title):
    words = re.findall(r"[a-z0-9]+", title.lower().replace("'s", ""))
    return {w[:6] for w in words if len(w) > 2 and w not in STOP}


def same_story(a, b):
    denominator = min(len(a), len(b))
    if denominator == 0:
        return False
    inter = len(a & b)
    return inter >= 3 and inter / denominator >= 0.5


def entry_time(entry):
    t = entry.get("published_parsed") or entry.get("updated_parsed")
    if t:
        return datetime(*t[:6], tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def uid_of(link):
    return hashlib.sha1(link.encode()).hexdigest()


def slugify(title):
    return re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:60] or "story"


def q(value):
    return json.dumps(value, ensure_ascii=False)


def collect_news(seen, now):
    items = []
    for feed in CONFIG.get("news_feeds", []):
        try:
            parsed = feedparser.parse(feed["url"])
        except Exception as exc:  # keep going if one feed is down
            print("feed failed:", feed["url"], exc)
            continue
        for e in parsed.entries[:40]:
            link = e.get("link", "")
            title = clean(e.get("title", ""))
            if not link or not title:
                continue
            when = entry_time(e)
            uid = uid_of(link)
            if uid in seen or now - when > MAX_AGE:
                continue
            items.append(
                {
                    "source": feed["name"],
                    "category": feed.get("category", "World"),
                    "title": title,
                    "summary": clean(e.get("summary", ""))[:300],
                    "link": link,
                    "time": when,
                    "uid": uid,
                    "tok": tokens(title),
                }
            )
    return items


def cluster(items):
    groups = []
    for item in sorted(items, key=lambda i: i["time"], reverse=True):
        for g in groups:
            if any(same_story(item["tok"], m["tok"]) for m in g):
                g.append(item)
                break
        else:
            groups.append([item])
    return groups


def write_brief(group, now):
    group = sorted(group, key=lambda i: i["time"])
    outlets = []
    for i in group:
        if i["source"] not in [o["name"] for o in outlets]:
            outlets.append({"name": i["source"], "url": i["link"]})
    n = len(outlets)
    breaking = n >= BREAKING_SOURCES
    first = group[0]
    cats = [i["category"] for i in group]
    category = max(set(cats), key=cats.count)
    stamp = hashlib.sha1("".join(sorted(i["uid"] for i in group)).encode()).hexdigest()[:6]
    path = POSTS / f"{now:%Y-%m-%d}-{slugify(first['title'])}-{stamp}.md"

    lines = []
    for i in group:
        lines.append(f'- {i["source"]}: {i["title"]}\n  {i["link"]}\n  {i["summary"]}'.replace("--", "-"))
    facts = "\n".join(lines)
    body = (
        "<!--\n"
        f"STORY BRIEF: {n} outlets are reporting this story.\n"
        "HOW TO FINISH: write the article below in YOUR OWN WORDS (300-600 words). Check every fact\n"
        "against at least two of the sources. Do not copy sentences. Then delete this comment,\n"
        "fill in 'description' (one sentence), and change 'draft: true' to 'draft: false'.\n\n"
        f"{facts}\n"
        "-->\n\n"
        "Write your article here.\n"
    )
    front = (
        "---\n"
        f"title: {q(first['title'])}\n"
        f"date: {now:%Y-%m-%dT%H:%M:%SZ}\n"
        'description: ""\n'
        f"category: {q(category)}\n"
        'author: "Staff Reporter"\n'
        f"breaking: {str(breaking).lower()}\n"
        "draft: true\n"
        f"sources: {q(outlets)}\n"
        "---\n\n"
    )
    path.write_text(front + body, encoding="utf-8")
    return f"- {'[BREAKING] ' if breaking else ''}{first['title']} ({n} outlets)"


def collect_fulltext(seen, now):
    """Convert licensed-feed entries into short editorial briefs, never full-text reposts."""
    notes = []
    for feed in CONFIG.get("fulltext_feeds", []):
        try:
            parsed = feedparser.parse(feed["url"])
        except Exception as exc:
            print("feed failed:", feed["url"], exc)
            continue
        for entry in parsed.entries[:3]:
            link = entry.get("link", "")
            title = clean(entry.get("title", ""))
            uid = uid_of(link) if link else ""
            if not link or not title or uid in seen:
                continue
            summary = clean(entry.get("summary", ""))[:300]
            when = entry_time(entry)
            path = POSTS / f"{now:%Y-%m-%d}-{slugify(title)}-{uid[:6]}.md"
            front = (
                "---\n"
                f"title: {q(title)}\n"
                f"date: {when:%Y-%m-%dT%H:%M:%SZ}\n"
                f"description: {q(summary[:160])}\n"
                f"category: {q(feed.get('category', 'World'))}\n"
                'author: "The Neutral Editorial Team"\n'
                "breaking: false\n"
                "draft: true\n"
                f"source: {q(feed['name'])}\n"
                f"sourceUrl: {q(link)}\n"
                f"license: {q(feed.get('license', 'See original publisher terms'))}\n"
                "---\n\n"
            )
            body = (
                "<!-- INTERNAL EDITORIAL BRIEF. Verify the original report and any licence terms. -->\n\n"
                f"{summary}\n\n"
                f"Original report: [{feed['name']}]({link})\n\n"
                "Write an original, independently verified article here. Do not copy the source text.\n"
            )
            path.write_text(front + body, encoding="utf-8")
            seen.add(uid)
            notes.append(f"- [EDITORIAL REVIEW REQUIRED] {title} ({feed['name']})")
    return notes


def main():
    now = datetime.now(timezone.utc)
    seen = set(json.loads(SEEN_FILE.read_text())) if SEEN_FILE.exists() else set()
    POSTS.mkdir(parents=True, exist_ok=True)
    SEEN_FILE.parent.mkdir(parents=True, exist_ok=True)

    notes = []
    groups = [g for g in cluster(collect_news(seen, now)) if len({i["source"] for i in g}) >= MIN_SOURCES]
    groups.sort(key=lambda g: (len({i["source"] for i in g}), max(i["time"] for i in g)), reverse=True)
    for g in groups[:MAX_BRIEFS]:
        notes.append(write_brief(g, now))
        seen.update(i["uid"] for i in g)

    notes += collect_fulltext(seen, now)

    SEEN_FILE.write_text(json.dumps(sorted(seen)[-4000:], indent=1))
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"count={len(notes)}\n")
            f.write("body<<EOF\n" + ("\n".join(notes) or "No new stories.") + "\nEOF\n")
    print("\n".join(notes) or "No new stories.")


if __name__ == "__main__":
    main()
