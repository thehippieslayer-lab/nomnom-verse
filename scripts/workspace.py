#!/usr/bin/env python3
"""Workspace janitor. Report piles. `clean` actually deletes known junk.

  python3 scripts/workspace.py
  python3 scripts/workspace.py clean
"""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ROOT = Path("/workspace")
SKIP = {"node_modules", ".git", "__pycache__", ".vite"}

# Failed 752 reads, OCR dumps, Imagine-invented pips. Not the book, not 1630 faces.
JUNK_DIRS = [
    "artifacts/ocr-crops",
    "artifacts/ap-read",
    "artifacts/card-sites",
    "artifacts/how-i-read",
    "artifacts/imagine_images",
]
JUNK_GLOBS = [
    "artifacts/mako-*.png",
    "artifacts/roland-*.png",
    "artifacts/udoni-*.png",
    "artifacts/card-reading-*.png",
]


def du(p: Path) -> tuple[int, int]:
    if p.is_file():
        return 1, p.stat().st_size
    n = b = 0
    for f in p.rglob("*"):
        if any(s in f.parts for s in SKIP):
            continue
        if f.is_file():
            n += 1
            try:
                b += f.stat().st_size
            except OSError:
                pass
    return n, b


def fmt(n: int) -> str:
    if n >= 1 << 20:
        return f" {n / (1 << 20):6.1f} MiB"
    if n >= 1 << 10:
        return f" {n / (1 << 10):6.1f} KiB"
    return f" {n:6d} B  "


def clean() -> list[str]:
    removed: list[str] = []
    for rel in JUNK_DIRS:
        p = ROOT / rel
        if p.is_dir():
            n, b = du(p)
            shutil.rmtree(p, ignore_errors=True)
            if not p.exists():
                removed.append(f"{rel} ({n} files, {b} B)")
                print("CLEAN dir", rel, n, "files")
            else:
                print("CLEAN FAIL", rel)
        elif p.is_file():
            p.unlink()
            removed.append(rel)
            print("CLEAN file", rel)
    for pattern in JUNK_GLOBS:
        for p in ROOT.glob(pattern):
            p.unlink()
            removed.append(str(p.relative_to(ROOT)))
            print("CLEAN", p.name)
    return removed


def report() -> tuple[list[str], list[str]]:
    piles: list[str] = []
    empties: list[str] = []
    layout = [
        "docs/nomnom/kb",
        "docs/nomnom/chat",
        "docs/nomnom",
        "src/engine",
        "src/data",
        "public/cards",
        "scripts",
        "artifacts/nomnomicon-fullset",
        "artifacts/rulebook-pages",
        "artifacts/visual-train",
        "artifacts/nomnom-backup",
        "skills",
        "agents",
    ]
    print("=== layout ===")
    for rel in layout:
        p = ROOT / rel
        if not p.exists():
            print(f"  ABSENT  {rel}")
            if rel not in ("skills", "agents"):
                empties.append(rel)
            continue
        n, b = du(p)
        print(f"  {n:5d} files {fmt(b)}  {rel}")
        if p.is_dir():
            mds = list(p.glob("*.md"))
            if len(mds) >= 15 and not (p / "index.json").exists() and rel != "docs/nomnom":
                piles.append(f"{rel} has {len(mds)} loose md")
    for p in ROOT.rglob("SKILL.md"):
        if any(s in p.parts for s in SKIP) or ".grok" in p.parts:
            continue
        piles.append(f"loose SKILL.md {p.relative_to(ROOT)}")
    print("\n=== piles ===")
    print("  none" if not piles else "\n".join(f"  PILE {x}" for x in piles))
    print("\n=== required ===")
    for rel in (
        "docs/nomnom/kb/index.json",
        "docs/nomnom/OWNER_LOCKS.json",
        "docs/nomnom/GAME_LAW.md",
        "docs/nomnom/SYMBOLS.md",
        "src/engine/kernel.ts",
        "scripts/brain.py",
        "scripts/harvest.py",
        "scripts/workspace.py",
        "scripts/kb.py",
    ):
        print(f"  {'OK  ' if (ROOT / rel).is_file() else 'MISS'} {rel}")
    return piles, empties


def main(argv: list[str]) -> int:
    removed: list[str] = []
    if argv and argv[0] == "clean":
        removed = clean()
        print("CLEANED", len(removed))
    piles, empties = report()
    Path("/tmp/workspace-status.json").write_text(
        json.dumps({"piles": piles, "empties": empties, "cleaned": removed}, indent=2) + "\n"
    )
    return 1 if piles else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
