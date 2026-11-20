#!/usr/bin/env python3
"""Build docs/nomnom/nomnom.db from the files on disk.

Cards in printed number order. Locked facts are columns, empty when there
is no lock. Measured header AP is its own column. Rulebook pages and the
written rule notes are sections. Page 9 is a diagram, not a playmat.
"""
from __future__ import annotations

import json
import re
import sqlite3
from pathlib import Path

ROOT = Path("/workspace")
DB = ROOT / "docs" / "nomnom" / "nomnom.db"
NOM = ROOT / "docs" / "nomnom"
CAT_PATH = NOM / "CATALOG.json"
CAT = json.loads(CAT_PATH.read_text())
LOCKS = json.loads((NOM / "OWNER_LOCKS.json").read_text())["cards"]
MEASURED = json.loads((NOM / "MEASURED_AP.json").read_text())["cards"]
PAGES = json.loads((ROOT / "artifacts" / "rulebook-pages" / "index.json").read_text())
OCR = ROOT / "artifacts" / "rulebook-ocr"
GLYPH = ROOT / "artifacts" / "visual-train" / "gene-templates" / "book400"
FACES = ROOT / "public" / "cards"

PAGE_LABELS = {
    1: "Cover. Official Rulebook v1.1",
    2: "Table of contents",
    3: "Section marker i. Almost no extracted text",
    4: "Sector card breakdown",
    5: "1. Welcome, Explorer",
    6: "2. Enter the Dungeon",
    7: "3. How to get Started",
    8: "Phases of the turn",
    9: "Dungeon map diagram. Not a playmat file",
    10: "Card types: Champions",
    11: "Transformations",
    12: "Bosses",
    13: "Pathfinder (yellow calling cost)",
    14: "Card actions",
    15: "Explorer abilities",
    16: "Responses",
    17: "Combat",
    18: "Champions and Nomsters",
    19: "Trigger list",
    20: "Synergy types",
    21: "How the game feels. Thin text",
    22: "Discord",
    23: "Genetics, appendix iii. Picture page",
    24: "Genetics, appendix iv. Picture page",
    25: "Glossary v",
    26: "Glossary vi. Picture page",
    27: "Glossary vii. Picture page",
    28: "Glossary viii. Picture page",
}

TYPE_LABEL = {
    "champion": "Champion",
    "boss": "Boss",
    "nomster": "Nomster",
    "relic": "Relic",
    "transformation": "Transformation",
    "item": "Item",
    "event": "Event",
    "sector": "Sector",
    "unknown": "Type not read",
}

RULE_NOTES = (
    ("game-law", NOM / "GAME_LAW.md"),
    ("symbols", NOM / "SYMBOLS.md"),
    ("play", NOM / "PLAY.md"),
)


def _base_name(name: str) -> str | None:
    cleaned = name.replace("  ALT", "").replace(" ALT", "").strip()
    return None if cleaned == name.strip() else cleaned


def _list(value) -> str | None:
    if value is None:
        return None
    if isinstance(value, list):
        if not value:
            return None
        if all(isinstance(x, str) for x in value):
            return ", ".join(value)
        return json.dumps(value)
    if isinstance(value, (dict,)):
        return json.dumps(value)
    return str(value)


def _sections(path: Path) -> list[tuple[str, str]]:
    text = path.read_text(encoding="utf-8")
    parts = re.split(r"(?m)^## ", text)
    out = []
    head = parts[0].strip()
    title = head.splitlines()[0].lstrip("# ").strip() if head else path.stem
    body = "\n".join(head.splitlines()[1:]).strip()
    out.append((title, body))
    for part in parts[1:]:
        lines = part.splitlines()
        heading = lines[0].strip()
        body = "\n".join(lines[1:]).strip()
        out.append((heading, body))
    return out


