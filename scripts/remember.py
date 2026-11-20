#!/usr/bin/env python3
"""Recall a locked plate + how it plays. Does not look at the PNG.

  python3 scripts/remember.py Ralph
  python3 scripts/remember.py televine
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path("/workspace")
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())
PLAY = ROOT / "docs" / "nomnom" / "PLAY.md"
CAT = ROOT / "docs" / "nomnom" / "CATALOG.json"


def main(q: str) -> int:
    qn = q.strip().lower()
    hits = []
    for k, v in (LOCKS.get("cards") or {}).items():
        blob = " ".join([k, str(v.get("name", "")), str(v.get("classLine", "")), str(v.get("text", ""))]).lower()
        if qn in blob or qn.replace(" ", "") in blob.replace(" ", ""):
            hits.append((k, v))
    if not hits:
        cat = json.loads(CAT.read_text()) if CAT.is_file() else {"cards": {}}
        for k, v in (cat.get("cards") or {}).items():
            blob = " ".join([k, str(v.get("name", "")), str(v.get("type", ""))]).lower()
            if qn in blob:
                print(f"CATALOG {k}  {v.get('name')}  type={v.get('type')}  plate={v.get('plate')}  hasHeaderAP={v.get('hasHeaderAP')}")
                print(f"  stillAsk: {v.get('stillAsk')}")
                print("ASK  not an owner plate. Do not invent. Do not caption AP.")
                return 1
        print("REMEMBER MISS", q)
        print("ASK  not in OWNER_LOCKS or CATALOG. Do not invent.")
        return 1
    for k, v in hits:
        print(f"LOCK {k}  {v.get('name')}  type={v.get('type')}")
        for field in (
            "classLine", "unique", "pathfinder", "callingColor", "callingCost", "dp",
            "hearts", "baseAP", "move", "power", "utility", "xpWhenKilled", "synergy", "genetics", "text",
        ):
            if field in v:
                print(f"  {field}: {v[field]}")
        print()
    if PLAY.is_file():
        text = PLAY.read_text()
        low = text.lower()
        for k, v in hits:
            name = (v.get("name") or "").split()[0]
            i = low.find(name.lower())
            if i >= 0:
                a = max(0, i - 80)
                print("PLAY …" + text[a : a + 320].replace("\n", " "))
                print()
    return 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: remember.py <name>")
        raise SystemExit(2)
    raise SystemExit(main(" ".join(sys.argv[1:])))
