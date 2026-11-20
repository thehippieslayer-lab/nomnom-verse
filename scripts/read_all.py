#!/usr/bin/env python3
"""Read every catalog face again with the current rules.

A lock wins. A pip count is a measurement. Yellow plus the word Pathfinder
on the face is Pathfinder, even if the stored text dropped a letter.
Genes are not named unless the owner already named them.

  python3 scripts/read_all.py
"""
from __future__ import annotations

import json
import sys
import traceback
from pathlib import Path

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from ap_pips import cost_colors, inner_blue  # noqa: E402
from face_walk import walk  # noqa: E402
from whole_face import read  # noqa: E402

CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]
OUT = ROOT / "docs" / "nomnom" / "FACE_READ.json"
PUB = ROOT / "public" / "cards"


def face_path(cid: str) -> Path:
    n = int(cid.split("-")[-1])
    hits = sorted(PUB.glob(f"KS-BS-{n}-*.png"))
    if not hits:
        raise FileNotFoundError(cid)
    return hits[0]


def reminder(lines: list[str]) -> bool:
    flat = "".join(ch for ch in " ".join(lines).lower() if ch.isalpha())
    return "pathfinder" in flat or "pathfnder" in flat or "pathfindr" in flat


def main() -> int:
    rows = []
    done = set()
    if OUT.exists():
        try:
            rows = json.loads(OUT.read_text()).get("cards") or []
            done = {r["id"] for r in rows if "error" not in r and r.get("measured")}
        except json.JSONDecodeError:
            rows = []
    ids = sorted(CAT, key=lambda c: int(c.split("-")[-1]))
    for i, cid in enumerate(ids, 1):
        if cid in done:
            print(f"{i}/{len(ids)} skip", flush=True)
            continue
        name = CAT[cid].get("name") or cid
        try:
            path = face_path(cid)
            plate = walk(str(path))
            face = read(str(path))
            colors = cost_colors(path)
            text = face.get("text") or []
            row = {
                "id": cid,
                "file": path.name,
                "plate": [
                    {"id": s["id"], "value": s["value"], "source": s["source"]}
                    for s in plate["plate"]
                ],
                "disagreement": plate["disagreement"],
                "measured": {
                    "name": face.get("name"),
                    "classLine": face.get("classLine"),
                    "perDeck": face.get("perDeck"),
                    "hearts": face.get("hearts"),
                    "move": face.get("move"),
                    "attack": face.get("attack"),
                    "rightColumn": face.get("rightColumn"),
                    "ap": face.get("ap"),
                    "costColors": colors,
                    "innerBlue": inner_blue(path),
                    "pathfinderOnFace": reminder(text),
                    "text": text,
                    "flavor": face.get("flavor") or [],
                },
            }
        except Exception as exc:
            row = {"id": cid, "name": name, "error": str(exc), "trace": traceback.format_exc()[-400:]}
        rows.append(row)
        rows.sort(key=lambda r: int(r["id"].split("-")[-1]))
        OUT.write_text(json.dumps({"cards": rows}, indent=2, ensure_ascii=False))
        print(f"{i}/{len(ids)} {name}", flush=True)
    print("WROTE", OUT, len(rows), "errors", sum(1 for r in rows if "error" in r))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
