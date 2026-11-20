#!/usr/bin/env python3
"""Copy kernel + catalog + faces to durable dirs. Hibernate keeps /workspace;
a recreate often keeps artifacts/. Restore from either.

  python3 scripts/backup.py           # src + cards
  python3 scripts/backup.py --src     # kernel/docs only (fast, after every kernel)
"""
from __future__ import annotations

import fcntl
import hashlib
import json
import shutil
import sys
import tarfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
DESTS = [
    ROOT / "backups",
    ROOT / "artifacts" / "nomnom-backup",
    ROOT / "docs" / "nomnom" / "backup",
]

SRC_MEMBERS = [
    "src/engine",
    "src/data",
    "src/routes",
    "src/components/game",
    "src/components/ui",
    "src/styles.css",
    "src/router.tsx",
    "src/lib/og",
    "scripts/generate-cards.py",
    "scripts/backup.py",
    "scripts/kb.py",
    "scripts/harvest.py",
    "scripts/brain.py",
    "scripts/workspace.py",
    "scripts/teach.py",
    "scripts/chat_log.py",
    "scripts/debug.py",
    "scripts/remember.py",
    "scripts/read_card.py",
    "docs/nomnom/GAME_BRAIN.md",
    "scripts/home.py",
    "startup.sh",
    "docs/nomnom/PLAN_RULE.md",
    "docs/nomnom/kb",
    "scripts/_seed_chat.py",
    "docs/nomnom/chat",
    "docs/nomnom/BUILDER.md",
    "docs/nomnom/CHAT_LOG.md",
    "scripts/restore.py",
    "startup.sh",
    "AGENTS.project.md",
    "docs/STATUS.md",
    "docs/PHASES.md",
    "docs/ENGINE_AUDIT.md",
    "docs/nomnom/rulebook.pdf",
    "docs/nomnom/OWNER_LOCKS.json",
    "docs/nomnom/CHAT_RETROSPECTIVE.md",
    "docs/nomnom/REBUILD.md",
    "docs/nomnom/GAME_LAW.md",
    "docs/nomnom/INPUT_INDEX.md",
    "package.json",
    "public/favicon.svg",
    "public/og.jpg",
    "public/x-banner.jpg",
]


def stamp() -> str:
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%MZ")


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()[:16]


def write_tar(dest: Path, paths: list[Path], arcname_root: Path = ROOT) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".tmp")
    with tarfile.open(tmp, "w:gz") as tar:
        for p in paths:
            if not p.exists():
                continue
            tar.add(p, arcname=str(p.relative_to(arcname_root)))
    tmp.replace(dest)


def src_paths() -> list[Path]:
    out = []
    for rel in SRC_MEMBERS:
        p = ROOT / rel
        if p.exists():
            out.append(p)
    return out


def prune_dated(dest_root: Path, keep: int = 2) -> None:
    """Dated copies were filling the disk. The rolling tar is the restore. Keep two history files."""
    dated = sorted(dest_root.glob("nomnom-src-*.tar.gz"))
    for old in dated[:-keep]:
        old.unlink()


def backup_src() -> dict:
    paths = src_paths()
    name = "nomnom-src.tar.gz"
    info = {"t": stamp(), "kind": "src", "files": []}
    for dest_root in DESTS:
        dest_root.mkdir(parents=True, exist_ok=True)
        dest = dest_root / name
        write_tar(dest, paths)
        info["files"].append({"path": str(dest), "bytes": dest.stat().st_size, "sha": sha256(dest)})
        # dated copy on artifacts + backups only
        if dest_root.name in ("backups", "nomnom-backup"):
            dated = dest_root / f"nomnom-src-{stamp()}.tar.gz"
            shutil.copy2(dest, dated)
            prune_dated(dest_root)
    man = ROOT / "backups" / "MANIFEST.json"
    man.parent.mkdir(parents=True, exist_ok=True)
    man.write_text(json.dumps(info, indent=2) + "\n")
    vault = ROOT / "docs" / "nomnom"
    for name in (
        "OWNER_LOCKS.json",
        "GAME_LAW.md",
        "INPUT_INDEX.md",
        "CHAT_RETROSPECTIVE.md",
        "REBUILD.md",
        "BUILDER.md",
        "CHAT_LOG.md",
    ):
        src = vault / name
        if src.exists():
            for dest_root in DESTS[:2]:
                dest_root.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, dest_root / name)
    chat = vault / "chat"
    if chat.is_dir():
        for dest_root in DESTS[:2]:
            dest = dest_root / "chat"
            shutil.copytree(chat, dest, dirs_exist_ok=True)
    return info


def backup_cards() -> dict:
    cards = ROOT / "public" / "cards"
    pngs = sorted(cards.glob("KS-BS-*.png")) if cards.is_dir() else []
    info = {"t": stamp(), "kind": "cards", "count": len(pngs), "files": []}
    if not pngs:
        return info
    name = "nomnom-cards.tar.gz"
    for dest_root in DESTS[:2]:  # not docs (too large for git-ish copies)
        dest_root.mkdir(parents=True, exist_ok=True)
        dest = dest_root / name
        write_tar(dest, [cards])
        info["files"].append({"path": str(dest), "bytes": dest.stat().st_size, "sha": sha256(dest)})
    return info


def main(argv: list[str]) -> int:
    lockp = Path("/tmp/nomnom-backup.lock")
    lockp.touch()
    lockf = lockp.open("a+")
    try:
        fcntl.flock(lockf.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        print("SRC  SKIP locked (another backup running)")
        return 0
    src_only = "--src" in argv
    src = backup_src()
    print(f"SRC  {src['t']}  copies {len(src['files'])}  {src['files'][0]['bytes']} bytes")
    if not src_only:
        cards = backup_cards()
        print(f"CARDS {cards.get('count', 0)}  copies {len(cards.get('files') or [])}")
        if cards.get("files"):
            print(f"      {cards['files'][0]['bytes']} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
