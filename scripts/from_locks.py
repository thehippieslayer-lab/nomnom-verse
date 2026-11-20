#!/usr/bin/env python3
"""Read faces that are not locked, with the reader the locks already agreed with.

A lock is never overwritten. A field the reader got wrong on a lock
(Yokey move, Regulos attack) is not copied onto anyone else.
Gene icons are not labeled: the chip match disagreed with locked genes.
"""
from __future__ import annotations

import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from whole_face import read  # noqa: E402

OUT = ROOT / "docs" / "nomnom" / "FROM_LOCKS.json"
DB = ROOT / "docs" / "nomnom" / "nomnom.db"
CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]

# The reader missed these on a lock. Do not treat that miss as a method.
BROKEN = {("ks-bs-70", "move"), ("ks-bs-19", "attack")}


def main() -> None:
    rows = []
    cards = sorted(CAT.values(), key=lambda c: int(c["num"]))
    for i, c in enumerate(cards, start=1):
        cid = c["id"]
        lock = LOCKS.get(cid, {})
        # Skip a face only when the lock already has the three numbers.
        if all(k in lock for k in ("hearts", "move", "power")):
            rows.append({"id": cid, "num": int(c["num"]), "name": c["name"], "skipped": "locked"})
            continue
        d = read(str(int(c["num"])))
        no_heart = c.get("type") in {"item", "event", "relic", "sector"}
        row = {
            "id": cid,
            "num": int(c["num"]),
            "name": c["name"],
            "hearts": None if no_heart or (cid, "hearts") in BROKEN else d["hearts"],
            "move": None if no_heart or (cid, "move") in BROKEN else d["move"],
            "attack": None if no_heart or (cid, "attack") in BROKEN else d["attack"],
            "ap": d["ap"],
            "classLine": d["classLine"],
        }
        # Where a lock exists, the lock wins. Keep the read only if it matches.
        for field, lock_key in (("hearts", "hearts"), ("move", "move"), ("attack", "power")):
            if lock_key in lock and row[field] != lock[lock_key]:
                row[field] = None
                row[field + "_disagree"] = d[{"hearts": "hearts", "move": "move", "attack": "attack"}[field]]
        rows.append(row)
        if i % 15 == 0:
            print(f"{i}/{len(cards)}", flush=True)
    OUT.write_text(json.dumps(rows, indent=2, ensure_ascii=False) + "\n")

    con = sqlite3.connect(DB)
    con.execute("ALTER TABLE cards ADD COLUMN read_hearts INTEGER")
    con.execute("ALTER TABLE cards ADD COLUMN read_move INTEGER")
    con.execute("ALTER TABLE cards ADD COLUMN read_attack INTEGER")
    for row in rows:
        if row.get("skipped"):
            continue
        con.execute(
            "UPDATE cards SET read_hearts=?, read_move=?, read_attack=? WHERE id=?",
            (row["hearts"], row["move"], row["attack"], row["id"]),
        )
    con.commit()
    filled = con.execute(
        "SELECT COUNT(*) FROM cards WHERE read_hearts IS NOT NULL OR read_move IS NOT NULL OR read_attack IS NOT NULL"
    ).fetchone()[0]
    hearts = con.execute("SELECT COUNT(*) FROM cards WHERE hearts IS NULL AND read_hearts IS NOT NULL").fetchone()[0]
    print(f"wrote {OUT.name}  faces with a read {filled}  new hearts {hearts}")
    con.close()


if __name__ == "__main__":
    main()
