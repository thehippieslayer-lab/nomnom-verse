#!/usr/bin/env python3
"""Reader + kernel bugfix agent. Not a kernel-only stub.

  python3 scripts/bugfix.py
  python3 scripts/bugfix.py --kernel

Checks the plate reader (Ralph clone, wrong file, Nomkey genes, Agobo Tough Skin)
then optionally kernel tests. Failures go to docs/nomnom/kb/bugfix-last.json.
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
OUT = ROOT / "docs" / "nomnom" / "kb" / "bugfix-last.json"


def run(cmd: list[str]) -> dict:
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    return {
        "cmd": cmd,
        "rc": p.returncode,
        "stdout": (p.stdout or "")[-6000:],
        "stderr": (p.stderr or "")[-2000:],
    }


def main(argv: list[str]) -> int:
    banned = [
        ROOT / "scripts" / "look.py",
        ROOT / "scripts" / "_retired" / "look.py",
        ROOT / "artifacts" / "visual-train" / "look",
    ]
    for b in banned:
        if b.exists():
            print("CAPTIONER STILL HERE", b)
            return 1
    checks = [
        ["python3", "scripts/plate.py", "--prove"],
        ["python3", "scripts/face.py", "1"],
        ["python3", "scripts/plate.py", "Nomkey"],
        ["python3", "scripts/plate.py", "Agobo"],
    ]
    if "--kernel" in argv:
        checks.append(
            [
                "node",
                "--experimental-strip-types",
                "--test",
                "src/engine/kernel.test.ts",
            ]
        )
    results = []
    rc = 0
    for cmd in checks:
        r = run(cmd)
        results.append(r)
        print("$", *cmd, "rc", r["rc"])
        sys.stdout.write(r["stdout"][-1500:] if r["stdout"] else "")
        if r["rc"] != 0:
            rc = r["rc"]
            sys.stderr.write(r["stderr"][-1000:] if r["stderr"] else "")
    # face.py 1 must be Ralph file
    face_out = results[1]["stdout"]
    if "KS-BS-1-Ralph-Branch.png" not in face_out:
        print("BUG find(1) is not Ralph", face_out)
        rc = 1
        results.append({"cmd": "find(1)", "rc": 1, "stdout": face_out})
    rec = {
        "t": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "rc": rc,
        "checks": [{"cmd": r["cmd"], "rc": r["rc"]} for r in results],
        "why": "Debugger used to only run kernel tests. Reader clones were never a check.",
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rec, indent=2) + "\n")
    print("BUGFIX", "OK" if rc == 0 else "FAIL", OUT)
    return rc


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
