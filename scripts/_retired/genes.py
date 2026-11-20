#!/usr/bin/env python3
"""Identify helix genes by template match, not shape words.

  python3 scripts/genes.py Ralph
  python3 scripts/genes.py --prove

Templates: artifacts/visual-train/gene-templates/book-*.png plus card chips
from Ralph (hunter, QR, reach) and Big Daddy (boost, reach).
Order is top-down under the helix. Unread stays ASK if score is weak.
Quick Reflexes is the lightning glyph. Hunter is the beast-head glyph. Not claws.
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
HI = ROOT / "artifacts" / "nomnomicon-fullset"
TPL = ROOT / "artifacts" / "visual-train" / "gene-templates"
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

NOT_GENES = {"piercing", "evasive-maneuvers", "stun"}


def _gray(im: Image.Image, n: int = 96) -> np.ndarray:
    g = np.array(im.convert("L").resize((n, n)), dtype=float)
    g -= g.mean()
    d = np.linalg.norm(g)
    return g / d if d else g


def _ncc(a: np.ndarray, b: np.ndarray) -> float:
    return float((a.ravel() @ b.ravel()))


def load_templates() -> dict[str, list[np.ndarray]]:
    out: dict[str, list[np.ndarray]] = {k: [] for k in ORDER}
    book = TPL / "book400"
    for p in list(TPL.glob("card-*.png")) + list(book.glob("*.png")):
        if p.parent == book and p.stem not in ORDER:
            continue
        stem = p.stem
        name = stem[len("card-") :] if stem.startswith("card-") else stem
        if name.startswith("reach"):
            name = "reach"
        if name in out:
            out[name].append(_gray(Image.open(p)))
    return out


TEMPLATES = load_templates()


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
    pad = 20
    sx0 = max(0, x0 - pad)
    sx1 = min(W, x1 + pad)
    sy0 = max(0, y0)
    sy1 = min(H, y1 + 520)
    return Image.fromarray(a[sy0:sy1, sx0:sx1])


def icon_blobs(strip: Image.Image) -> list[Image.Image]:
    a = np.array(strip.convert("RGB"))
    H, W, _ = a.shape
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    pale = (r + g + b) > 220
    vis = np.zeros(pale.shape, bool)
    blobs = []
    for y in range(H):
        xs = np.where(pale[y])[0]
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
            cy = (y0 + y1) / 2
            if cy < H * 0.18:
                continue  # helix itself
            cx = (x0 + x1) / 2
            blobs.append((y0, x0, x1, y1, cx, (y1 - y0)))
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
    chips = []
    for y0, x0, x1, y1, cx, bh in col[:5]:
        chips.append(
            strip.crop((max(0, x0 - 6), max(0, y0 - 6), min(W, x1 + 6), min(H, y1 + 6)))
        )
    return chips


def identify_chip(chip: Image.Image) -> tuple[str | None, float]:
    g = _gray(chip)
    best, sc = None, -1.0
    for name, tpls in TEMPLATES.items():
        for t in tpls:
            s = _ncc(g, t)
            if s > sc:
                sc, best = s, name
    if sc < 0.70:
        return None, sc
    return best, sc


def read_genes(path: Path) -> dict:
    strip = helix_strip(path)
    if strip is None:
        return {"genes": [], "why": "no-helix", "scores": []}
    chips = icon_blobs(strip)
    names, scores = [], []
    for c in chips:
        n, s = identify_chip(c)
        scores.append(round(s, 3))
        if n:
            names.append(n)
    return {"genes": names, "scores": scores, "n_icons": len(chips)}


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
    vision = read_genes(path)
    owner = [g for g in (lock.get("genetics") or []) if g not in NOT_GENES]
    if "genetics" in lock:
        return {
            "id": cid,
            "source": "owner",
            "genes": owner,
            "vision": vision["genes"],
            "scores": vision.get("scores"),
            "agree": vision["genes"] == owner,
        }
    if not vision["genes"] or any(s < 0.55 for s in vision.get("scores") or [0]):
        return {
            "id": cid,
            "source": "ask",
            "genes": None,
            "vision": vision["genes"],
            "why": "weak match — ASK, do not name by shape",
        }
    return {"id": cid, "source": "ask", "genes": None, "vision": vision["genes"], "why": "unread"}


def prove() -> int:
    bad = 0
    n = 0
    for cid, lock in LOCKS.items():
        if "genetics" not in lock:
            continue
        want = [g for g in lock["genetics"] if g not in NOT_GENES]
        num = cid.split("-")[-1]
        hits = list(HI.glob(f"KS-BS-{num}-*.png"))
        if not hits:
            continue
        n += 1
        got = read_genes(hits[0])["genes"]
        ok = got == want
        if not ok:
            bad += 1
        print(("OK" if ok else "NO"), lock.get("name"), "want", want, "got", got)
    print("PROVE", n - bad, "/", n)
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK name or --prove")
        return 2
    print(json.dumps(resolve(" ".join(argv)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
