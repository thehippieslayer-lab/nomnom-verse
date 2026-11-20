#!/usr/bin/env python3
"""Resolve the hi-res face. Never open 752 for reading.

  python3 scripts/face.py Ralph
  python3 scripts/face.py 45
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path("/workspace")
HI = ROOT / "artifacts" / "nomnomicon-fullset"
PUB = ROOT / "public" / "cards"


def find(q: str) -> Path:
    qn = (
        q.strip()
        .lower()
        .replace("'", "")
        .replace("'", "")
        .replace(" ", "-")
        .replace("_", "-")
    )
    num = re.fullmatch(r"\d+", qn)
    flat = re.sub(r"[^a-z0-9]", "", q.lower())
    cands: list[Path] = []
    for folder in (HI, PUB):
        if not folder.is_dir():
            continue
        for p in folder.glob("KS-BS-*.png"):
            name = p.name.lower()
            if num:
                if re.match(rf"ks-bs-{int(qn)}-", name):
                    cands.append(p)
            elif qn in name or (flat and flat in re.sub(r"[^a-z0-9]", "", name)):
                cands.append(p)
        if cands:
            break
    if not cands:
        raise FileNotFoundError(q)
    # Prefer exact card over "Nomkey-Lord" when query is Nomkey.
    def score(p: Path) -> tuple:
        stem = p.stem.lower()
        rest = re.sub(r"^ks-bs-\d+-", "", stem)
        exact = rest == qn or rest.startswith(qn + "-") and "lord" not in rest and "alt" not in rest
        return (0 if exact else 1, len(rest), p.name)
    cands.sort(key=score)
    return cands[0]


if __name__ == "__main__":
    p = find(" ".join(sys.argv[1:]))
    im = Image.open(p)
    print(p, im.size)
