#!/usr/bin/env python3
"""Daemon overseer. Same pipeline from home loop and from Grok boot.

  python3 scripts/overseer.py once
  python3 scripts/overseer.py show

Runs janitor, harvest, face gate, kb, plan, debug, backup-if-due.
Does not read card art. Does not invent plates.
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace")
KB = ROOT / "docs" / "nomnom" / "kb"
OUT = KB / "overseer.json"
LAST = KB / "last-boot.json"
LOCKS = ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json"
FACES = ROOT / "artifacts" / "nomnomicon-fullset"
PUB = ROOT / "public" / "cards"
BACKUP_EVERY = 600

# name, argv, when
# when: always | harvest | prove | backup
STEPS = [
    ("janitor", ["python3", "scripts/workspace.py", "clean"], "always"),
    ("harvester", ["python3", "scripts/harvest.py", "all"], "harvest"),
    ("librarian", ["python3", "scripts/kb.py", "stats"], "always"),
    ("planner", ["python3", "scripts/plan.py", "show"], "always"),
    ("debugger", ["python3", "scripts/bugfix.py"], "prove"),
    ("archivist", ["python3", "scripts/backup.py", "--src"], "backup"),
]

WATCH = [
    ROOT / "docs/nomnom/GAME_LAW.md",
    ROOT / "docs/nomnom/SYMBOLS.md",
    ROOT / "docs/nomnom/PLAY.md",
    ROOT / "docs/nomnom/OWNER_LOCKS.json",
    ROOT / "docs/nomnom/PLAN_RULE.md",
    ROOT / "docs/nomnom/kb/lessons.jsonl",
    ROOT / "docs/nomnom/kb/plan.json",
    ROOT / "src/engine/kernel.ts",
    ROOT / "src/engine/engine.ts",
]


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run(cmd: list[str]) -> dict:
    print("$", *cmd)
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    sys.stdout.write(p.stdout)
    if p.returncode != 0:
        sys.stderr.write(p.stderr[-2000:] if p.stderr else "")
    return {"cmd": cmd, "rc": p.returncode}


def face_gate() -> dict:
    bad = []
    n = 0
    for p in sorted(FACES.glob("KS-BS-*.png")):
        n += 1
        with Image.open(p) as im:
            if im.size != (1630, 2220):
                bad.append({"path": p.name, "size": list(im.size)})
    pub_n = len(list(PUB.glob("KS-BS-*.png"))) if PUB.is_dir() else 0
    rec = {"fullset": n, "public": pub_n, "want": 167, "not_1630": bad}
    rec["ok"] = n == 167 and pub_n == 167 and not bad
    print("FACES", "OK" if rec["ok"] else "FAIL", rec)
    return rec


def mtimes() -> dict[str, float]:
    out = {}
    for p in WATCH:
        if p.exists():
            out[str(p.relative_to(ROOT))] = p.stat().st_mtime
    return out


def prev() -> dict:
    if OUT.is_file():
        try:
            return json.loads(OUT.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def once() -> int:
    print("=== OVERSEER once ===")
    old = prev()
    cur_m = mtimes()
    harvest_due = cur_m != (old.get("mtimes") or {})
    import time

    t = time.time()
    backup_due = t - float(old.get("backup_at") or 0) >= BACKUP_EVERY
    prove_due = True  # cheap; always prove so a broken kernel is not silent

    rec: dict = {
        "t": now(),
        "roles": [],
        "harvest_due": harvest_due,
        "backup_due": backup_due,
        "mtimes": cur_m,
    }

    for name, cmd, when in STEPS:
        if when == "harvest" and not harvest_due and old:
            rec["roles"].append({"name": name, "skipped": True, "why": "no source change"})
            print("SKIP", name, "no source change")
            continue
        if when == "backup" and not backup_due and old:
            rec["roles"].append({"name": name, "skipped": True, "why": "backup interval"})
            print("SKIP", name, "backup interval")
            continue
        if when == "prove" and not prove_due:
            rec["roles"].append({"name": name, "skipped": True})
            continue
        r = run(cmd)
        rec["roles"].append({"name": name, **r})
        if name == "archivist" and r["rc"] == 0:
            rec["backup_at"] = t

    rec["faces"] = face_gate()
    rec["roles"].append({"name": "faces", "ok": rec["faces"].get("ok")})

    asks: list[str] = []
    nlock = 0
    if LOCKS.is_file():
        data = json.loads(LOCKS.read_text())
        asks = list(data.get("openAsks") or [])
        nlock = len(data.get("cards") or {})
        print("=== openAsks", len(asks), "locked", nlock, "===")
        for a in asks:
            print(" ASK", a)
    rec["asks"] = asks
    rec["locked"] = nlock
    lessons = KB / "lessons.jsonl"
    rec["lessons"] = sum(1 for _ in lessons.open()) if lessons.is_file() else 0

    rec["cannot"] = [
        "read a card face",
        "lock AP",
        "apply Noah's correction",
        "encode kernel slices that need judgment",
    ]
    rec["next"] = [
        "Unread plates stay ASK.",
        "Kernel is still a shell until K1.",
        "Grok turn required for card reading.",
    ]
    print("=== NEXT ===")
    for x in rec["next"]:
        print(" ", x)

    KB.mkdir(parents=True, exist_ok=True)
    text = json.dumps(rec, indent=2) + "\n"
    OUT.write_text(text)
    LAST.write_text(text)
    print("WROTE", OUT)
    if not rec["faces"].get("ok"):
        print("OVERSEER FAIL faces")
        return 1
    fails = [r for r in rec["roles"] if r.get("rc") not in (None, 0) and not r.get("skipped") and r.get("name") != "planner"]
    # planner rc=1 means OPEN plan steps — that is information, not a crash
    if fails:
        print("OVERSEER FAIL roles", fails)
        return 1
    return 0


def show() -> int:
    if not OUT.is_file():
        print("OVERSEER no run yet")
        return 1
    print(OUT.read_text())
    return 0


def main(argv: list[str]) -> int:
    cmd = argv[0] if argv else "once"
    if cmd == "once":
        return once()
    if cmd == "show":
        return show()
    print("usage: overseer.py once|show")
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
