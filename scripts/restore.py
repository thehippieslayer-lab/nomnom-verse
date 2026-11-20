#!/usr/bin/env python3
"""If this sandbox was wiped, unpack kernel/faces from backups or artifacts."""
from __future__ import annotations

import shutil
import sys
import tarfile
from pathlib import Path

ROOT = Path("/workspace")
CANDIDATES_SRC = [
    ROOT / "backups" / "nomnom-src.tar.gz",
    ROOT / "artifacts" / "nomnom-backup" / "nomnom-src.tar.gz",
    ROOT / "docs" / "nomnom" / "backup" / "nomnom-src.tar.gz",
]
CANDIDATES_CARDS = [
    ROOT / "backups" / "nomnom-cards.tar.gz",
    ROOT / "artifacts" / "nomnom-backup" / "nomnom-cards.tar.gz",
]


def unpack(tarball: Path) -> bool:
    if not tarball.is_file() or tarball.stat().st_size < 100:
        return False
    with tarfile.open(tarball, "r:gz") as tar:
        tar.extractall(ROOT)
    print("RESTORE", tarball)
    return True


def main() -> int:
    engine = ROOT / "src" / "engine" / "kernel.ts"
    if not engine.is_file():
        for p in CANDIDATES_SRC:
            if unpack(p):
                break
        else:
            print("ASK  no src tarball — kernel still missing")
            return 2
    else:
        print("OK    kernel present", engine)
    cards = list((ROOT / "public" / "cards").glob("KS-BS-*.png")) if (ROOT / "public" / "cards").is_dir() else []
    if len(cards) < 100:
        for p in CANDIDATES_CARDS:
            if unpack(p):
                break
        else:
            print("ASK  no cards tarball")
    else:
        print("OK    faces", len(cards))
    chat = ROOT / "docs" / "nomnom" / "chat" / "user-queries.jsonl"
    if not chat.is_file():
        for src in (
            ROOT / "artifacts" / "nomnom-backup" / "chat",
            ROOT / "backups" / "chat",
        ):
            if src.is_dir():
                dest = ROOT / "docs" / "nomnom" / "chat"
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copytree(src, dest, dirs_exist_ok=True)
                print("RESTORE chat", src)
                break
        else:
            print("ASK  no chat mirror")
    else:
        print("OK    chat log", chat)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
