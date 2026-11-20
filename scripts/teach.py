#!/usr/bin/env python3
"""Record a lesson that must change future behavior. Not a slogan dump.

  python3 scripts/teach.py --id no-clone --why '...' --applies librarian,kernel
"""
from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
PATH = ROOT / "docs" / "nomnom" / "kb" / "lessons.jsonl"


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--id", required=True)
    p.add_argument("--why", required=True)
    p.add_argument("--applies", default="")
    p.add_argument("--from-user", default="")
    args = p.parse_args()
    rec = {
        "t": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "id": args.id,
        "why": args.why,
        "applies": [x.strip() for x in args.applies.split(",") if x.strip()],
        "from": args.from_user,
    }
    PATH.parent.mkdir(parents=True, exist_ok=True)
    existing = []
    if PATH.is_file():
        existing = [json.loads(l) for l in PATH.open() if l.strip()]
    if any(e.get("id") == rec["id"] and e.get("why") == rec["why"] for e in existing):
        print("TEACH already", rec["id"])
        return 0
    with PATH.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print("TEACH", rec["id"], "applies", rec["applies"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
