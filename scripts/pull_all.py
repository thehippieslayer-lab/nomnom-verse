#!/usr/bin/env python3
"""One record per card. Lock wins. A measurement is kept beside it. Nothing is invented."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path("/workspace")
FACES = json.loads((ROOT / "docs/nomnom/FACE_READ.json").read_text())["cards"]
LOCKS = json.loads((ROOT / "docs/nomnom/OWNER_LOCKS.json").read_text())["cards"]
CAT = json.loads((ROOT / "docs/nomnom/CATALOG.json").read_text())["cards"]
OUT = ROOT / "docs/nomnom/ALL_CARDS.json"


def slot(plate, sid):
    for s in plate:
        if s["id"] == sid:
            return s
    return {"value": "ASK", "source": "ask"}


def rule_or_quote(lines):
    rules, quotes = [], []
    for line in lines or []:
        s = line.strip()
        if not s:
            continue
        if s.startswith(('"', "“")) or (s.endswith(('"', "”")) and not s[:1].isalnum()):
            quotes.append(s)
        else:
            rules.append(s)
    return rules, quotes


def main() -> None:
    rows = []
    for face in FACES:
        cid = face["id"]
        lock = LOCKS.get(cid, {})
        cat = CAT.get(cid, {})
        plate = {s["id"]: s for s in face["plate"]}
        m = face["measured"]
        rules, quotes = rule_or_quote(m.get("text"))
        extra_quotes, _ = rule_or_quote(m.get("flavor"))
        quotes = quotes + [q for q in (m.get("flavor") or []) if q.startswith(('"', "“")) and q not in quotes]
        stats = plate["5_stats"]["value"]
        if stats == "ASK":
            stats = {
                "move": m.get("move"),
                "attack": m.get("attack"),
                "right": m.get("rightColumn"),
                "source": "measured",
            }
        row = {
            "id": cid,
            "file": face.get("file"),
            "name": lock.get("name") or plate["10_name"]["value"],
            "type": lock.get("type") or plate["1_type"]["value"],
            "class": lock.get("classLine") or m.get("classLine"),
            "classSource": "owner" if lock.get("classLine") else "measured",
            "key": lock["unique"] if "unique" in lock else plate["13_key"]["value"],
            "perDeck": lock.get("perDeck", plate["12_limit"]["value"]),
            "cost": plate["2_cost"]["value"],
            "costSource": plate["2_cost"]["source"],
            "costColors": m.get("costColors"),
            "pathfinder": bool(lock.get("pathfinder")) or (
                bool(m.get("pathfinderOnFace")) and (m.get("costColors") or {}).get("yellow", 0) > 0
            ),
            "synergy": lock.get("synergy") or plate["9_synergy"]["value"],
            "hearts": lock.get("hearts", plate["8_hearts"]["value"]),
            "heartsSource": "owner" if lock.get("hearts") is not None else plate["8_hearts"]["source"],
            "ap": lock.get("baseAP", plate["3_ap"]["value"]),
            "apSource": "owner" if lock.get("baseAP") is not None else plate["3_ap"]["source"],
            "genes": lock.get("genetics", plate["4_genes"]["value"]),
            "genesSource": "owner" if "genetics" in lock else "ask",
            "stats": stats,
            "innerBlue": m.get("innerBlue"),
            "text": lock.get("text") or rules,
            "textSource": "owner" if lock.get("text") else "measured",
            "flavor": lock.get("flavor") or quotes,
            "flavorSource": "owner" if lock.get("flavor") else ("measured" if quotes else "ask"),
            "disagreement": face.get("disagreement") or [],
        }
        rows.append(row)
    OUT.write_text(json.dumps({"cards": rows}, indent=2, ensure_ascii=False))
    print("WROTE", OUT, len(rows))


if __name__ == "__main__":
    main()
