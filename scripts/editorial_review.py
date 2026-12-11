import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
POSTS = ROOT / "src" / "content" / "posts"
REPORT = ROOT / "data" / "editorial-review.md"

PLACEHOLDERS = [
    "write your article here",
    "write an original",
    "editorial review required",
    "insert article",
    "lorem ipsum",
    "TODO",
]

def changed_files():
    result = subprocess.run(
        ["git", "status", "--porcelain", "--untracked-files=all", "--", "src/content/posts"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )

    files = []
    for line in result.stdout.splitlines():
        if len(line) > 3:
            path = ROOT / line[3:].strip().strip('"')
            if path.is_file() and path.suffix.lower() == ".md":
                files.append(path)

    return files


def parse_article(path):
    text = path.read_text(encoding="utf-8")
    match = re.match(r"\A---\s*\n(.*?)\n---\s*\n?(.*)\Z", text, re.S)

    if not match:
        return None, "", text

    frontmatter = match.group(1)
    body = match.group(2)

    metadata = {}

    for line in frontmatter.splitlines():
        field = re.match(r"^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$", line)
        if field:
            metadata[field.group(1)] = field.group(2).strip()

    return metadata, body, text


def urls_in(text):
    return re.findall(r"https?://[^\s\]\[\"'<>]+", text)


def valid_url(url):
    try:
        parsed = urlparse(url.rstrip(".,)"))
        return parsed.scheme in ("http", "https") and bool(parsed.netloc)
    except ValueError:
        return False


def review(path, existing_titles):
    metadata, body, full_text = parse_article(path)

    if metadata is None:
        return "REJECT", ["Missing or invalid YAML frontmatter"]

    title = metadata.get("title", "").strip().strip('"\'')
    description = metadata.get("description", "").strip().strip('"\'')
    is_draft = metadata.get("draft", "").lower() == "true"

    issues = []
    body_without_comments = re.sub(r"<!--.*?-->", " ", body, flags=re.S)
    words = re.findall(r"\b[\w'-]+\b", body_without_comments)
    word_count = len(words)

    is_brief = (
        "STORY BRIEF:" in full_text
        or "INTERNAL EDITORIAL BRIEF" in full_text
        or "Write your article here" in full_text
        or "Write an original" in full_text
    )

    if len(title) < 8:
        issues.append("Headline is missing or too short")

    if title.lower() in existing_titles:
        issues.append("Duplicate headline found in existing content")

    if not description or len(description) < 40:
        issues.append("Description is missing or insufficient")

    if not is_draft:
        issues.append("New article is not marked draft: true")

    if not urls_in(full_text):
        issues.append("No source URL found")

    for url in urls_in(full_text):
        if not valid_url(url):
            issues.append("Malformed source URL detected")
            break

    lowered = body_without_comments.lower()

    for placeholder in PLACEHOLDERS:
        if placeholder.lower() in lowered:
            issues.append("Unfinished editorial placeholder detected")
            break

    if is_brief:
        issues.append("Research brief: original article and fact-checking still required")
        return "FLAG", issues

    if word_count < 250:
        issues.append(f"Article is too short ({word_count} words; minimum 250)")

    if word_count > 900:
        issues.append(f"Article exceeds the initial 900-word review threshold ({word_count} words)")

    if not issues:
        return "PASS", ["Automated structural checks passed; human fact-checking and approval remain mandatory"]

    if any(
        issue in issues for issue in [
            "Headline is missing or too short",
            "Duplicate headline found in existing content",
            "No source URL found",
            "Malformed source URL detected",
            "Unfinished editorial placeholder detected",
        ]
    ):
        return "REJECT", issues

    return "FLAG", issues


def main():
    REPORT.parent.mkdir(parents=True, exist_ok=True)

    files = changed_files()

    if not files:
        REPORT.write_text(
            "# Automated Editorial Review\n\nNo new or modified article files were found.\n",
            encoding="utf-8",
        )
        print("No new articles to review.")
        return

    existing_titles = set()

    for path in POSTS.rglob("*.md"):
        if path not in files:
            metadata, _, _ = parse_article(path)
            if metadata:
                title = metadata.get("title", "").strip().strip('"\'').lower()
                if title:
                    existing_titles.add(title)

    results = []

    for path in files:
        status, issues = review(path, existing_titles)
        existing_titles.add(
            (parse_article(path)[0] or {}).get("title", "").strip().strip('"\'').lower()
        )

        results.append((path.name, status, issues))

    lines = [
        "# Automated Editorial Review",
        "",
        "Research briefs and completed articles are assessed separately.",
        "PASS does not constitute factual verification or publication approval.",
        "",
    ]

    for filename, status, issues in results:
        lines.extend([
            f"## {status}: {filename}",
            "",
        ])
        lines.extend(f"- {issue}" for issue in issues)
        lines.append("")

    lines.extend([
        "## Summary",
        "",
        f"- Files reviewed: {len(results)}",
        f"- PASS: {sum(s == 'PASS' for _, s, _ in results)}",
        f"- FLAG: {sum(s == 'FLAG' for _, s, _ in results)}",
        f"- REJECT: {sum(s == 'REJECT' for _, s, _ in results)}",
        "",
        "All articles require human editorial approval before publication.",
    ])

    REPORT.write_text("\n".join(lines), encoding="utf-8")

    print("\n".join(lines))


if __name__ == "__main__":
    main()
