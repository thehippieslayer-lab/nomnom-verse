#!/usr/bin/env python3
"""Project chat log on disk.

Grok does not stream the inbox here. This script is the backup:
the builder MUST call `append` at the start of every turn with the user text,
then `sync` so artifacts/ gets a copy.

  python3 scripts/chat_log.py append --role user --text '...'
  python3 scripts/chat_log.py ingest-attachments
  python3 scripts/chat_log.py sync
  python3 scripts/chat_log.py status
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
LIVE = ROOT / "docs" / "nomnom" / "chat"
MIRRORS = [
    ROOT / "artifacts" / "nomnom-backup" / "chat",
    ROOT / "backups" / "chat",
]
ATTACH_IN = ROOT / "attachments"
TURNS = LIVE / "turns.jsonl"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def append(role: str, text: str, source: str = "prompt") -> dict:
    LIVE.mkdir(parents=True, exist_ok=True)
    rec = {
        "t": now(),
        "role": role,
        "source": source,
        "chars": len(text),
        "sha16": hashlib.sha256(text.encode()).hexdigest()[:16],
        "text": text,
    }
    with TURNS.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return rec


def ingest_attachments() -> list[dict]:
    out: list[dict] = []
    dest = LIVE / "attachments"
    dest.mkdir(parents=True, exist_ok=True)
    if not ATTACH_IN.is_dir():
        return out
    for src in sorted(ATTACH_IN.iterdir()):
        if not src.is_file():
            continue
        digest = sha256(src)
        name = f"{digest[:12]}-{src.name}"
        target = dest / name
        if not target.exists():
            shutil.copy2(src, target)
        out.append({"name": src.name, "sha16": digest[:16], "bytes": src.stat().st_size, "saved": str(target)})
    index = LIVE / "attachments-index.json"
    index.write_text(json.dumps(out, indent=2) + "\n")
    return out


def sync() -> list[str]:
    copied = []
    if not LIVE.exists():
        return copied
    for dest in MIRRORS:
        dest.mkdir(parents=True, exist_ok=True)
        for src in LIVE.rglob("*"):
            if not src.is_file():
                continue
            rel = src.relative_to(LIVE)
            target = dest / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            try:
                shutil.copy2(src, target)
            except OSError as e:
                print("SYNC skip", src, e)
        copied.append(str(dest))
    return copied


def status() -> dict:
    n = 0
    if TURNS.is_file():
        n = sum(1 for _ in TURNS.open())
    att = list((LIVE / "attachments").glob("*")) if (LIVE / "attachments").is_dir() else []
    return {
        "turns": n,
        "turns_path": str(TURNS),
        "attachments": len(att),
        "mirrors": [str(p) for p in MIRRORS if p.exists()],
    }


def main(argv: list[str]) -> int:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("append")
    a.add_argument("--role", required=True, choices=["user", "builder"])
    a.add_argument("--text", required=True)
    a.add_argument("--source", default="prompt")
    sub.add_parser("ingest-attachments")
    sub.add_parser("sync")
    sub.add_parser("status")
    args = p.parse_args(argv)
    if args.cmd == "append":
        rec = append(args.role, args.text, args.source)
        sync()
        print("APPEND", rec["role"], rec["chars"], rec["sha16"])
        return 0
    if args.cmd == "ingest-attachments":
        rows = ingest_attachments()
        sync()
        print("INGEST", len(rows))
        for r in rows:
            print(" ", r["name"], r["bytes"], r["sha16"])
        return 0
    if args.cmd == "sync":
        print("SYNC", *sync())
        return 0
    info = status()
    print(json.dumps(info, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
