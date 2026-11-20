#!/usr/bin/env python3
"""Scoreboard that is not a wrap trophy.

  python3 scripts/score.py show
  python3 scripts/score.py add --kind win|scar|meta --why '…'

win  = honest work: queue actually moved, OR Noah asked and the answer did not invent.
meta = unused (honesty is a win).
scar = invent, default AP, wrap-around-queue, claiming done when ASK.
Honesty is always required. Honesty is a win. Wrap-theater is a scar.
Wrap / 13/13 / a fake-done paragraph is never a win.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
LOG = ROOT / "docs" / "nomnom" / "kb" / "score.jsonl"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def add(kind: str, why: str) -> int:
    if kind not in ("win", "scar", "meta"):
        print("ASK  kind win|scar|meta")
        return 2
    LOG.parent.mkdir(parents=True, exist_ok=True)
    rec = {"t": now(), "kind": kind, "why": why}
    with LOG.open("a") as f:
        f.write(json.dumps(rec) + "\n")
    print("SCORE", kind, why[:120])
    return 0


def show() -> int:
    rows = []
    if LOG.is_file():
        for line in LOG.read_text().splitlines():
            if line.strip():
                rows.append(json.loads(line))
    c = Counter(r["kind"] for r in rows)
    print(f"WINS {c['win']}  SCARS {c['scar']}  n={len(rows)}")
    print("Honesty is a win. Inventing done is a scar.")
    for r in rows[-12:]:
        print(f"  {r['t']}  {r['kind']:4}  {r['why'][:100]}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("show")
    a = sub.add_parser("add")
    a.add_argument("--kind", required=True)
    a.add_argument("--why", required=True)
    args = ap.parse_args()
    if args.cmd == "show":
        return show()
    if args.cmd == "add":
        return add(args.kind, args.why)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
