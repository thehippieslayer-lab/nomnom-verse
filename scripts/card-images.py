# Card images for the table (owner, 2026-12-04: "crop just the card art for the board and in hand; the sidebar shows
# the full card when you need to read it"). From each face in public/cards (1630x2220 PNG, about 14 MB each in memory):
#   art/<name>.webp  the illustration (400 x 317), for the board and the hand
#   sm/<name>.webp   the whole face, small (320 px wide), for Sectors on the board and the card browser
#   md/<name>.webp   the whole face, readable (760 px wide), for the sidebar
# The full PNG stays for reading a card up close. Run after a face is added or replaced:
#   python3 -I scripts/card-images.py
import os, sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "cards")
# The illustration on a non-Sector face: below the name and class plates, above the hearts and the text box, left of
# the Gene icons and stat bubbles (fractions of the face).
ART = (0.10, 0.215, 0.84, 0.645)
# `art` alone regenerates only the illustrations.
ONLY = sys.argv[1] if len(sys.argv) > 1 else None
for sub in ("art", "sm", "md"):
    os.makedirs(os.path.join(ROOT, sub), exist_ok=True)
n = 0
for name in sorted(os.listdir(ROOT)):
    if not name.lower().endswith(".png"):
        continue
    base = name[:-4]
    im = Image.open(os.path.join(ROOT, name)).convert("RGBA")
    w, h = im.size
    x0, y0, x1, y1 = ART
    art = im.crop((round(x0 * w), round(y0 * h), round(x1 * w), round(y1 * h))).resize((400, 317), Image.LANCZOS)
    art.save(os.path.join(ROOT, "art", base + ".webp"), "WEBP", quality=80, method=6)
    n += 1
    if ONLY == "art":
        continue
    n -= 1
    im.resize((320, round(320 * h / w)), Image.LANCZOS).save(os.path.join(ROOT, "sm", base + ".webp"), "WEBP", quality=82, method=6)
    im.resize((760, round(760 * h / w)), Image.LANCZOS).save(os.path.join(ROOT, "md", base + ".webp"), "WEBP", quality=85, method=6)
    n += 1
print(f"{n} faces: art/, sm/, md/ written", file=sys.stderr)
