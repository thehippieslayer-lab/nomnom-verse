#!/usr/bin/env python3
"""The full art (owner, 2026-12-05: "use them here and there as visual assets; credit the artists; use the full art in
play"): each picture in docs/nomnom/full-art.json, from the NomNomicon's Full Art Alley, fetched and saved as
public/fullart/<card file>.webp at 720 px wide. Outside public/cards, so it travels in a desktop patch.

Run: python3 scripts/full-art.py            (fetches what is missing)
     python3 scripts/full-art.py <dir>      (from originals already downloaded there, named as in the source URL)
"""
import glob, io, json, os, re, sys, urllib.request
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "public", "fullart")
os.makedirs(OUT, exist_ok=True)
data = json.load(open(os.path.join(ROOT, "docs", "nomnom", "full-art.json")))
faces = {int(re.search(r"KS-BS-(\d+)-", f).group(1)): os.path.splitext(os.path.basename(f))[0] for f in glob.glob(os.path.join(ROOT, "public", "cards", "md", "*.webp"))}
local = sys.argv[1] if len(sys.argv) > 1 else None
for a in data["art"]:
    dest = os.path.join(OUT, faces[a["n"]] + ".webp")
    if os.path.exists(dest) and not local:
        continue
    if local:
        raw = open(os.path.join(local, os.path.basename(a["source"])), "rb").read()
    else:
        req = urllib.request.Request(a["source"], headers={"User-Agent": "nomnom-table/1.0"})
        raw = urllib.request.urlopen(req, timeout=60).read()
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w = 720
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(dest, "WEBP", quality=82, method=6)
print(f"{len(data['art'])} full-art pictures in public/fullart/")
