#!/usr/bin/env python3
"""Grok-side entry. The daemon overseer is scripts/overseer.py (run by home.py).

  python3 scripts/brain.py boot     # same pipeline as the home loop
  python3 scripts/brain.py miss 'pathfinder AP'
  python3 scripts/brain.py prove
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path("/workspace")


def run(cmd: list[str]) -> int:
    print("$", *cmd)
    return subprocess.run(cmd, cwd=ROOT).returncode


def boot() -> int:
    print("=== BRAIN boot → overseer (same as home daemon) ===")
    rc = run(["python3", "scripts/overseer.py", "once"])
    run(["python3", "scripts/home.py", "status"])
    return rc


def miss(q: str) -> int:
    rc = run(["python3", "scripts/kb.py", "q", q])
    if rc != 0:
        print("NEXT  web_search / browse_page / kb.py fetch <url> then kb.py add")
    return rc


def prove() -> int:
    return run(["python3", "scripts/debug.py"])


def main(argv: list[str]) -> int:
    cmd = argv[0] if argv else "boot"
    if cmd == "boot":
        return boot()
    if cmd == "miss":
        if len(argv) < 2:
            print("ASK  brain.py miss '<query>'")
            return 2
        return miss(" ".join(argv[1:]))
    if cmd == "prove":
        return prove()
    print("usage: brain.py boot | miss <q> | prove")
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
