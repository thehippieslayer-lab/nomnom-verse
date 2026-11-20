#!/usr/bin/env python3
"""Gene glyphs from the rulebook (p23/p24 circles), matched to helix icons on a 1630 face.

  python3 scripts/symbols.py Ralph
  python3 scripts/symbols.py --prove

Templates are artifacts/visual-train/symbols/*.png — the printed book icons.
Not Ralph 64px chips. Not title-word crops. Helix first, icons top-down.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from face import find  # noqa: E402

HI = ROOT / "artifacts" / "nomnomicon-fullset"
SYM = ROOT / "artifacts" / "visual-train" / "symbols"
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]

ORDER = [
    "boost",
    "defense-mechanism",
    "digger",
    "focus",
    "flying",
    "genius",
    "hunter",
    "imposing",
    "long-range",
    "nimble",
    "quick-reflexes",
    "reach",
    "siphon",
    "tough-skin",
]
THRESH = 0.55


def _gray(im: Image.Image, n: int = 96) -> np.ndarray:
    g = np.array(im.convert("L").resize((n, n)), dtype=float)
    g -= g.mean()
    d = np.linalg.norm(g)
    return g / d if d else g


def _ncc(a: np.ndarray, b: np.ndarray) -> float:
    return float((a.ravel() @ b.ravel()))


def load_book() -> dict[str, np.ndarray]:
    out = {}
    for name in ORDER:
        p = SYM / f"{name}.png"
        if p.is_file():
            out[name] = _gray(Image.open(p))
    if len(out) != 14:
        raise SystemExit(f"symbol library {len(out)}/14 in {SYM}")
    return out


BOOK = load_book()


def cid_of(path: Path) -> str:
    m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    return f"ks-bs-{m.group(1)}" if m else ""


def helix_strip(path: Path) -> Image.Image | None:
    a = np.array(Image.open(path).convert("RGB"))
    H, W, _ = a.shape
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    mask = (r > 160) & (g > 90) & (g < 200) & (b < 120) & (r > g) & (r > b + 40)
    mask[:, : int(W * 0.70)] = False
    mask[int(H * 0.45) :] = False
    vis = np.zeros(mask.shape, bool)
    best = None
    ys, xs = np.where(mask)
    for y, x in zip(ys, xs):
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
        if len(pts) < 400:
            continue
        if best is None or len(pts) > best[0]:
            py = [p[0] for p in pts]
            px = [p[1] for p in pts]
            best = (len(pts), min(px), min(py), max(px), max(py))
    if not best:
        return None
    _, x0, y0, x1, y1 = best
    sx0, sx1 = max(0, x0 - 20), min(W, x1 + 20)
    sy0, sy1 = max(0, y0), min(H, y1 + 520)
    return Image.fromarray(a[sy0:sy1, sx0:sx1])


def icon_blobs(strip: Image.Image) -> list[Image.Image]:
    a = np.array(strip.convert("RGB"))
    H, W, _ = a.shape
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    pale = (r + g + b) > 220
    vis = np.zeros(pale.shape, bool)
    blobs = []
    for y in range(H):
        for x in np.where(pale[y])[0]:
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
                    if 0 <= ny < H and 0 <= nx < W and pale[ny, nx] and not vis[ny, nx]:
                        vis[ny, nx] = True
                        stack.append((ny, nx))
            if len(pts) < 80:
                continue
            py = [p[0] for p in pts]
            px = [p[1] for p in pts]
            y0, y1, x0, x1 = min(py), max(py), min(px), max(px)
            bw, bh = x1 - x0 + 1, y1 - y0 + 1
            if not (25 <= bw <= 120 and 25 <= bh <= 120):
                continue
            if (y0 + y1) / 2 < H * 0.18:
                continue
            blobs.append((y0, x0, x1, y1, (x0 + x1) / 2))
    if not blobs:
        return []
    blobs.sort(key=lambda z: z[4])
    clusters: list[list] = []
    for b in blobs:
        if clusters and abs(b[4] - clusters[-1][-1][4]) < 28:
            clusters[-1].append(b)
        else:
            clusters.append([b])
    mid = W / 2
    clusters.sort(key=lambda c: (abs(sum(z[4] for z in c) / len(c) - mid), -len(c)))
    col = sorted(clusters[0])
    return [
        strip.crop((max(0, x0 - 6), max(0, y0 - 6), min(W, x1 + 6), min(H, y1 + 6)))
        for y0, x0, x1, y1, _ in col[:5]
    ]


def identify(chip: Image.Image) -> tuple[str | None, float]:
    g = _gray(chip)
    best, sc = None, -1.0
    for name, t in BOOK.items():
        s = _ncc(g, t)
        if s > sc:
            sc, best = s, name
    if sc < THRESH:
        return None, sc
    return best, sc


def read_genes(path: Path) -> dict:
    strip = helix_strip(path)
    if strip is None:
        return {"genes": [], "scores": [], "n_icons": 0, "why": "no-helix"}
    chips = icon_blobs(strip)
    names, scores = [], []
    for c in chips:
        n, s = identify(c)
        scores.append(round(s, 3))
        if n:
            names.append(n)
    return {"genes": names, "scores": scores, "n_icons": len(chips)}


def resolve(q: str) -> dict:
    path = find(q)
    cid = cid_of(path)
    lock = LOCKS.get(cid) or {}
    vision = read_genes(path)
    owner = lock.get("genetics") if "genetics" in lock else None
    return {
        "id": cid,
        "file": str(path),
        "source": "owner" if owner is not None else "vision",
        "genes": owner if owner is not None else vision["genes"] or "ASK",
        "vision": vision["genes"],
        "scores": vision.get("scores"),
        "agree": owner is not None and vision["genes"] == owner,
    }


def prove() -> int:
    bad = 0
    n = 0
    print("leave-one-out vs BOOK glyphs only (locks check vision, not copied from Ralph chips)")
    for cid, lock in LOCKS.items():
        if "genetics" not in lock:
            continue
        want = lock["genetics"] or []
        path = find(cid.split("-")[-1])
        got = read_genes(path)
        n += 1
        ok = got["genes"] == want
        mark = "OK" if ok else "NO"
        if not ok:
            bad += 1
        print(mark, lock.get("name"), "want", want, "got", got["genes"], got.get("scores"))
    print("PROVE", n - bad, "/", n)
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK a name or --prove")
        return 2
    print(json.dumps(resolve(" ".join(argv)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