def _gene_effects() -> dict[str, str]:
    text = (NOM / "GAME_LAW.md").read_text(encoding="utf-8")
    effects = {}
    for line in text.splitlines():
        m = re.match(r"^\| ([A-Za-z][^|]*?) \| ([^|]+) \|$", line.strip())
        if not m:
            continue
        name, effect = m.group(1).strip(), m.group(2).strip()
        if name.lower() == "gene":
            continue
        slug = name.lower().replace(" ", "-")
        if slug == "quick-reflex":
            slug = "quick-reflexes"
        effects[slug] = effect
    return effects


def main() -> None:
    cards = sorted(CAT["cards"].values(), key=lambda c: int(c["num"]))
    by_name: dict[str, int] = {}
    for c in cards:
        by_name.setdefault(c["name"].strip().lower(), int(c["num"]))
    measured = {row["id"]: row for row in MEASURED}
    effects = _gene_effects()

    if DB.exists():
        DB.unlink()
    con = sqlite3.connect(DB)
    con.executescript(
        """
        CREATE TABLE contents (
            seq INTEGER PRIMARY KEY,
            section TEXT NOT NULL,
            label TEXT NOT NULL,
            n INTEGER NOT NULL
        );
        CREATE TABLE cards (
            num INTEGER PRIMARY KEY,
            id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            label TEXT NOT NULL,
            base_num INTEGER,
            file TEXT NOT NULL,
            face TEXT,
            has_header_ap INTEGER NOT NULL,
            measured_ap INTEGER,
            measured_ap_source TEXT,
            lock_ap INTEGER,
            hearts INTEGER,
            move INTEGER,
            power INTEGER,
            utility INTEGER,
            xp_when_killed INTEGER,
            calling_cost INTEGER,
            calling_color TEXT,
            per_deck INTEGER,
            unique_card INTEGER,
            pathfinder INTEGER,
            class_line TEXT,
            class_types TEXT,
            synergy TEXT,
            dp INTEGER,
            genetics TEXT,
            text TEXT,
            flavor TEXT,
            mods TEXT,
            ops TEXT,
            lock_source TEXT,
            lock_notes TEXT,
            still_ask TEXT
        );
        CREATE TABLE ap_conflicts (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            lock_ap INTEGER NOT NULL,
            measured_ap INTEGER NOT NULL
        );
        CREATE TABLE rule_pages (
            page INTEGER PRIMARY KEY,
            label TEXT NOT NULL,
            image TEXT NOT NULL,
            text TEXT NOT NULL,
            text_chars INTEGER NOT NULL
        );
        CREATE TABLE rule_notes (
            source TEXT NOT NULL,
            seq INTEGER NOT NULL,
            heading TEXT NOT NULL,
            body TEXT NOT NULL,
            PRIMARY KEY (source, seq)
        );
        CREATE TABLE glyphs (
            slug TEXT PRIMARY KEY,
            label TEXT NOT NULL,
            effect TEXT,
            path TEXT NOT NULL
        );
        CREATE TABLE board (
            seq INTEGER PRIMARY KEY,
            place TEXT NOT NULL,
            where_on_table TEXT NOT NULL,
            rule TEXT NOT NULL,
            source TEXT NOT NULL
        );
        CREATE TABLE gaps (
            what TEXT PRIMARY KEY,
            detail TEXT NOT NULL
        );
        """
    )

    for c in cards:
        num = int(c["num"])
        cid = c["id"]
        typ = c.get("type") or "unknown"
        base = _base_name(c["name"])
        base_num = by_name.get(base.lower()) if base else None
        if base_num == num:
            base_num = None
        if base_num:
            label = f"Alt art of #{base_num} {base}. Filed as {TYPE_LABEL.get(typ, typ)}."
        else:
            label = TYPE_LABEL.get(typ, typ)
        face = FACES / c["file"]
        if not face.exists():
            face = ROOT / "artifacts" / "nomnomicon-fullset" / c["file"]
        lock = LOCKS.get(cid, {})
        meas = measured.get(cid)
        ask = c.get("stillAsk") or []
        if meas is not None and meas.get("ap") is not None:
            ask = [a for a in ask if a != "baseAP"]
        ask_text = " | ".join(ask) if ask else None
        con.execute(
            """INSERT INTO cards VALUES (
                ?,?,?,?,?,?,?,?,?,?,
                ?,?,?,?,?,?,?,?,?,?,
                ?,?,?,?,?,?,?,?,?,?,
                ?,?,?,?
            )""",
            (
                num,
                cid,
                c["name"],
                typ,
                label,
                base_num,
                c["file"],
                str(face) if face.exists() else None,
                1 if c.get("hasHeaderAP") else 0,
                None if meas is None else meas.get("ap"),
                None if meas is None else meas.get("source"),
                lock.get("baseAP"),
                lock.get("hearts"),
                lock.get("move"),
                lock.get("power"),
                lock.get("utility"),
                lock.get("xpWhenKilled"),
                lock.get("callingCost"),
                lock.get("callingColor"),
                lock.get("perDeck"),
                None if "unique" not in lock else (1 if lock["unique"] else 0),
                None if "pathfinder" not in lock else (1 if lock["pathfinder"] else 0),
                lock.get("classLine"),
                _list(lock.get("classTypes")),
                lock.get("synergy"),
                lock.get("dp"),
                _list(lock.get("genetics")),
                lock.get("text"),
                lock.get("flavor"),
                _list(lock.get("mods")),
                _list(lock.get("ops")),
                lock.get("source"),
                lock.get("notes"),
                ask_text,
            ),
        )
        if (
            meas is not None
            and lock.get("baseAP") is not None
            and meas.get("ap") != lock.get("baseAP")
        ):
            con.execute(
                "INSERT INTO ap_conflicts VALUES (?,?,?,?)",
                (cid, c["name"], lock["baseAP"], meas["ap"]),
            )

    for page in PAGES:
        n = int(page["filePage"])
        ocr = OCR / f"p{n:02d}.txt"
        text = ocr.read_text(encoding="utf-8", errors="replace") if ocr.exists() else ""
        con.execute(
            "INSERT INTO rule_pages VALUES (?,?,?,?,?)",
            (n, PAGE_LABELS[n], page["png"], text, len(text)),
        )

    for source, path in RULE_NOTES:
        for i, (heading, body) in enumerate(_sections(path), start=1):
            con.execute(
                "INSERT INTO rule_notes VALUES (?,?,?,?)",
                (source, i, heading, body),
            )

    for p in sorted(GLYPH.glob("*.png")):
        if p.stem.startswith("p2"):
            continue
        con.execute(
            "INSERT INTO glyphs VALUES (?,?,?,?)",
            (
                p.stem,
                p.stem.replace("-", " ").title(),
                effects.get(p.stem),
                str(p),
            ),
        )

    # Layout from the written rules and the labels on rulebook page 9.
    # Page 9 is the diagram. There is no separate playmat art file.
    board = [
        (1, "Party lane", "Left", "Champions share spaces. Resting generates XP equal to calling cost, pool cap 5.", "PLAY.md Board; GAME_LAW; page 9"),
        (2, "Sector lane", "Center, five sectors", "Party uses the left spaces of a sector. Nomsters use the right spaces.", "PLAY.md Board; page 9"),
        (3, "Nomster lane", "Right", "No sharing a space. No XP on Rest. Cannot equip items.", "PLAY.md Board; page 9"),
        (4, "Entrance", "Start of the party lane", "A called champion's marker starts here and must move into play that turn.", "GAME_LAW; page 9"),
        (5, "Boss", "End of the sector lane", "KO the enemy boss, or the entire enemy party, wins. A boss never goes to hand.", "GAME_LAW; PLAY.md Board"),
        (6, "Diagram", "Rulebook page 9", "The printed picture of this layout. Not a separate playmat image.", "artifacts/rulebook-pages/p09.png"),
    ]
    con.executemany("INSERT INTO board VALUES (?,?,?,?,?)", board)

    con.execute(
        "INSERT INTO gaps VALUES (?,?)",
        (
            "hearts_and_text",
            "Hearts, genes, and ability text stay empty unless an owner lock states them. Not filled with zeros or copies.",
        ),
    )
    missing = [r[0] for r in con.execute("SELECT slug FROM glyphs WHERE effect IS NULL")]
    if missing:
        con.execute(
            "INSERT INTO gaps VALUES (?,?)",
            ("glyph_effects", "No effect line in GAME_LAW for: " + ", ".join(missing)),
        )

    counts = {
        "cards": con.execute("SELECT COUNT(*) FROM cards").fetchone()[0],
        "rule_pages": con.execute("SELECT COUNT(*) FROM rule_pages").fetchone()[0],
        "board": con.execute("SELECT COUNT(*) FROM board").fetchone()[0],
        "rule_notes": con.execute("SELECT COUNT(*) FROM rule_notes").fetchone()[0],
        "glyphs": con.execute("SELECT COUNT(*) FROM glyphs").fetchone()[0],
        "ap_conflicts": con.execute("SELECT COUNT(*) FROM ap_conflicts").fetchone()[0],
        "gaps": con.execute("SELECT COUNT(*) FROM gaps").fetchone()[0],
    }
    labels = {
        "cards": "Cards, number order. Locked stats are columns. Null means not locked.",
        "rule_pages": "Printed rulebook pages. The image is the rule.",
        "board": "Table layout. The picture is rulebook page 9.",
        "rule_notes": "Written notes from GAME_LAW, SYMBOLS, and PLAY. Not a second rulebook.",
        "glyphs": "14 gene circles. Effect text only where GAME_LAW already states it.",
        "ap_conflicts": "Header AP where the lock and the pip count disagree.",
        "gaps": "What this file does not contain.",
    }
    for seq, key in enumerate(counts, start=1):
        con.execute(
            "INSERT INTO contents VALUES (?,?,?,?)",
            (seq, key, labels[key], counts[key]),
        )
    con.commit()

    ordered = {c["id"]: CAT["cards"][c["id"]] for c in cards}
    CAT["cards"] = ordered
    CAT_PATH.write_text(json.dumps(CAT, indent=2, ensure_ascii=False) + "\n")

    ralph = con.execute(
        "SELECT hearts, lock_ap, move, power, utility, genetics FROM cards WHERE id='ks-bs-1'"
    ).fetchone()
    if ralph != (8, 3, 3, 2, 2, "hunter, quick-reflexes, reach"):
        raise SystemExit(f"Ralph row is wrong: {ralph}")
    want_hearts = sum(1 for body in LOCKS.values() if "hearts" in body)
    got_hearts = con.execute("SELECT COUNT(*) FROM cards WHERE hearts IS NOT NULL").fetchone()[0]
    if want_hearts != got_hearts:
        raise SystemExit(f"hearts {got_hearts} != locks that state hearts {want_hearts}")
    if counts["cards"] != 167 or counts["rule_pages"] != 28 or counts["glyphs"] != 14 or counts["board"] != 6:
        raise SystemExit(f"counts off: {counts}")
    open_header = con.execute(
        """SELECT COUNT(*) FROM cards
           WHERE has_header_ap=1 AND measured_ap IS NULL
             AND IFNULL(measured_ap_source,'')!='ask'"""
    ).fetchone()[0]
    if open_header:
        raise SystemExit(f"{open_header} header cards still have no AP")
    bad_law = con.execute(
        "SELECT COUNT(*) FROM cards WHERE has_header_ap=0 AND IFNULL(measured_ap,-1)!=0"
    ).fetchone()[0]
    if bad_law:
        raise SystemExit(f"{bad_law} no-header cards are not AP 0")
    for row in con.execute("SELECT seq, section, n, label FROM contents"):
        print(f"  {row[0]}. {row[1]:14} {row[2]:4}  {row[3]}")
    print("conflicts", counts["ap_conflicts"])
    print("glyph effects", con.execute("SELECT COUNT(*) FROM glyphs WHERE effect IS NOT NULL").fetchone()[0])
    con.close()


if __name__ == "__main__":
    main()
