#!/usr/bin/env python3
"""Emit src/data/cards.ts from public/cards + docs/nomnom/OWNER_LOCKS.json."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path("/workspace")
CARDS_DIR = ROOT / "public" / "cards"
OUT = ROOT / "src" / "data" / "cards.ts"
LOCK_PATH = ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json"

ATOMIC = [
    "kaiju hunter",
    "dino tamer",
    "local legend",
]

SKIP_KEYS = {"notes"}


def load_owner() -> dict:
    data = json.loads(LOCK_PATH.read_text())
    out = {}
    for k, v in data["cards"].items():
        rec = {kk: vv for kk, vv in v.items() if kk not in SKIP_KEYS}
        rec["source"] = "owner"
        out[k] = rec
    return out


OWNER = load_owner()


def num_of(name: str) -> int:
    m = re.match(r"KS-BS-(\d+)", name, re.I)
    return int(m.group(1)) if m else 0


def default_type(n: int, stem: str) -> str:
    s = stem.lower()
    if "boss" in s:
        return "boss"
    if n <= 15:
        return "champion"
    if n <= 21:
        return "boss"
    if 23 <= n <= 70:
        return "nomster"
    if 71 <= n <= 79:
        return "relic"
    if 80 <= n <= 103:
        return "item"
    if 104 <= n <= 107:
        return "event"
    if 108 <= n <= 130:
        return "sector"
    if n in (132, 135, 136, 137, 139, 149, 165, 166, 167):
        return "champion"
    if "alt" in s:
        return "unknown"
    return "nomster"


def title_from(stem: str) -> str:
    rest = re.sub(r"^KS-BS-\d+-", "", stem, flags=re.I)
    rest = rest.replace("_s", "'s").replace("_", " ").replace("-", " ")
    rest = re.sub(r"\s+", " ", rest).strip()
    return rest.replace("Boss", "").strip() or rest


def class_types(line: str) -> list[str]:
    raw = (line or "").strip()
    if not raw:
        return []
    low = raw.lower()
    out = []
    rest = low
    for phrase in sorted(ATOMIC, key=len, reverse=True):
        if phrase in rest:
            out.append(phrase)
            rest = rest.replace(phrase, " ")
    for tok in rest.split():
        t = tok.strip(" ,/")
        if t and t not in out:
            out.append(t)
    return out


def js(v) -> str:
    return json.dumps(v, ensure_ascii=False)


def main() -> None:
    files = sorted(CARDS_DIR.glob("KS-BS-*.png"), key=lambda p: (num_of(p.stem), p.stem))
    rows = []
    for p in files:
        if re.search(r"-\d+x\d+$", p.stem):
            continue
        n = num_of(p.stem)
        cid = f"ks-bs-{n}"
        if "ALT" in p.stem.upper() and p.stem.upper().endswith("ALT"):
            cid = f"ks-bs-{n}-alt"
        lock = OWNER.get(f"ks-bs-{n}", {})
        stem = p.stem
        t = lock.get("type") or default_type(n, stem)
        if t == "unknown":
            t = default_type(n, stem.replace("-ALT", ""))
        name = lock.get("name") or title_from(stem)
        unique = lock.get("unique")
        if unique is None:
            # A key icon is the only unique mark. Boss and sector are not unique by default.
            unique = False
        per = lock.get("perDeck")
        ask = []
        if lock.get("baseAP") is None and t in ("champion", "nomster", "boss", "transformation"):
            ask.append("baseAP")
        if t in ("champion", "nomster", "boss") and lock.get("hearts") is None:
            ask.append("hearts")
        if t == "champion" and lock.get("callingCost") is None:
            ask.append("callingCost")
        raw_genes = lock.get("genetics") or []
        piercing = bool(lock.get("piercing")) or "piercing" in raw_genes
        genetics = [g for g in raw_genes if g != "piercing"]
        pathfinder = bool(lock.get("pathfinder"))
        calling_color = lock.get("callingColor")
        if pathfinder:
            calling_color = calling_color or "yellow"
        elif t in ("champion", "item", "event", "relic", "transformation"):
            calling_color = calling_color or "green"
        elif t == "nomster":
            calling_color = calling_color or "red"
        class_line = lock.get("classLine") or ""
        rec = {
            "id": cid,
            "setCode": f"KS-BS-{n}",
            "name": name,
            "type": t,
            "classLine": class_line,
            "classTypes": class_types(class_line),
            "unique": bool(unique),
            "pathfinder": pathfinder,
            "perDeck": per,
            "art": f"/cards/{p.name}",
            "callingColor": calling_color,
            "callingCost": lock.get("callingCost"),
            "hearts": lock.get("hearts"),
            "baseAP": lock.get("baseAP"),
            "move": lock.get("move"),
            "power": lock.get("power"),
            "utility": lock.get("utility"),
            "synergy": lock.get("synergy"),
            "genetics": genetics,
            "piercing": True if piercing else None,
            "quietAttack": True if lock.get("quietAttack") else None,
            "xpWhenKilled": lock.get("xpWhenKilled"),
            "dp": lock.get("dp"),
            "text": lock.get("text") or "",
            "ops": lock.get("ops") or [],
            "mods": lock.get("mods"),
            "ask": ask,
            "source": lock.get("source") or "ask",
        }
        rows.append(rec)

    ids = {r["id"] for r in rows}

    def have(n: int) -> str | None:
        i = f"ks-bs-{n}"
        return i if i in ids else None

    hunters = [have(n) for n in [1, 2, 4, 5, 7, 9, 23, 24, 25, 26, 30, 31, 32, 33, 36, 37, 38, 40, 41, 42, 44, 45, 47, 70, 88, 91, 93, 94, 98, 100, 102, 103, 104, 107, 87, 89, 96, 99, 90, 92]]
    hunger = [have(n) for n in [10, 11, 12, 13, 14, 15, 8, 6, 27, 28, 46, 48, 49, 50, 51, 52, 53, 54, 56, 57, 58, 59, 131, 133, 139, 80, 81, 82, 83, 84, 95, 101, 105, 106, 77, 78, 79, 71, 75, 160]]
    hunters = [x for x in hunters if x]
    hunger = [x for x in hunger if x]

    def emit_card(r: dict) -> str:
        fields = []
        for k, v in r.items():
            if v is None or v == [] and k not in ("genetics", "ops", "ask", "classTypes"):
                if k in ("callingCost", "hearts", "baseAP", "move", "power", "utility", "synergy", "xpWhenKilled", "dp", "callingColor", "perDeck", "mods", "piercing", "quietAttack"):
                    continue
            fields.append(f"    {k}: {js(v)}")
        return "  {\n" + ",\n".join(fields) + ",\n  }"

    body = ",\n".join(emit_card(r) for r in rows)
    ts = f'''/* Generated from docs/nomnom/OWNER_LOCKS.json. Owner wins. Unset AP is unset. */
import type {{ CardDef }} from "@/engine/types";

export const CARDS: CardDef[] = [
{body}
];

export const CARD_BY_ID: Record<string, CardDef> = Object.fromEntries(
  CARDS.map((c) => [c.id, c]),
);

export const HUNTERS_DECK = {js(hunters)} as const;
export const HUNGER_DECK = {js(hunger)} as const;
/** NomNomicon beta reconstruction. Not owner-final. Do not treat as official. */
export const DECKS_VERIFIED = false;
export const HUNTERS_SECTORS = ["ks-bs-109","ks-bs-110","ks-bs-111","ks-bs-112","ks-bs-113"] as const;
export const HUNGER_SECTORS = ["ks-bs-115","ks-bs-116","ks-bs-117","ks-bs-118","ks-bs-119"] as const;
export const HUNTERS_BOSS = "ks-bs-18";
export const HUNGER_BOSS = "ks-bs-16";

export function card(id: string): CardDef {{
  const c = CARD_BY_ID[id];
  if (!c) throw new Error("unknown card " + id);
  return c;
}}
'''
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(ts)
    print("wrote", OUT, "n", len(rows), "owner", sum(1 for r in rows if r["source"] == "owner"), "ask plates", sum(1 for r in rows if r["ask"]))


if __name__ == "__main__":
    main()
