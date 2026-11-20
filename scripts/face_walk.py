#!/usr/bin/env python3
"""Walk a card in the order the rulebook plate and the owner taught.

  python3 scripts/face_walk.py Mugi
  python3 scripts/face_walk.py --prove

Every slot in docs/nomnom/SLOTS.json is emitted. Owner lock fills a slot.
Header AP may fill from the blue-pip count. Anything else without a lock
stays ASK. A measurement that disagrees with a lock is recorded. It does
not replace the slot. Gene icons are not named by shape.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from ap_pips import cost_colors, count_header_ap, green_cost  # noqa: E402
from face import find  # noqa: E402

SLOTS = json.loads((ROOT / "docs" / "nomnom" / "SLOTS.json").read_text())["order"]
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]
CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]
NO_HEADER_AP = {"item", "event", "relic", "sector"}


def cid_of(path: Path) -> str:
    m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    if not m:
        raise SystemExit(f"no set code in {path.name}")
    return f"ks-bs-{int(m.group(1))}"


def ask(value):
    return "ASK" if value is None or value == "" or value == [] else value


def walk(q: str) -> dict:
    if len(SLOTS) != 13:
        raise SystemExit("slot map is not the 13-slot walk")
    path = find(q) if not Path(q).exists() else Path(q)
    cid = cid_of(path)
    lock = LOCKS.get(cid, {})
    cat = CAT.get(cid, {})
    kind = lock.get("type") or cat.get("type")
    disagreement = []

    ap = lock.get("baseAP")
    ap_src = "owner" if ap is not None else None
    if ap is None:
        if kind in NO_HEADER_AP or cat.get("hasHeaderAP") is False:
            ap, ap_src = 0, "law"
        else:
            counted = count_header_ap(path)
            ap, ap_src = (counted, "pips") if counted is not None else ("ASK", "ask")
    else:
        counted = count_header_ap(path)
        if counted is not None and counted != ap:
            disagreement.append({"slot": "3_ap", "owner": ap, "face": counted})

    if lock.get("callingCost") is not None:
        cost = {"color": lock.get("callingColor"), "n": lock["callingCost"]}
        cost_src = "owner"
    elif lock.get("dp") is not None:
        cost = {"color": "red", "n": lock["dp"]}
        cost_src = "owner"
    else:
        colors = cost_colors(path)
        reminded = bool(lock.get("pathfinder")) or "pathf" in (lock.get("text") or "").lower()
        if colors["yellow"] and reminded:
            cost, cost_src = {"color": "yellow", "n": colors["yellow"]}, "pips"
        elif colors["red"] and not colors["green"] and not colors["yellow"] and kind == "nomster":
            cost, cost_src = {"color": "red", "n": colors["red"]}, "pips"
        elif colors["green"] and not colors["red"] and not colors["yellow"]:
            cost, cost_src = {"color": "green", "n": colors["green"], "means": "XP"}, "pips"
        else:
            cost, cost_src = "ASK", "ask"
            if colors["yellow"] and not reminded:
                disagreement.append({"slot": "2_cost", "yellowCircles": colors["yellow"], "why": "no Pathfinder reminder"})
    green = green_cost(path)
    if cost_src == "owner" and cost.get("color") == "green" and green != cost["n"]:
        disagreement.append({"slot": "2_cost", "owner": cost["n"], "greenCircles": green})

    genes = lock["genetics"] if "genetics" in lock else "ASK"
    stats = {
        k: lock[k]
        for k in ("move", "power", "utility", "xpWhenKilled")
        if lock.get(k) is not None
    } or "ASK"

    values = {
        "10_name": (ask(lock.get("name") or cat.get("name")), "owner" if lock.get("name") or cat.get("name") else "ask"),
        "1_type": (ask(kind), "owner" if kind else "ask"),
        "11_types": (ask(lock.get("classLine") or lock.get("classTypes")), "owner" if lock.get("classLine") or lock.get("classTypes") else "ask"),
        "13_key": (bool(lock["unique"]) if "unique" in lock else "ASK", "owner" if "unique" in lock else "ask"),
        "12_limit": (lock["perDeck"] if lock.get("perDeck") is not None else "ASK", "owner" if lock.get("perDeck") is not None else "ask"),
        "2_cost": (cost, cost_src),
        "9_synergy": (ask(lock.get("synergy")), "owner" if lock.get("synergy") else "ask"),
        "8_hearts": (ask(lock.get("hearts")), "owner" if lock.get("hearts") is not None else "ask"),
        "3_ap": (ap, ap_src),
        "4_genes": (genes, "owner" if "genetics" in lock else "ask"),
        "5_stats": (stats, "owner" if stats != "ASK" else "ask"),
        "6_text": (ask(lock.get("text")), "owner" if lock.get("text") else "ask"),
        "7_flavor": ("ASK", "ask"),
    }

    plate = []
    for spec in SLOTS:
        value, source = values[spec["id"]]
        plate.append({**spec, "value": value, "source": source})
    return {
        "id": cid,
        "file": path.name,
        "plate": plate,
        "disagreement": disagreement,
    }


def prove() -> int:
    bad = 0
    mugi = walk("Mugi")
    got = {s["id"]: s["value"] for s in mugi["plate"]}
    expect = {
        "10_name": "Mugi",
        "1_type": "champion",
        "11_types": "Kaiju Hunter",
        "12_limit": 2,
        "2_cost": {"color": "green", "n": 2},
        "9_synergy": "City",
        "8_hearts": 6,
        "3_ap": 3,
        "4_genes": ["boost", "quick-reflexes"],
        "5_stats": {"move": 2, "power": 2, "utility": 2},
    }
    for key, value in expect.items():
        if got[key] != value:
            print("NO Mugi", key, got[key])
            bad += 1
    if [s["id"] for s in mugi["plate"]] != [s["id"] for s in SLOTS]:
        print("NO slot order")
        bad += 1
    if any(s["value"] == "ASK" and s["id"] in expect for s in mugi["plate"]):
        print("NO Mugi slot left blank")
        bad += 1
    yokey = walk("Yokey")
    ygenes = {s["id"]: s["value"] for s in yokey["plate"]}["4_genes"]
    if ygenes != []:
        print("NO Yokey genes", ygenes)
        bad += 1
    ralph = walk("Ralph")
    rgenes = {s["id"]: s["value"] for s in ralph["plate"]}["4_genes"]
    if rgenes != ["hunter", "quick-reflexes", "reach"]:
        print("NO Ralph genes", rgenes)
        bad += 1
    if {s["id"]: s["value"] for s in walk("Amos Saurus")["plate"]}["4_genes"] == rgenes:
        print("NO Amos got Ralph's genes")
        bad += 1
    print("PROVE", "fail" if bad else "ok", "mugi-walk yokey-no-genes ralph-not-copied")
    return 1 if bad else 0


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK a name or --prove")
        return 2
    print(json.dumps(walk(" ".join(argv)), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
