# The faces on the board's markers (owner, 2026-12-05: "for the character pips that go on the Sectors and move, make a
# crop of the face of each character"). docs/nomnom/face-crops.json gives, for each Champion, Nomster and Boss, where
# its face is in the illustration (public/cards/art/<name>.webp, made by card-images.py): the centre (x, y, as parts of
# the width and height) and the size of the square around it (a part of the height). Chosen by eye from the art.
#   python3 -I scripts/face-crops.py        writes public/cards/face/<name>.webp, 128 x 128
import json, os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
crops = json.load(open(os.path.join(ROOT, "docs/nomnom/face-crops.json")))
cards = {}
for line in open(os.path.join(ROOT, "docs/nomnom/faces.jsonl")):
    f = json.loads(line)
    cards[f["n"]] = f["file"]
out = os.path.join(ROOT, "public/cards/face")
os.makedirs(out, exist_ok=True)
n = 0
for cid, c in crops.items():
    num = int(cid.split("-")[2])
    alt = cid.endswith("-alt")
    name = cards.get(num)
    if not name:
        print("no face file for", cid, file=sys.stderr)
        continue
    base = os.path.splitext(name)[0]
    src = os.path.join(ROOT, "public/cards/art", base + ".webp")
    im = Image.open(src).convert("RGB")
    w, h = im.size
    side = c["size"] * h
    cx, cy = c["x"] * w, c["y"] * h
    # Kept inside the picture: a face near an edge is cropped a little off-centre rather than padded.
    x0 = min(max(0, cx - side / 2), w - side)
    y0 = min(max(0, cy - side / 2), h - side)
    im.crop((round(x0), round(y0), round(x0 + side), round(y0 + side))).resize((128, 128), Image.LANCZOS).save(os.path.join(out, base + ".webp"), "WEBP", quality=82, method=6)
    n += 1
print(f"{n} faces written to public/cards/face/", file=sys.stderr)
