#!/usr/bin/env python3
"""Measuring tool for a card face. Not a substitute for reading the card.

A camera is not an eye. This script opens the right file, repeats this id's
lock, and counts header AP pips. It does not understand the card. Ralph is a
layout example, never another card's stats.

  python3 scripts/reader.py Nomkey
  python3 scripts/reader.py --prove

Identity comes from this file's catalog row.
Values come from this id's owner lock, else a measurement on this file, else ASK.
Nothing is copied from ks-bs-1.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from ap_pips import cost_colors, green_cost, inner_blue, resolve as resolve_ap  # noqa: E402
from card_law import canonicalize_class  # noqa: E402
from face import find  # noqa: E402

LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]
CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]

# Where a slot sits on a character/item frame. Learned by looking at labeled
# faces (Ralph, Yokey, Big Daddy, Dragon Scale). These are places, not numbers.
LAYOUT = {
    "1_type": "top-left category icon",
    "2_cost": "pips under the category icon (green XP, red DP, yellow pathfinder)",
    "3_ap": "large blue pips, top-right of the ability parchment — not blues inside the paragraph",
    "4_genes": "icons under the helix, top-right, top-down. Helix alone = no genes",
    "5_stats": "vertical column, bottom-right of the parchment (move / attack power / utility or XP prize)",
    "8_hearts": "number in the heart, bottom-left of the art",
    "10_name": "name plate",
    "11_types": "class line under the name. A class is not unique to one card. Not the category icon",
}

# Ralph's printed plate. Legal only on ks-bs-1.
RALPH_GENES = ["hunter", "quick-reflexes", "reach"]


def cid_of(path: Path) -> str:
    m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    return f"ks-bs-{m.group(1)}" if m else ""


def ask(v):
    return v if v is not None else "ASK"


def is_ralph_plate(slots: dict) -> bool:
    return (
        slots.get("4_genes") == RALPH_GENES
        and slots.get("3_ap") == 3
        and slots.get("8_hearts") == 8
    )


def has_pathfinder_reminder(text: str) -> bool:
    """The reminder is printed on the card. A dropped letter still counts."""
    flat = "".join(ch for ch in text.lower() if ch.isalpha())
    return "pathfinder" in flat or "pathfnder" in flat or "pathfindr" in flat


def words_match(a: str | None, b: str | None) -> bool:
    """'Hunter kaiju' and 'Kaiju Hunter' are the same class. Word order is not a new type."""
    words = lambda s: sorted(re.findall(r"[a-z0-9]+", (s or "").lower()))
    left, right = words(a), words(b)
    return bool(left) and left == right


def deck_limit(text) -> int | None:
    if isinstance(text, int):
        return text
    nums = [int(n) for n in re.findall(r"\d+", text or "")]
    return nums[0] if len(nums) == 1 else None


def read(q: str, measure: bool = False) -> dict:
    path = find(q)
    im = Image.open(path)
    if im.size != (1630, 2220):
        raise SystemExit(f"not 1630 {path} {im.size}")
    cid = cid_of(path)
    cat = CAT.get(cid) or {}
    lock = LOCKS.get(cid) or {}
    if lock.get("name") and cat.get("name") and lock["name"] != cat["name"]:
        # Owner name wins, but it must be this id's lock, never another card's.
        pass
    name = lock.get("name") or cat.get("name")
    if cid != "ks-bs-1" and name and re.search(r"ralph\s+branch", name, re.I):
        raise SystemExit(f"wrong file for {q}: {path}")

    typ = lock.get("type") or cat.get("type")
    if cat.get("hasHeaderAP") is False:
        ap, ap_src = 0, "law"
    elif lock.get("baseAP") is not None:
        ap, ap_src = lock["baseAP"], "owner"
    else:
        counted = resolve_ap(cid.split("-")[-1]).get("vision")
        ap, ap_src = (counted, "pips") if counted is not None else (None, "ask")

    if "genetics" in lock:
        genes = lock["genetics"]
    elif cat.get("hasHeaderAP") is False:
        genes = []
    else:
        genes = "ASK"

    colors = cost_colors(path)
    text = lock.get("text") or ""
    reminded = bool(lock.get("pathfinder")) or has_pathfinder_reminder(text)
    if colors["yellow"] and not reminded:
        from whole_face import read as face_read

        face_text = " ".join(face_read(str(path)).get("text") or [])
        reminded = has_pathfinder_reminder(face_text)
    if lock.get("callingCost") is not None:
        cost = {"color": lock.get("callingColor"), "n": lock["callingCost"], "dp": lock.get("dp")}
        cost_src = "owner"
    elif lock.get("dp") is not None:
        cost = {"color": "red", "n": lock["dp"], "dp": lock["dp"]}
        cost_src = "owner"
    elif colors["yellow"] and reminded:
        cost = {"color": "yellow", "n": colors["yellow"]}
        cost_src = "pips"
    elif colors["red"] and not colors["green"] and not colors["yellow"] and typ == "nomster":
        cost = {"color": "red", "n": colors["red"], "dp": colors["red"]}
        cost_src = "pips"
    elif colors["green"] and not colors["red"] and not colors["yellow"]:
        cost = {"color": "green", "n": colors["green"], "means": "XP"}
        cost_src = "pips"
    else:
        cost = "ASK"
        cost_src = "ask"
    if cost_src == "owner" and isinstance(cost, dict):
        seen = colors.get(cost.get("color") or "", None)
        if seen is not None and seen != cost.get("n"):
            disagreement_early = {"field": "cost", "owner": cost.get("n"), "face": colors}
        else:
            disagreement_early = None
    else:
        disagreement_early = None

    stats = {
        k: lock[k]
        for k in ("move", "power", "utility", "xpWhenKilled")
        if lock.get(k) is not None
    }
    slots = {
        "1_type": ask(typ),
        "2_cost": cost,
        "3_ap": ap,
        "4_genes": genes,
        "5_stats": stats or "ASK",
        "6_text": ask(lock.get("text")),
        "8_hearts": ask(lock.get("hearts")),
        "9_synergy": ask(lock.get("synergy")),
        "10_name": name,
        "11_types": ask(lock.get("classLine") or lock.get("classTypes")),
        "12_limit": lock["perDeck"] if lock.get("perDeck") is not None else "ASK",
    }
    if cid != "ks-bs-1" and is_ralph_plate(slots):
        raise SystemExit(f"Ralph plate copied onto {cid}")
    disagreement = []
    if disagreement_early:
        disagreement.append(disagreement_early)
    slots["13_key"] = bool(lock["unique"]) if "unique" in lock else "ASK"
    slots["innerBlue"] = inner_blue(path)
    measured = {
        "costColors": colors,
        "costSource": cost_src,
        "innerBlue": slots["innerBlue"],
        "classSharedOk": True,
    }
    if measure:
        from whole_face import read as face_read

        face = face_read(q)
        face_class = canonicalize_class(face.get("classLine"))
        if lock.get("classLine") and face_class and words_match(face_class, lock["classLine"]):
            face_class = lock["classLine"]
        # Another card having this same class is not a reason to drop it.
        measured.update({
            "name": face.get("name"),
            "classLine": face_class,
            "hearts": face.get("hearts"),
            "move": face.get("move"),
            "attack": face.get("attack"),
            "rightColumn": face.get("rightColumn"),
            "perDeck": deck_limit(face.get("perDeck")),
            "ap": face.get("ap"),
            "ocr": face.get("text"),
            "genes": "ASK",
        })
        # A picture description is not a measurement. Wells and the lock are.
        # A well that disagrees with the lock is recorded. It does not replace the slot.
        if lock.get("hearts") is not None and face.get("hearts") not in (None, lock.get("hearts")):
            disagreement.append({"field": "hearts", "owner": lock.get("hearts"), "face": face.get("hearts")})
        if lock.get("move") is not None and face.get("move") not in (None, lock.get("move")):
            disagreement.append({"field": "move", "owner": lock["move"], "face": face.get("move")})
        if lock.get("power") is not None and face.get("attack") not in (None, lock.get("power")):
            disagreement.append({"field": "power", "owner": lock["power"], "face": face.get("attack")})
        if lock.get("utility") is not None and deck_limit(str(face.get("rightColumn") or "")) not in (None, lock.get("utility")):
            disagreement.append({"field": "utility", "owner": lock["utility"], "face": face.get("rightColumn")})
        if lock.get("perDeck") is not None and measured["perDeck"] not in (None, lock.get("perDeck")):
            disagreement.append({"field": "perDeck", "owner": lock["perDeck"], "face": measured["perDeck"]})
        if face.get("ap") is not None and slots["3_ap"] not in (None, "ASK") and slots["3_ap"] != face["ap"]:
            disagreement.append({"field": "ap", "kept": slots["3_ap"], "face": face["ap"]})
        seen = face.get("name") or ""
        if seen and name and seen.lower() not in name.lower() and name.lower() not in seen.lower():
            disagreement.append({"field": "name", "kept": name, "face": seen})
    return {
        "id": cid,
        "file": path.name,
        "layout": "shared frame. One labeled face shows where a slot sits. It does not own the class, the hearts, or the genes.",
        "slots": slots,
        "measured": measured,
        "valueSource": "owner" if lock else ap_src,
        "apSource": ap_src,
        "genesSource": "owner" if "genetics" in lock else "ask",
        "disagreement": disagreement,
    }


def prove() -> int:
    bad = 0
    n = 0
    for cid, lock in LOCKS.items():
        d = read(cid.split("-")[-1])
        n += 1
        err = []
        if d["id"] != cid:
            err.append("id")
        if lock.get("name") and d["slots"]["10_name"] != lock["name"]:
            err.append("name")
        if lock.get("baseAP") is not None and d["slots"]["3_ap"] != lock["baseAP"]:
            err.append("ap")
        if "genetics" in lock and d["slots"]["4_genes"] != lock["genetics"]:
            err.append("genes")
        if lock.get("hearts") is not None and d["slots"]["8_hearts"] != lock["hearts"]:
            err.append("hearts")
        if lock.get("move") is not None and (d["slots"]["5_stats"] or {}).get("move") != lock["move"]:
            err.append("move")
        if lock.get("power") is not None and (d["slots"]["5_stats"] or {}).get("power") != lock["power"]:
            err.append("power")
        if lock.get("utility") is not None and (d["slots"]["5_stats"] or {}).get("utility") != lock["utility"]:
            err.append("utility")
        if lock.get("perDeck") is not None and d["slots"]["12_limit"] != lock["perDeck"]:
            err.append("perDeck")
        if lock.get("synergy") and d["slots"]["9_synergy"] != lock["synergy"]:
            err.append("synergy")
        if lock.get("callingCost") is not None and (d["slots"]["2_cost"] or {}).get("n") != lock["callingCost"]:
            err.append("cost")
        if cid != "ks-bs-1" and is_ralph_plate(d["slots"]):
            err.append("ralph-copy")
        if err:
            bad += 1
            print("NO", lock.get("name"), err)
    ralph = read("1")
    if ralph["slots"]["4_genes"] != RALPH_GENES or ralph["slots"]["8_hearts"] != 8 or ralph["slots"]["3_ap"] != 3:
        print("NO Ralph lost his own plate", ralph["slots"])
        bad += 1
    nom = read("45")
    if nom["slots"]["4_genes"] == RALPH_GENES or nom["slots"]["8_hearts"] == 8:
        print("NO Nomkey got Ralph", nom["slots"])
        bad += 1
    amos = read("Amos Saurus")
    if amos["id"] != "ks-bs-3":
        print("NO Amos file", amos["id"], amos["file"])
        bad += 1
    if amos["slots"]["4_genes"] != "ASK" or amos["slots"]["8_hearts"] != "ASK":
        print("NO Amos filled from Ralph", amos["slots"])
        bad += 1
    if amos["slots"]["3_ap"] == 3 and amos["apSource"] != "pips":
        print("NO Amos AP defaulted", amos)
        bad += 1
    mugi = read("Mugi")
    plate = mugi["slots"]
    wrong = (
        plate["8_hearts"] != 6
        or plate["5_stats"] != {"move": 2, "power": 2, "utility": 2}
        or plate["4_genes"] != ["boost", "quick-reflexes"]
        or plate["12_limit"] != 2
        or plate["9_synergy"] != "City"
        or plate["3_ap"] != 3
        or plate["2_cost"] != {"color": "green", "n": 2, "dp": None}
        or "hunter" in plate["4_genes"]
    )
    if wrong:
        print("NO Mugi plate", plate)
        bad += 1
    cost_checks = (("Mugi", 2), ("Leroy", 3), ("Big Red", 5))
    for who, n_green in cost_checks:
        seen = green_cost(find(who))
        if seen != n_green:
            print("NO green cost", who, seen, "!=", n_green)
            bad += 1
    ralph_green = green_cost(find("Ralph"))
    if ralph_green != 2:
        print("NO Ralph XP", ralph_green)
        bad += 1
    scale = green_cost(find("Dragon Scale"))
    if scale != 4:
        print("NO Dragon Scale XP", scale)
        bad += 1
    vincen = read("4")["slots"]["11_types"]
    leroy = read("5")["slots"]["11_types"]
    if vincen != "Justicar" or leroy != "Justicar":
        print("NO shared class dropped", vincen, leroy)
        bad += 1
    if canonicalize_class("Hunter kaiju") != "Kaiju Hunter":
        print("NO class word order")
        bad += 1
    if canonicalize_class("Artifcer") == "Artificer":
        print("NO typo promoted to a class")
        bad += 1
    from ap_pips import cost_colors as colors_of, inner_blue as inner_of
    expect_colors = {
        "Mugi": {"green": 2, "red": 0, "yellow": 0},
        "Yokey": {"green": 0, "red": 1, "yellow": 0},
        "Sabregryph": {"green": 0, "red": 0, "yellow": 2},
        "Shrompy": {"green": 0, "red": 0, "yellow": 1},
        "Peanut": {"green": 0, "red": 0, "yellow": 3},
        "Dawntree Guardian": {"green": 0, "red": 0, "yellow": 2},
        "Televine": {"green": 0, "red": 3, "yellow": 0},
        "Nomkey": {"green": 0, "red": 1, "yellow": 0},
        "Rocksnout": {"green": 0, "red": 2, "yellow": 0},
    }
    for who, want in expect_colors.items():
        got = colors_of(find(who))
        if got != want:
            print("NO cost colors", who, got, want)
            bad += 1
    if inner_of(find("Medkit")) != 1:
        print("NO Medkit inner blue", inner_of(find("Medkit")))
        bad += 1
    peanut = read("Peanut")
    peanut_cost = peanut["slots"]["2_cost"]
    if peanut_cost.get("color") != "yellow" or peanut_cost.get("n") != 3:
        print("NO Peanut pathfinder", peanut_cost)
        bad += 1
    print("PROVE", n - bad, "/", n, "ralph-ok nomkey-not-ralph amos-not-filled mugi-locked green-cost shared-class colors")
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK a name or --prove")
        return 2
    print(json.dumps(read(" ".join(argv), measure=True), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
