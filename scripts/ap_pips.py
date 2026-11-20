#!/usr/bin/env python3
"""Header AP by finding circular blue pips on the parchment FRAME, not a crop grid.

  python3 scripts/ap_pips.py Ralph
  python3 scripts/ap_pips.py --prove

Owner lock beats this count. Unread stays ASK. Items/events/relics/sectors = 0 by law.
Meowdew is a known miss (sees 1, owner 2) — do not 'fix' the lock.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path("/workspace")
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]
CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]
HI = ROOT / "artifacts" / "nomnomicon-fullset"


def _blobs(path: Path) -> list[tuple[float, float, int]]:
    a = np.array(Image.open(path).convert("RGB"))
    H, W, _ = a.shape
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    mask = (b > 130) & (b > r + 20) & (b > g - 10) & (g > 60) & (r < 180)
    mask[: int(H * 0.50)] = False
    vis = np.zeros(mask.shape, bool)
    out: list[tuple[float, float, int]] = []
    for y in range(int(H * 0.50), H):
        xs = np.where(mask[y])[0]
        for x in xs:
            if vis[y, x]:
                continue
            stack = [(y, x)]
            vis[y, x] = True
            pts: list[tuple[int, int]] = []
            while stack:
                cy, cx = stack.pop()
                pts.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < H and 0 <= nx < W and mask[ny, nx] and not vis[ny, nx]:
                        vis[ny, nx] = True
                        stack.append((ny, nx))
            n = len(pts)
            if n < 120 or n > 4500:
                continue
            py = [p[0] for p in pts]
            px = [p[1] for p in pts]
            bw = max(px) - min(px) + 1
            bh = max(py) - min(py) + 1
            if not (30 <= bw <= 100 and 30 <= bh <= 100):
                continue
            if max(bw, bh) / max(1, min(bw, bh)) > 1.55:
                continue
            circ = n / (3.1416 * (max(bw, bh) / 2) ** 2 + 1)
            if circ < 0.40:
                continue
            cx = sum(px) / n
            cy = sum(py) / n
            if cx < W * 0.60:
                continue
            if cy < H * 0.55 or cy > H * 0.82:
                continue
            out.append((cx, cy, n))
    return out


def green_cost(path: Path) -> int:
    """Green calling-cost circles in the row under the name.

    Proved against locks: Mugi 2, Leroy 3, Big Red 5, Ralph 2, Dragon Scale 4.
    """
    a = np.array(Image.open(path).convert("RGB"))
    r, g, b = (a[:, :, i].astype(int) for i in range(3))
    band = np.zeros(r.shape, bool)
    band[310:372, 120:420] = True
    green = band & (g > 145) & (g > r + 35) & (g > b + 25)
    col = green.sum(axis=0)
    groups = 0
    on = False
    width = 0
    mass = 0
    for x in range(120, 420):
        if col[x] > 15:
            if not on:
                on = True
                width = 1
                mass = int(col[x])
            else:
                width += 1
                mass += int(col[x])
        elif on:
            if 16 <= width <= 42 and mass >= 1200:
                groups += 1
            on = False
            width = 0
            mass = 0
    if on and 16 <= width <= 42 and mass >= 1200:
        groups += 1
    return groups


def _color_groups(mask: np.ndarray, x0: int = 120, x1: int = 460) -> int:
    col = mask.sum(axis=0)
    n = 0
    on = False
    width = 0
    mass = 0
    for x in range(x0, x1):
        if col[x] > 12:
            if not on:
                on = True
                width = 1
                mass = int(col[x])
            else:
                width += 1
                mass += int(col[x])
        elif on:
            if 14 <= width <= 48 and mass >= 400:
                n += 1
            on = False
            width = 0
            mass = 0
    if on and 14 <= width <= 48 and mass >= 400:
        n += 1
    return n


def cost_colors(path: Path) -> dict:
    """Pips under the category icon.

    Green is XP. Red is DP. Yellow is Pathfinder only together with the
    reminder in the text. A yellow count without that reminder is not a
    Pathfinder mark.

    A yellow pip in this row is about (248, 215, 50): R and G nearly equal.
    The slot after the last pip is gold frame, about (251, 186, 90), where R
    and G differ by about 65. That gold is on Ralph, who has no third pip.
    It is not a pip. abs(r - g) < 50 is what keeps it out. Do not loosen it.
    An image caption is not a count. It said 3 on Sabregryph (2) and on
    Shrompy (1).

    Counts proved: Mugi 2 green, Leroy 3, Big Red 5, Ralph 2, Dragon Scale 4,
    Yokey 1 red, Nomkey 1 red, Televine 3 red, Rocksnout 2 red, Sabregryph 2
    yellow, Shrompy 1 yellow, Peanut 3 yellow, Dawntree Guardian 2 yellow.
    """
    a = np.array(Image.open(path).convert("RGB"))
    r, g, b = (a[:, :, i].astype(int) for i in range(3))
    band = np.zeros(r.shape, bool)
    band[310:372, 120:460] = True
    green = band & (g > 145) & (g > r + 35) & (g > b + 25)
    yellow = (
        band
        & (r > 170)
        & (g > 140)
        & (b < 100)
        & (g > b + 60)
        & (r > b + 70)
        # Gold frame in the next slot is ~(251, 186, 90). A pip is ~(248, 215, 50).
        & (np.abs(r - g) < 50)
        & ~green
    )
    red = band & (r > 160) & (g < 90) & (b < 90)
    return {
        "green": _color_groups(green),
        "red": _color_groups(red),
        "yellow": _color_groups(yellow),
    }


def inner_blue(path: Path) -> int:
    """Small blue pips inside the ability text. Not the large header pips.

    Medkit is 1. That is the activate cost of the granted ability.
    Televine's two pips are 58px tall, so the height cap is 64, not 55.
    """
    a = np.array(Image.open(path).convert("RGB"))
    h, w, _ = a.shape
    r, g, b = (a[:, :, i].astype(int) for i in range(3))
    mask = (b > 140) & (b > r + 25) & (b > g) & (g > 50) & (r < 190)
    vis = np.zeros(mask.shape, bool)
    count = 0
    ys, xs = np.where(mask)
    for y, x in zip(ys, xs):
        if vis[y, x]:
            continue
        stack = [(int(y), int(x))]
        vis[y, x] = True
        pts: list[tuple[int, int]] = []
        while stack:
            cy, cx = stack.pop()
            pts.append((cy, cx))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not vis[ny, nx]:
                    vis[ny, nx] = True
                    stack.append((ny, nx))
        n = len(pts)
        if not (500 <= n <= 1600):
            continue
        py = [p[0] for p in pts]
        px = [p[1] for p in pts]
        bw = max(px) - min(px) + 1
        bh = max(py) - min(py) + 1
        cx = sum(px) / n
        cy = sum(py) / n
        if 1650 <= cy <= 1980 and cx < 1200 and 28 <= bw <= 55 and 28 <= bh <= 64:
            count += 1
    return count


def count_header_ap(path: Path) -> int | None:
    blobs = _blobs(path)
    if not blobs:
        return None
    blobs.sort(key=lambda z: z[1])
    rows: list[list[tuple[float, float, int]]] = []
    for b in blobs:
        if not rows or abs(b[1] - rows[-1][0][1]) > 40:
            rows.append([b])
        else:
            rows[-1].append(b)
    scored = []
    for row in rows:
        row = sorted(row, key=lambda z: z[0])
        kept = [row[0]]
        for b in row[1:]:
            if b[0] - kept[-1][0] >= 40:
                kept.append(b)
        if not (1 <= len(kept) <= 5):
            continue
        areas = [z[2] for z in kept]
        if max(areas) > 1.8 * min(areas):
            continue
        mean_a = sum(areas) / len(areas)
        mean_y = sum(z[1] for z in kept) / len(kept)
        scored.append((abs(mean_a - 2480), -len(kept), -mean_y, len(kept)))
    if not scored:
        return None
    scored.sort()
    return scored[0][3]


def resolve(q: str) -> dict:
    r = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "face.py"), q],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if r.returncode != 0:
        return {"ask": True, "why": "no-face"}
    path = Path(r.stdout.strip().split()[0])
    m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    cid = f"ks-bs-{m.group(1)}" if m else ""
    lock = LOCKS.get(cid) or {}
    cat = CAT.get(cid) or {}
    has = cat.get("hasHeaderAP")
    if has is False:
        return {"id": cid, "path": str(path), "ap": 0, "source": "law", "vision": None}
    vision = count_header_ap(path)
    if lock.get("baseAP") is not None:
        return {
            "id": cid,
            "path": str(path),
            "ap": lock["baseAP"],
            "source": "owner",
            "vision": vision,
            "agree": vision == lock["baseAP"],
        }
    return {
        "id": cid,
        "path": str(path),
        "ap": None,
        "source": "ask",
        "vision": vision,
        "why": "unread — vision is a hint, not a lock. Never default 2.",
    }


def prove() -> int:
    bad = 0
    n = 0
    for cid, lock in LOCKS.items():
        ap = lock.get("baseAP")
        has = CAT.get(cid, {}).get("hasHeaderAP")
        if ap is None:
            if has is False:
                ap = 0
            else:
                continue
        num = cid.split("-")[-1]
        hits = list(HI.glob(f"KS-BS-{num}-*.png"))
        if not hits:
            continue
        n += 1
        got = 0 if has is False else count_header_ap(hits[0])
        if got != ap:
            bad += 1
            print("NO", lock.get("name"), "expect", ap, "got", got)
    print("PROVE", n - bad, "/", n)
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK name or --prove")
        return 2
    d = resolve(" ".join(argv))
    print(json.dumps(d, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
