#!/usr/bin/env python3
"""167-row catalog: every face, owner fields, ASK the rest. No invented AP.

  python3 scripts/catalog.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path
import importlib.util

ROOT = Path("/workspace")
spec = importlib.util.spec_from_file_location("gencards", ROOT / "scripts" / "generate-cards.py")
gencards = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gencards)

FACES = ROOT / "artifacts" / "nomnomicon-fullset"
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())
OUT = ROOT / "docs" / "nomnom" / "CATALOG.json"

HAS_HEADER_AP = {"champion", "boss", "nomster", "transformation"}


def alt_of(stem: str, n: int) -> str | None:
    if "alt" not in stem.lower():
        return None
    # KS-BS-162-Ralph-Branch-ALT → try name match
    rest = re.sub(r"^KS-BS-\d+-", "", stem, flags=re.I)
    rest = re.sub(r"-ALT$", "", rest, flags=re.I)
    return rest


def main() -> int:
    owner = LOCKS.get("cards") or {}
    rows = {}
    n_full = n_partial = n_ask = 0
    for p in sorted(FACES.glob("KS-BS-*.png")):
        n = gencards.num_of(p.name)
        stem = p.stem
        key = f"ks-bs-{n}"
        typ = gencards.default_type(n, stem)
        rec = {
            "id": key,
            "num": n,
            "name": gencards.title_from(stem),
            "type": typ,
            "file": p.name,
            "hasHeaderAP": typ in HAS_HEADER_AP,
            "plate": "ask",
        }
        if "alt" in stem.lower():
            rec["alt"] = True
        own = owner.get(key)
        if own:
            rec["type"] = own.get("type") or typ
            rec["hasHeaderAP"] = rec["type"] in HAS_HEADER_AP
            rec["name"] = own.get("name") or rec["name"]
            rec["owner"] = {k: v for k, v in own.items() if k != "notes"}
            needed = []
            if rec["hasHeaderAP"] and "baseAP" not in own:
                needed.append("baseAP")
            if rec["type"] in ("champion", "nomster", "boss") and "hearts" not in own:
                needed.append("hearts")
            rec["plate"] = "owner" if not needed else "owner-partial"
            rec["stillAsk"] = needed
            if rec["plate"] == "owner":
                n_full += 1
            else:
                n_partial += 1
        else:
            rec["stillAsk"] = ["all printed stats", "text"]
            if rec["hasHeaderAP"]:
                rec["stillAsk"].insert(0, "baseAP")
            n_ask += 1
            rec["plate"] = "ask"
        rows[key] = rec

    doc = {
        "schema": 1,
        "why": "NomNom agent index. Owner beats this. Unset is ASK. Events/items/relics/sectors have no header AP by law.",
        "counts": {
            "faces": len(rows),
            "owner_full": n_full,
            "owner_partial": n_partial,
            "unread": n_ask,
        },
        "cards": rows,
        "openAsks": LOCKS.get("openAsks") or [],
        "lawFiles": [
            "docs/nomnom/GAME_LAW.md",
            "docs/nomnom/SYMBOLS.md",
            "docs/nomnom/PLAY.md",
            "docs/nomnom/OWNER_LOCKS.json",
        ],
    }
    OUT.write_text(json.dumps(doc, indent=2) + "\n")
    print("CATALOG", OUT, "faces", len(rows), "full", n_full, "partial", n_partial, "unread", n_ask)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
