#!/usr/bin/env python3
"""Whole-face look sheet. 1630 only. Owner lock first. Does not invent a plate.

  python3 scripts/read_card.py Ralph
  python3 scripts/read_card.py 46

Crops are for *looking*. Captioner text is not a lock.
Landmarks: owner + rulebook p04 (hearts art-BL, helix TR, stats vertical along box, AP on parchment frame TR).
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path("/workspace")
OUT = ROOT / "artifacts" / "visual-train" / "reads"
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())
ATLAS = ROOT / "artifacts" / "visual-train" / "book-icons"

# Fractions of 1630×2220. Owner landmarks.
ZONES = {
    "cost": (0.00, 0.00, 0.58, 0.11),
    "genes": (0.86, 0.00, 1.00, 0.42),
    "hearts": (0.00, 0.36, 0.18, 0.52),
    "name": (0.06, 0.45, 0.80, 0.57),
    "ap": (0.58, 0.50, 0.92, 0.64),
    "text": (0.06, 0.54, 0.84, 0.93),
    "stats": (0.82, 0.56, 1.00, 0.98),
}


def find_face(q: str) -> Path:
    r = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "face.py"), q],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if r.returncode != 0:
        raise FileNotFoundError(q + " " + r.stderr)
    path = r.stdout.strip().split()[0]
    return Path(path)


def owner_for(path: Path) -> tuple[str, dict | None]:
    m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    key = f"ks-bs-{m.group(1)}" if m else ""
    return key, (LOCKS.get("cards") or {}).get(key)


def crop(im: Image.Image, box: tuple[float, float, float, float]) -> Image.Image:
    w, h = im.size
    x0, y0, x1, y1 = box
    return im.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1)))


def overlay(im: Image.Image) -> Image.Image:
    vis = im.copy().convert("RGB")
    d = ImageDraw.Draw(vis, "RGBA")
    w, h = vis.size
    colors = {
        "cost": (0, 200, 80, 80),
        "genes": (220, 40, 200, 80),
        "hearts": (220, 30, 30, 80),
        "name": (255, 220, 0, 70),
        "ap": (40, 120, 255, 90),
        "text": (255, 255, 255, 30),
        "stats": (255, 140, 0, 80),
    }
    for name, (x0, y0, x1, y1) in ZONES.items():
        box = (int(w * x0), int(h * y0), int(w * x1), int(h * y1))
        d.rectangle(box, outline=colors[name][:3] + (255,), width=6)
        d.text((box[0] + 8, box[1] + 8), name, fill=colors[name][:3])
    return vis


def main(q: str) -> int:
    path = find_face(q)
    im = Image.open(path).convert("RGBA")
    if im.size != (1630, 2220):
        print("FAIL not 1630", path, im.size)
        return 1
    key, own = owner_for(path)
    dest = OUT / path.stem
    dest.mkdir(parents=True, exist_ok=True)
    overlay(im).convert("RGB").save(dest / "overlay.jpg", quality=90)
    saved = []
    for name, box in ZONES.items():
        c = crop(im, box).convert("RGB")
        fp = dest / f"{name}.png"
        c.save(fp)
        saved.append(f"{name} {c.size}")
    print("CROPS", ", ".join(saved))
    print("FACE", path, im.size)
    print("OUT", dest)
    print("ATLAS", ATLAS / "gene-atlas.jpg")
    if own:
        print("OWNER", key, own.get("name"), "type=", own.get("type"), "AP=", own.get("baseAP", "ASK"))
        for f in ("callingCost", "callingColor", "hearts", "move", "power", "dp", "genetics", "text"):
            if f in own:
                print(f"  {f}: {own[f]}")
        print("LOOK at overlay + crops. Do not caption over owner.")
    else:
        print("NO OWNER", key, "— stillAsk. Look at overlay. Do not invent AP.")
        print("ASK  if header pips or genes are unclear.")
    return 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: read_card.py <name|number>")
        raise SystemExit(2)
    raise SystemExit(main(" ".join(sys.argv[1:])))
