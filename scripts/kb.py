#!/usr/bin/env python3
"""NomNom project knowledge base. Disk is the brain.

  python3 scripts/kb.py q 'pathfinder AP'
  python3 scripts/kb.py add --id foo --title '...' --tags nomnom,rules --file path.md
  python3 scripts/kb.py fetch URL [--id ...] [--title ...] [--tags web,nomnom]
  python3 scripts/kb.py list
  python3 scripts/kb.py stats
  python3 scripts/kb.py seed
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen

ROOT = Path("/workspace")
KB = ROOT / "docs" / "nomnom" / "kb"
ART = KB / "articles"
INDEX = KB / "index.json"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_index() -> dict:
    if INDEX.is_file():
        return json.loads(INDEX.read_text())
    return {"schema": 1, "articles": []}


def save_index(idx: dict) -> None:
    KB.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps(idx, indent=2) + "\n")


def slug(s: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s.strip().lower()).strip("-")
    return s[:80] or "note"


def add(aid: str, title: str, tags: list[str], body: str, source: str = "", url: str = "") -> Path:
    ART.mkdir(parents=True, exist_ok=True)
    aid = slug(aid)
    path = ART / f"{aid}.md"
    head = [
        f"# {title}",
        "",
        f"- id: `{aid}`",
        f"- tags: {', '.join(tags)}",
        f"- source: {source or 'local'}",
        f"- url: {url or '—'}",
        f"- stored: {now()}",
        "",
        body.strip(),
        "",
    ]
    path.write_text("\n".join(head), encoding="utf-8")
    idx = load_index()
    rec = {
        "id": aid,
        "title": title,
        "tags": tags,
        "source": source,
        "url": url,
        "path": str(path.relative_to(ROOT)),
        "chars": len(body),
        "t": now(),
    }
    idx["articles"] = [a for a in idx["articles"] if a.get("id") != aid] + [rec]
    save_index(idx)
    return path


def read_article(rec: dict) -> str:
    p = ROOT / rec["path"]
    if p.is_file():
        return p.read_text(encoding="utf-8", errors="replace")
    return ""


def score(query: str, rec: dict, text: str) -> float:
    terms = [t for t in re.split(r"\W+", query.lower()) if t]
    if not terms:
        return 0.0
    blob = (rec.get("title", "") + " " + " ".join(rec.get("tags") or []) + " " + text).lower()
    s = 0.0
    for t in terms:
        s += blob.count(t)
        if t in (rec.get("title") or "").lower():
            s += 3
        if t in " ".join(rec.get("tags") or []).lower():
            s += 2
    return s / max(len(terms), 1)


def query(q: str, n: int = 8) -> list[tuple[float, dict, str]]:
    idx = load_index()
    hits = []
    for rec in idx.get("articles") or []:
        text = read_article(rec)
        sc = score(q, rec, text)
        if sc > 0:
            hits.append((sc, rec, text))
    hits.sort(key=lambda x: -x[0])
    return hits[:n]


def snippet(text: str, q: str, width: int = 280) -> str:
    terms = [t for t in re.split(r"\W+", q.lower()) if t]
    low = text.lower()
    found = [low.find(t) for t in terms if t in low]
    pos = min(found) if found else 0
    a = max(0, pos - 80)
    chunk = text[a : a + width].replace("\n", " ")
    return chunk.strip()


def html_to_text(raw: bytes) -> str:
    class T(HTMLParser):
        def __init__(self) -> None:
            super().__init__()
            self.parts: list[str] = []
            self.skip = 0

        def handle_starttag(self, tag, attrs):
            if tag in ("script", "style", "nav", "footer"):
                self.skip += 1

        def handle_endtag(self, tag):
            if tag in ("script", "style", "nav", "footer") and self.skip:
                self.skip -= 1
            if tag in ("p", "div", "h1", "h2", "h3", "li", "br"):
                self.parts.append("\n")

        def handle_data(self, data):
            if not self.skip:
                self.parts.append(data)

    p = T()
    p.feed(raw.decode("utf-8", "replace"))
    text = re.sub(r"[ \t]+", " ", "".join(p.parts))
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def fetch(url: str, aid: str | None, title: str | None, tags: list[str]) -> Path:
    req = Request(
        url,
        headers={"User-Agent": "NomNomKB/1 (project archive)"},
    )
    try:
        with urlopen(req, timeout=25) as r:
            raw = r.read(2_000_000)
            final = r.geturl()
    except urllib.error.HTTPError as e:
        print(f"FETCH FAIL {e.code} {url}", file=sys.stderr)
        raise
    text = html_to_text(raw)
    if len(text) < 80:
        raise RuntimeError(f"FETCH THIN {url} chars={len(text)}")
    host = urlparse(final).netloc.replace("www.", "")
    aid = slug(aid or f"web-{host}-{Path(urlparse(final).path).name or 'page'}")
    title = title or f"{host} {aid}"
    body = f"Fetched {now()}\nURL: {final}\n\n{text[:20000]}"
    if "web" not in tags:
        tags = ["web"] + tags
    raw_dir = KB / "web"
    raw_dir.mkdir(parents=True, exist_ok=True)
    (raw_dir / f"{aid}.txt").write_text(text[:50000], encoding="utf-8")
    return add(aid, title, tags, body, "fetch", final)


def seed() -> int:
    n = 0
    pairs = [
        ("game-law", "Printed game law (rulebook + owner)", ["nomnom", "rules", "kernel"], ROOT / "docs" / "nomnom" / "GAME_LAW.md"),
        ("owner-locks", "Owner plate locks JSON", ["nomnom", "cards", "owner"], ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json"),
        ("builder-law", "Builder law — no theater", ["process", "builder"], ROOT / "docs" / "nomnom" / "BUILDER.md"),
        ("input-index", "Chat input index", ["process", "chat"], ROOT / "docs" / "nomnom" / "INPUT_INDEX.md"),
        ("roster", "Agent roster — roles that run", ["agents", "process"], KB / "ROSTER.md"),
    ]
    for aid, title, tags, path in pairs:
        if path.is_file():
            add(aid, title, tags, path.read_text(encoding="utf-8", errors="replace"), path.name)
            n += 1
    return n


def cmd_q(q: str, n: int) -> int:
    hits = query(q, n)
    if not hits:
        print("KB MISS", q)
        print("SCOUT  web_search / kb.py fetch. Then store. Do not invent.")
        return 1
    for sc, rec, text in hits:
        print(f"{sc:5.1f}  {rec['id']:28}  {rec.get('title','')}")
        print(f"       tags={','.join(rec.get('tags') or [])}  {rec.get('url') or rec.get('source')}")
        print(f"       {snippet(text, q)}")
        print()
    return 0


def cmd_list() -> int:
    idx = load_index()
    arts = idx.get("articles") or []
    print(f"{len(arts)} articles")
    for a in arts:
        print(f"  {a['id']:32}  {','.join(a.get('tags') or []):28}  {a.get('title','')[:60]}")
    return 0


def cmd_stats() -> int:
    idx = load_index()
    arts = idx.get("articles") or []
    tags: dict[str, int] = {}
    chars = 0
    for a in arts:
        chars += int(a.get("chars") or 0)
        for t in a.get("tags") or []:
            tags[t] = tags.get(t, 0) + 1
    print(json.dumps({"articles": len(arts), "chars": chars, "tags": tags, "index": str(INDEX)}, indent=2))
    return 0


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    q = sub.add_parser("q")
    q.add_argument("query")
    q.add_argument("-n", type=int, default=8)
    a = sub.add_parser("add")
    a.add_argument("--id", required=True)
    a.add_argument("--title", required=True)
    a.add_argument("--tags", default="")
    a.add_argument("--file")
    a.add_argument("--body")
    a.add_argument("--url", default="")
    a.add_argument("--source", default="")
    f = sub.add_parser("fetch")
    f.add_argument("url")
    f.add_argument("--id")
    f.add_argument("--title")
    f.add_argument("--tags", default="web")
    sub.add_parser("list")
    sub.add_parser("stats")
    sub.add_parser("seed")
    args = p.parse_args(argv)
    if args.cmd == "q":
        return cmd_q(args.query, args.n)
    if args.cmd == "add":
        body = args.body or ""
        if args.file:
            body = Path(args.file).read_text(encoding="utf-8", errors="replace")
        if not body.strip():
            print("ASK  empty body")
            return 2
        tags = [t.strip() for t in args.tags.split(",") if t.strip()]
        path = add(args.id, args.title, tags, body, args.source, args.url)
        print("ADD", path)
        return 0
    if args.cmd == "fetch":
        tags = [t.strip() for t in args.tags.split(",") if t.strip()]
        try:
            path = fetch(args.url, args.id, args.title, tags)
        except Exception as e:
            print("FETCH FAIL", e)
            return 2
        print("FETCH", path)
        return 0
    if args.cmd == "list":
        return cmd_list()
    if args.cmd == "stats":
        return cmd_stats()
    n = seed()
    print("SEED indexed", n, "core docs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
