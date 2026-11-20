#!/usr/bin/env python3
"""Run kernel tests. Store the verdict in the KB. Do not mask failures.

  python3 scripts/debug.py
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
OUT = ROOT / "docs" / "nomnom" / "kb" / "debug-last.json"


def main() -> int:
    cmd = [
        "node",
        "--experimental-strip-types",
        "--test",
        "src/engine/kernel.test.ts",
    ]
    p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    rec = {
        "t": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "cmd": cmd,
        "rc": p.returncode,
        "stdout": (p.stdout or "")[-4000:],
        "stderr": (p.stderr or "")[-2000:],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(rec, indent=2) + "\n")
    sys.stdout.write(p.stdout or "")
    sys.stderr.write(p.stderr or "")
    if p.returncode != 0:
        sys.path.insert(0, str(ROOT / "scripts"))
        from kb import add

        add(
            "debug-last-fail",
            "Last kernel test failure",
            ["debug", "kernel", "error"],
            rec["stdout"] + "\n" + rec["stderr"],
            "debug.py",
        )
        print("DEBUG FAIL stored in KB")
        return p.returncode
    print("DEBUG OK", OUT)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
