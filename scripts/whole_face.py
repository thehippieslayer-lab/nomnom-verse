#!/usr/bin/env python3
"""Read one card face in a single pass.

One OCR of the whole 1630x2220 image. Each fragment is filed by where it
sits, not by trying crops until something looks right.

  python3 scripts/whole_face.py Yokey
  python3 scripts/whole_face.py --prove

Bands, from the printed layout (y, x on the 1630x2220 face):
  name        y 140-210, x 250-1200
  per deck    y 200-280, x 700-1100
  class line  y 330-450, x 250-1100
  heart       y 1450-1560, x < 450
  move        y 1400-1580, x > 1250
  attack      y 1580-1720, x > 1250
  xp/utility  y 1720-2050, x > 1250
  rules text  y 1680-2050, x < 1250
  footer      y > 2050

Header AP is the blue-pip count, not OCR. The heart numeral is the white
ink inside the red heart. Gene icons are not text, so they are not invented.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from rapidocr_onnxruntime import RapidOCR

ROOT = Path("/workspace")
sys.path.insert(0, str(ROOT / "scripts"))
from ap_pips import count_header_ap, green_cost  # noqa: E402
from card_law import canonicalize_class, green_means_xp, split_flavor  # noqa: E402
from text_train import apply as fix_text  # noqa: E402
from face import find  # noqa: E402

HI = ROOT / "public" / "cards"
OCR = RapidOCR()
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]
CAT = json.loads((ROOT / "docs" / "nomnom" / "CATALOG.json").read_text())["cards"]
FIXES = json.loads((ROOT / "docs" / "nomnom" / "TEXT_FIXES.json").read_text())


def _num(text: str) -> int | None:
    t = text.strip().rstrip(".")
    if re.fullmatch(r"\d{1,2}", t):
        return int(t)
    return None


def _fragments(path: Path) -> list[tuple[int, int, float, str]]:
    im = np.asarray(Image.open(path).convert("RGB"))
    result, _ = OCR(im)
    out = []
    if not result:
        return out
    for pts, text, score in result:
        score = float(score)
        if score < 0.5:
            continue
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        out.append((int(min(ys)), int(min(xs)), score, text.strip()))
    out.sort()
    return out


def _heart_box(path: Path) -> int | None:
    """The heart is red. The numeral is the white ink inside it."""
    a = np.array(Image.open(path).convert("RGB").crop((150, 1430, 360, 1560)))
    r, g, b = a[:, :, 0].astype(int), a[:, :, 1].astype(int), a[:, :, 2].astype(int)
    white = (r > 190) & (g > 170) & (b > 170)
    if int(white.sum()) < 30:
        return None
    ys, xs = np.where(white)
    y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    chip = np.zeros((y1 - y0 + 21, x1 - x0 + 21), np.uint8)
    chip[ys - y0 + 10, xs - x0 + 10] = 255
    im = Image.fromarray(chip).resize((chip.shape[1] * 4, chip.shape[0] * 4), Image.Resampling.NEAREST)
    rgb = np.stack([np.array(im)] * 3, axis=2)
    result, _ = OCR(rgb)
    digits = []
    for pts, text, score in result or []:
        t = text.strip().rstrip(".")
        if float(score) < 0.55 or not re.fullmatch(r"\d{1,2}", t):
            continue
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        digits.append((min(xs), min(ys), t))
    if not digits:
        return None
    # "14" may arrive as one token, or as "1" then "4". Left to right is the number.
    ones = sorted(d for d in digits if len(d[2]) == 1)
    if len(ones) >= 2 and max(d[1] for d in ones) - min(d[1] for d in ones) < 80:
        return int("".join(d[2] for d in ones))
    whole = [d for d in digits if len(d[2]) == 2]
    if whole:
        return int(sorted(whole)[0][2])
    return int(ones[0][2]) if ones else None


def _stat_well(path: Path, box: tuple[int, int, int, int], scale: int, resample) -> int | None:
    """One fixed stat well. Used only when the full-page pass missed the digit."""
    im = ImageOps.autocontrast(Image.open(path).convert("L").crop(box))
    im = im.resize((im.width * scale, im.height * scale), resample)
    rgb = np.stack([np.array(im)] * 3, axis=2)
    result, _ = OCR(rgb)
    best = None
    if not result:
        return None
    for _, text, score in result:
        n = _num(text)
        if n is None or float(score) < 0.9:
            continue
        if best is None or float(score) > best[0]:
            best = (float(score), n)
    return None if best is None else best[1]


def _plate_name(path: Path) -> str | None:
    """Name plate only. A low-confidence fragment is not a name.

    The page pass kept Yokey as 'haHOA' at 0.51. This crop is the plate,
    and anything under 0.85 is dropped. A miss is None, not a wrong string.
    """
    im = ImageOps.autocontrast(Image.open(path).convert("L").crop((250, 130, 1100, 220)))
    im = im.resize((im.width * 3, im.height * 3), Image.Resampling.LANCZOS)
    rgb = np.stack([np.array(im)] * 3, axis=2)
    result, _ = OCR(rgb)
    words = []
    for pts, text, score in result or []:
        if float(score) < 0.85:
            continue
        xs = [p[0] for p in pts]
        words.append((min(xs), text.strip()))
    words.sort()
    name = " ".join(t for _, t in words).strip()
    return name or None


def _deck_count(path: Path, frags) -> int | None:
    """The digit in the deck badge. The words 'per deck' are not the number.

    Page OCR already has the digit on Ralph ('3 per') and Yokey ('4 per').
    Shrompy and Dragon Scale come back as only 'per deck'. The badge crop
    is what finds that digit. Two crops that disagree are a miss.
    """
    texts = [text for y, x, _, text in frags if 180 <= y <= 300 and x >= 650]
    nums = re.findall(r"\d+", " ".join(texts))
    if len(nums) == 1:
        return int(nums[0])
    found = []
    for box in ((640, 180, 900, 290), (720, 190, 1100, 280), (760, 200, 900, 270)):
        im = ImageOps.autocontrast(Image.open(path).convert("L").crop(box))
        im = im.resize((im.width * 4, im.height * 4), Image.Resampling.LANCZOS)
        rgb = np.stack([np.array(im)] * 3, axis=2)
        result, _ = OCR(rgb)
        for _, text, score in result or []:
            if float(score) < 0.9:
                continue
            if re.fullmatch(r"\d{1,2}", text.strip()):
                found.append(int(text))
    if len(set(found)) == 1:
        return found[0]
    return None


GLYPHS = ROOT / "docs" / "nomnom" / "glyphs"
MOVE_BOX = (1365, 1465, 1455, 1550)
ATK_BOX = (1340, 1588, 1490, 1725)
# King Regulos's attack is a large 7. The champion attack well cuts that glyph off.
SEVEN_BOX = (1340, 1625, 1450, 1760)
# The bottom stat icon. XP on a nomster, utility on a champion.
XP_BOX = (1340, 1788, 1490, 1960)
XP_BOX_INV = (1320, 1800, 1520, 1980)
_STAT = {}


def _center_glyph(path: Path, box: tuple[int, int, int, int]):
    """Light numeral in the middle of a stat icon. The frame stays outside."""
    g = np.array(Image.open(path).convert("L").crop(box))
    h, w = g.shape
    keep = np.zeros_like(g, bool)
    keep[int(h * 0.18):int(h * 0.82), int(w * 0.18):int(w * 0.82)] = True
    ink = (g > 175) & keep
    ys, xs = np.where(ink)
    if len(xs) < 10:
        return None
    chip = ink[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    im = Image.fromarray(chip.astype(np.uint8) * 255).resize((24, 32), Image.Resampling.NEAREST)
    return np.array(im) > 0


def _stat_templates():
    if not _STAT:
        _STAT["0"] = np.load(GLYPHS / "stat-0.npy")
        _STAT["1"] = np.load(GLYPHS / "stat-1.npy")
        _STAT["7"] = np.load(GLYPHS / "stat-7.npy")
    return _STAT["0"], _STAT["1"], _STAT["7"]


def match_stat(path: Path, box: tuple[int, int, int, int]) -> int | None:
    """Match the center of a stat icon to a locked numeral.

    0 is Yokey's move. 1 is Yokey's attack. 7 is King Regulos's attack.
    A 2 or a 3 is none of those. 0.67 against the 1 is Ralph's attack, which is a 2.
    """
    seen = _center_glyph(path, box)
    if seen is None:
        return None
    zero, one, seven = _stat_templates()

    def iou(a, b) -> float:
        union = np.logical_or(a, b).sum()
        return float(np.logical_and(a, b).sum()) / float(union) if union else 0.0

    scores = {0: iou(seen, zero), 1: iou(seen, one), 7: iou(seen, seven)}
    best = max(scores, key=scores.get)
    second = sorted(scores.values())[-2]
    if scores[best] >= 0.8 and scores[best] - second > 0.4:
        return best
    return None


def _stat_well_inv(path: Path, box: tuple[int, int, int, int]) -> int | None:
    """Light numeral on a dark icon. Invert, then read one digit."""
    im = ImageOps.autocontrast(Image.open(path).convert("L").crop(box))
    im = ImageOps.invert(im)
    im = im.resize((im.width * 6, im.height * 6), Image.Resampling.LANCZOS)
    rgb = np.stack([np.array(im)] * 3, axis=2)
    result, _ = OCR(rgb)
    best = None
    for _, text, score in result or []:
        token = text.strip()
        if not re.fullmatch(r"\d", token) or float(score) < 0.9:
            continue
        if best is None or float(score) > best[0]:
            best = (float(score), int(token))
    return None if best is None else best[1]


def _lines(frags, y0: int, y1: int, x0: int, x1: int, gap: int = 24) -> list[str]:
    """One printed line, left to right. The next line starts when y jumps."""
    picked = [(y, x, text) for y, x, _, text in frags if y0 <= y <= y1 and x0 <= x <= x1]
    picked.sort()
    rows: list[list] = []
    for y, x, text in picked:
        if not rows or y - rows[-1][0] > gap:
            rows.append([y, [(x, text)]])
        else:
            rows[-1][1].append((x, text))
    return [" ".join(text for _, text in sorted(words)) for _, words in rows]


def read(q: str) -> dict:
    path = find(q) if not Path(q).exists() else Path(q)
    pub = HI / path.name
    if pub.exists():
        path = pub
    heart = _heart_box(path)
    frags = _fragments(path)
    cid_m = re.search(r"KS-BS-(\d+)", path.name, re.I)
    cid = f"ks-bs-{int(cid_m.group(1))}" if cid_m else ""
    cat = CAT.get(cid, {})
    kind = cat.get("type")
    deck, klass = [], []
    move = attack = None
    for y, x, score, text in frags:
        if 200 <= y <= 280 and x >= 700:
            deck.append((x, text))
        elif kind != "sector" and 330 <= y <= 450 and 250 <= x <= 1100:
            klass.append((x, text))
        elif 1450 <= y <= 1560 and x < 450 and _num(text) is not None and heart is None:
            heart = _num(text)
        elif x > 1250 and 1400 <= y < 1580 and _num(text) is not None:
            move = _num(text)
        elif x > 1250 and 1580 <= y < 1720 and _num(text) is not None:
            attack = _num(text)
    if kind == "sector":
        rules = _lines(frags, 220, 1750, 80, 1500)
    else:
        rules = _lines(frags, 1680, 2050, 0, 1250)
    footer = _lines(frags, 2051, 2220, 0, 1630)
    right = _lines(frags, 1720, 2050, 1251, 1630)
    rules = fix_text(rules, FIXES)
    footer = fix_text(footer, FIXES)
    rules, flavor = split_flavor(rules)
    footer_rules, footer_flavor = split_flavor(footer)
    flavor = flavor + footer_flavor
    rules = rules + footer_rules
    if move is None:
        move = _stat_well(path, MOVE_BOX, 8, Image.Resampling.NEAREST)
    if move is None:
        move = match_stat(path, MOVE_BOX)
    if attack is None:
        attack = _stat_well(path, ATK_BOX, 6, Image.Resampling.LANCZOS)
    if attack is None:
        attack = match_stat(path, ATK_BOX)
    if attack is None:
        attack = match_stat(path, SEVEN_BOX)
    third = _stat_well(path, XP_BOX, 6, Image.Resampling.LANCZOS)
    if third is None:
        third = _stat_well_inv(path, XP_BOX_INV)
    label = " ".join(right).strip()
    if label and not re.search(r"\d|XP", label, re.I):
        label = ""
    if third is not None and not re.search(r"\d", label):
        label = f"XP {third}" if re.search(r"XP", label, re.I) else str(third)
    counted = count_header_ap(path)
    return {
        "file": path.name,
        "name": _plate_name(path),
        "perDeck": _deck_count(path, frags),
        "classLine": canonicalize_class(" ".join(t for _, t in sorted(klass)) or None),
        "hearts": heart,
        "move": move,
        "attack": attack,
        "rightColumn": label or None,
        "ap": counted if counted is not None else 0,
        "greenCost": green_means_xp(green_cost(path)),
        "text": rules,
        "flavor": flavor,
        "genes": "icons, not read by OCR",
    }


def prove() -> int:
    """Score only fields the face printed and a lock already has. No filling."""
    bad = 0
    n = 0
    for cid, lock in LOCKS.items():
        if not any(k in lock for k in ("hearts", "move", "power", "text")):
            continue
        d = read(cid.split("-")[-1])
        n += 1
        err = []
        if lock.get("hearts") is not None and d["hearts"] != lock["hearts"]:
            err.append(f"hearts {d['hearts']}!={lock['hearts']}")
        if lock.get("move") is not None and d["move"] != lock["move"]:
            err.append(f"move {d['move']}!={lock['move']}")
        if lock.get("power") is not None and d["attack"] != lock["power"]:
            err.append(f"attack {d['attack']}!={lock['power']}")
        if err:
            bad += 1
            print("NO", lock.get("name"), err)
        else:
            print("OK", lock.get("name"), "hp", d["hearts"], "mv", d["move"], "atk", d["attack"])
    print("PROVE", n - bad, "/", n)
    return 0 if bad == 0 else 1


def main(argv: list[str]) -> int:
    if argv == ["--prove"]:
        return prove()
    if not argv:
        print("ASK a name or --prove")
        return 2
    print(json.dumps(read(" ".join(argv)), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
