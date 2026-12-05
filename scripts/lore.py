#!/usr/bin/env python3
"""The lore (owner, 2026-12-05: "for more NomNom vibe: read all the lore and pull images from
thenomnomicon.com/category/lore/"): the 29 lore posts of the NomNomicon, as read on 2026-12-05 into
docs/nomnom/lore/posts.json (a browser reads the category and each post: title, date, text, images).

This keeps each post's text (not the site's own "Related" links) and its images that the table does not already have
(card scans and the Full Art Alley pictures are left out), saved as public/lore/<slug>-<k>.webp (at most 900 px; an
animated GIF stays animated), and writes src/data/lore.json for the table's codex.

Run: python3 scripts/lore.py
"""
import io, json, os, re, urllib.request
from PIL import Image, ImageSequence

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT = os.path.join(ROOT, "public", "lore")
os.makedirs(OUT, exist_ok=True)
posts = json.load(open(os.path.join(ROOT, "docs", "nomnom", "lore", "posts.json")))

# The cards each entry is about (by card number), read from the posts.
CARDS = {
    "phoebe-dragonsong": [134], "amos-saurus": [3, 153, 142], "scytheratops": [39, 115], "mugi": [2, 79], "big-red": [79, 2],
    "peanut-the-runty-kaiju": [23, 155], "nomnom-races-fishdon": [10], "belmonti": [8, 108, 101], "bugadon": [40, 150, 140],
    "doka-the-wild": [149], "world-of-nomnom-roles": [], "ziegler-the-nothing-race": [12, 8], "udoni-the-slimernaut-chef": [11],
    "king-regulos-the-monarch-of-destruction": [19], "grand-azura": [29], "arthur-colbys-roland-1-discovery-tier": [136], "agobo": [51],
    "mist-howlers": [60, 61], "the-dawn-tree": [20, 22, 117, 118, 119], "sword-head": [30, 76], "zoe-branch": [6, 111, 97],
    "lightmarin": [131], "asterex": [17], "nomnom-race-modder": [18, 157], "nomnom-lore-part-5": [1, 162, 143, 87],
    "nomnom-lore-part-4": [1, 3, 6, 9], "nomnom-lore-part-3": [], "nomnom-lore-part-2": [59], "nomnom-lore": [40],
}
# Which part of the world an entry belongs to, for the codex's sections.
KIND = {
    "nomnom-races-fishdon": "Races", "ziegler-the-nothing-race": "Races", "nomnom-race-modder": "Races", "nomnom-lore-part-4": "Races",
    "world-of-nomnom-roles": "The World", "nomnom-lore": "The World",
    "scytheratops": "Nomsters & Kaiju", "peanut-the-runty-kaiju": "Nomsters & Kaiju", "bugadon": "Nomsters & Kaiju", "king-regulos-the-monarch-of-destruction": "Nomsters & Kaiju",
    "grand-azura": "Nomsters & Kaiju", "agobo": "Nomsters & Kaiju", "mist-howlers": "Nomsters & Kaiju", "the-dawn-tree": "Nomsters & Kaiju", "sword-head": "Nomsters & Kaiju",
    "lightmarin": "Nomsters & Kaiju", "asterex": "Nomsters & Kaiju", "nomnom-lore-part-3": "Nomsters & Kaiju", "nomnom-lore-part-2": "Nomsters & Kaiju",
    "arthur-colbys-roland-1-discovery-tier": "Nomsters & Kaiju", "big-red": "Hunters & Heroes",
}
SKIP_TEXT = re.compile(r"^(Related|Tap/Click to zoom.*)$")


def original(src: str) -> str:
    """The uploaded file itself: no image proxy, no size suffix, no query."""
    u = re.sub(r"^https://i\d\.wp\.com/", "https://", src).split("?")[0]
    return re.sub(r"-\d+x\d+(\.[a-zA-Z]+)$", r"\1", u)


def skip_image(u: str) -> bool:
    name = os.path.basename(u)
    if re.match(r"KS-BS-\d+", name):
        return True  # a card scan: the table has the faces
    if "/2025/01/" in u and re.match(r"(Ralph-Branch|Amos-Saurus|Zoe-Branch|Chikinhead|Mugi|Big-Read|Doka|Bugadon|Peanut)(-scaled)?\.(png|jpe?g)$", name):
        return True  # in the Full Art Alley: public/fullart has it
    return False


def save(raw: bytes, dest: str):
    im = Image.open(io.BytesIO(raw))
    frames = getattr(im, "n_frames", 1)
    # An animation: smaller, and every other frame of a long one (twice as long each), to keep the download light.
    scale = min(1, (480 if frames > 1 else 900) / max(im.size))
    size = (max(1, round(im.width * scale)), max(1, round(im.height * scale)))
    if frames > 1:
        step = 2 if frames > 40 else 1
        all_frames = [f.copy() for f in ImageSequence.Iterator(im)]
        fr = [f.convert("RGBA").resize(size, Image.LANCZOS) for f in all_frames[::step]]
        durs = [f.info.get("duration", 80) * step for f in all_frames[::step]]
        fr[0].save(dest, "WEBP", save_all=True, append_images=fr[1:], duration=durs, loop=0, quality=55, method=4)
    else:
        im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB").resize(size, Image.LANCZOS).save(dest, "WEBP", quality=80, method=6)


entries = []
for p in posts:
    slug = p["url"].rstrip("/").split("/")[-1]
    title = p["title"].rstrip("!").strip()
    text = [{"h": x["tag"] in ("h2", "h3", "h4"), "t": x["text"]} for x in p["paras"] if not SKIP_TEXT.match(x["text"])]
    # A heading that only repeats the title says nothing.
    text = [x for x in text if not (x["h"] and x["t"].rstrip("!").strip().lower() in (title.lower(), "meet " + title.lower()))]
    images, seen = [], set()
    for img in p["imgs"]:
        u = original(img["src"])
        if u in seen or skip_image(u):
            continue
        seen.add(u)
        dest = os.path.join(OUT, f"{slug}-{len(images) + 1}.webp")
        if not os.path.exists(dest):
            try:
                raw = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "nomnom-table/1.0"}), timeout=60).read()
                save(raw, dest)
            except Exception as e:  # noqa: BLE001
                print("could not fetch", u, e)
                continue
        images.append({"src": f"/lore/{slug}-{len(images) + 1}.webp", "from": u})
    entries.append({"slug": slug, "title": title, "date": p["date"][:10], "url": p["url"], "kind": KIND.get(slug, "Hunters & Heroes"),
                    "cards": CARDS.get(slug, []), "text": text, "images": images})
json.dump(entries, open(os.path.join(ROOT, "src", "data", "lore.json"), "w"), indent=1, ensure_ascii=False)
print(f"{len(entries)} entries, {sum(len(e['images']) for e in entries)} images in public/lore/")
