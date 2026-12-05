#!/usr/bin/env python3
"""8-bit backdrops for the table, one per Sector (owner, 2026-12-05: "8bit backgrounds, use every sector as the vibe").

Each Sector's illustration (its face turned upright, the top part above the text boxes), with its name plate and side
pins painted out, cut down to a 192-pixel-wide picture of 32 colours: public/backdrops/<card number>.png, drawn on the
table with hard pixels. Run: python3 scripts/sector-backdrops.py
"""
import glob, os, re
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), "..", "public")
OUT = os.path.join(ROOT, "backdrops")
os.makedirs(OUT, exist_ok=True)
# Parts of the upright Sector face (fractions of width and height) that are frame, not art.
MASK = [(0.25, 0.04, 0.77, 0.17)] + [(x0, y, x0 + 0.1, y + 0.1) for x0 in (0.035, 0.865) for y in (0.135, 0.44)]
TOP = (0.05, 0.05, 0.95, 0.56)


def fill(img: Image.Image, boxes):
    """Paint the boxes out: each takes a wide blur of the art around it, blended in with soft edges."""
    a = np.asarray(img, dtype=np.float32)
    h, w = a.shape[:2]
    m = np.ones((h, w), dtype=np.float32)
    for x0, y0, x1, y1 in boxes:
        m[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = 0
    blur = lambda arr, r: np.asarray(Image.fromarray(arr).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32)
    est = np.zeros_like(a)
    for ch in range(3):
        kb = blur((a[..., ch] * m).astype(np.uint8), 30)
        mb = blur((m * 255).astype(np.uint8), 30) / 255
        est[..., ch] = kb / np.maximum(mb, 1e-3)
    soft = blur((m * 255).astype(np.uint8), 10) / 255  # 1 = art, 0 = painted out, soft between
    soft = np.minimum(soft, m + (1 - m) * soft)
    out = a * soft[..., None] + est * (1 - soft[..., None])
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


n = 0
for path in sorted(glob.glob(os.path.join(ROOT, "cards", "md", "KS-BS-*.webp"))):
    num = int(re.search(r"KS-BS-(\d+)-", path).group(1))
    if not 108 <= num <= 130:
        continue
    im = Image.open(path).convert("RGB").rotate(90, expand=True)
    w, h = im.size
    im = fill(im, MASK)
    im = im.crop((int(TOP[0] * w), int(TOP[1] * h), int(TOP[2] * w), int(TOP[3] * h)))
    small = im.resize((192, round(192 * im.size[1] / im.size[0])), Image.LANCZOS)
    small = small.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    small.save(os.path.join(OUT, f"{num}.png"), optimize=True)
    n += 1
print(f"{n} Sector backdrops written to public/backdrops/")
