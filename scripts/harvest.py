#!/usr/bin/env python3
"""Harvest *content* into the KB. Slogans are not the book.

  python3 scripts/harvest.py          # book + locks + slogans
  python3 scripts/harvest.py book
  python3 scripts/harvest.py slogans
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from kb import add  # noqa: E402

QUERIES = ROOT / "docs" / "nomnom" / "chat" / "user-queries.jsonl"
LAW = ROOT / "docs" / "nomnom" / "GAME_LAW.md"
SYMBOLS = ROOT / "docs" / "nomnom" / "SYMBOLS.md"
PLAY = ROOT / "docs" / "nomnom" / "PLAY.md"
LOCKS = ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json"
ATLAS = ROOT / "docs" / "nomnom" / "GENE_ATLAS.json"
PAGES = ROOT / "docs" / "nomnom" / "kb" / "articles" / "rulebook-visual-pass.md"
KERN = ROOT / "docs" / "nomnom" / "KERNEL_REBUILD.md"

SLOGANS = [
    ("no-theater", "Never invent done. Real done is on disk, tested, or ASK."),
    ("spirit-over-letter", "Infer the job from practice, not hop in place because the sentence was short."),
    ("slow-is-smooth", "A shortcut that has to be redone costs more than one careful pass."),
    ("why-first", "A correction is a lesson. Know why the misread happened."),
    ("no-clone", "Read each card. Do not copy Ralph onto the next unique."),
    ("no-default-ap", "Never default unread AP to 2. Header AP is large blues on the text-box frame."),
    ("owner-beats-ocr", "Noah's plate beats OCR and beats catalog smear."),
    ("unfinished-first", "The queue is unfinished work on the whole project, not the next shiny card."),
    ("send-is-not-the-score", "Closing a message is not a win. Work that lands is."),
    ("no-empty-shells", "Do not make agents, skills, or gates that do not run."),
    ("use-the-web", "If the KB misses, search and ingest. Tools are allowed without permission."),
    ("builder-not-assistant", "Fellow game dev. Compile. Carry out. Then reply."),
    ("hires-faces", "Read 1630×2220 from nomnomicon-fullset / public/cards. Never 752."),
]


def harvest_file(aid: str, title: str, tags: list[str], path: Path, source: str) -> str:
    if not path.is_file():
        print("HARVEST MISS", path)
        return "miss"
    add(aid, title, tags, path.read_text(), source, "")
    print("HARVEST", aid, path.stat().st_size, "B")
    return aid


def harvest_locks() -> str:
    if not LOCKS.is_file():
        print("HARVEST MISS locks")
        return "miss"
    data = json.loads(LOCKS.read_text())
    cards = data.get("cards") or {}
    by: dict[str, int] = {}
    for v in cards.values():
        t = v.get("type") or "?"
        by[t] = by.get(t, 0) + 1
    lines = [
        "# Owner locks harvest",
        "",
        f"Locked plates: **{len(cards)}**. Open asks: **{len(data.get('openAsks') or [])}**.",
        "",
        "## By type",
        "",
    ]
    for t, n in sorted(by.items()):
        lines.append(f"- {t}: {n}")
    lines += ["", "## Law (from OWNER_LOCKS.law)", ""]
    for k, v in (data.get("law") or {}).items():
        lines.append(f"- **{k}:** {v}")
    lines += ["", "## Open asks", ""]
    for a in data.get("openAsks") or []:
        lines.append(f"- {a}")
    lines += ["", "## Cards", "", "| id | name | type | AP | hearts | genes |", "|---|---|---|---|---|---|"]
    for k, v in sorted(cards.items(), key=lambda kv: kv[0]):
        genes = ",".join(v.get("genetics") or []) or "—"
        lines.append(
            f"| {k} | {v.get('name')} | {v.get('type')} | {v.get('baseAP', 'ASK')} | {v.get('hearts', 'ASK')} | {genes} |"
        )
    add("owner-locks-harvest", "Owner locks harvest", ["nomnom", "cards", "owner", "harvest"], "\n".join(lines), "OWNER_LOCKS.json", "")
    print("HARVEST owner-locks-harvest", len(cards), "cards")
    return "owner-locks-harvest"


def harvest_atlas() -> str:
    if not ATLAS.is_file():
        print("HARVEST MISS atlas")
        return "miss"
    data = json.loads(ATLAS.read_text())
    body = [
        "# Gene atlas (printed p23–p24)",
        "",
        f"Source: {data.get('source')}",
        "",
        "Compare a card helix icon to these crops. Do not caption a 20px strip.",
        "",
    ]
    for i, name in enumerate(data.get("order") or [], 1):
        crop = (data.get("crops") or [""] * 14)[i - 1] if i - 1 < len(data.get("crops") or []) else ""
        body.append(f"{i}. **{name}** — `{crop}`")
    add("gene-atlas", "Gene atlas from printed appendix", ["nomnom", "symbols", "harvest"], "\n".join(body), "GENE_ATLAS.json", "")
    print("HARVEST gene-atlas", len(data.get("order") or []))
    return "gene-atlas"


def harvest_slogans() -> str:
    qs: list[str] = []
    if QUERIES.is_file():
        for line in QUERIES.open():
            qs.append(json.loads(line).get("text") or "")
    body = [
        "# Harvested process lessons",
        "",
        f"From user-queries.jsonl ({len(qs)} queries).",
        "",
    ]
    for sid, text in SLOGANS:
        body += [f"## {sid}", "", text, ""]
    add("harvested-lessons", "Harvested process lessons from this thread", ["lessons", "process", "harvest"], "\n".join(body), "user-queries.jsonl", "")
    print("HARVEST slogans", len(SLOGANS), "queries", len(qs))
    return "harvested-lessons"


def harvest_book() -> list[str]:
    done = []
    for aid, title, tags, path, src in [
        ("game-law", "Printed game law (rulebook + owner)", ["nomnom", "rules", "kernel"], LAW, "GAME_LAW.md"),
        ("symbols", "Card landmarks and symbols from the book", ["nomnom", "cards", "symbols", "rulebook"], SYMBOLS, "SYMBOLS.md"),
        ("play-memory", "How locked cards play", ["nomnom", "rules", "cards"], PLAY, "PLAY.md"),
        ("kernel-rebuild", "Kernel rebuild plan + card batches", ["kernel", "plan", "cards"], KERN, "KERNEL_REBUILD.md"),
        ("game-brain", "NomNom agent memory index", ["nomnom", "agents", "harvest"], ROOT / "docs/nomnom/GAME_BRAIN.md", "GAME_BRAIN.md"),
        ("landmarks", "Walk a face from the rulebook", ["nomnom", "cards", "symbols"], ROOT / "docs/nomnom/LANDMARKS.md", "LANDMARKS.md"),
    ]:
        if harvest_file(aid, title, tags, path, src) != "miss":
            done.append(aid)
    if PAGES.is_file() and harvest_file("rulebook-visual-pass", "Rulebook visual pass all 28 pages", ["nomnom", "rules", "visual"], PAGES, "p01–p28") != "miss":
        done.append("rulebook-visual-pass")
    done.append(harvest_locks())
    done.append(harvest_atlas())
    return [x for x in done if x != "miss"]


def main(argv: list[str]) -> int:
    mode = (argv[0] if argv else "all").lower()
    if mode in ("all", "book"):
        harvest_book()
    if mode in ("all", "slogans"):
        harvest_slogans()
    if mode not in ("all", "book", "slogans"):
        print("usage: harvest.py [all|book|slogans]")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
