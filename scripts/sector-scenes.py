#!/usr/bin/env python3
"""8-bit backdrops for the table, one painted scene per Sector (owner, 2026-12-05: "LOOK at the art and generate an 8 bit
background that is a similar vibe").

Each scene is drawn by hand here, pixel by pixel at 320x180, from what its Sector's illustration shows: its place, its
set pieces, its colours. Side-on like a console game's stage, with hard pixels, ordered dithering for light and sky, and
the busy parts toward the edges (the playmats cover the middle). Output: public/backdrops/<card number>.png.

Run: python3 scripts/sector-scenes.py            (all)
     python3 scripts/sector-scenes.py 122 127    (some, and a contact sheet of them at /tmp/scenes.png)
"""
import math, os, random, sys
from PIL import Image, ImageDraw

W, H = 320, 180
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "backdrops")
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Canvas:
    def __init__(self, seed):
        self.im = Image.new("RGB", (W, H))
        self.d = ImageDraw.Draw(self.im)
        self.px = self.im.load()
        self.r = random.Random(seed)

    # -- basics --
    def rect(self, x, y, w, h, c):
        if w > 0 and h > 0:
            self.d.rectangle([round(x), round(y), round(x + w - 1), round(y + h - 1)], fill=hexc(c) if isinstance(c, str) else c)

    def poly(self, pts, c, outline=None):
        self.d.polygon([(round(x), round(y)) for x, y in pts], fill=hexc(c) if isinstance(c, str) else c, outline=hexc(outline) if outline else None)

    def disc(self, cx, cy, r, c, outline=None):
        self.d.ellipse([round(cx - r), round(cy - r), round(cx + r), round(cy + r)], fill=hexc(c), outline=hexc(outline) if outline else None)

    def oval(self, cx, cy, rx, ry, c, outline=None):
        self.d.ellipse([round(cx - rx), round(cy - ry), round(cx + rx), round(cy + ry)], fill=hexc(c), outline=hexc(outline) if outline else None)

    def line(self, pts, c, w=1):
        self.d.line([(round(x), round(y)) for x, y in pts], fill=hexc(c), width=w)

    def dot(self, x, y, c):
        x, y = round(x), round(y)
        if 0 <= x < W and 0 <= y < H:
            self.px[x, y] = hexc(c) if isinstance(c, str) else c

    # -- light and sky --
    def sky(self, stops, y0=0, y1=H):
        """A vertical gradient through the colours, dithered between them (a console sky)."""
        cols = [hexc(c) for c in stops]
        n = len(cols) - 1
        for y in range(max(0, y0), min(H, y1)):
            t = (y - y0) / max(1, (y1 - y0 - 1)) * n
            k = min(n - 1, int(t))
            f = t - k
            for x in range(W):
                self.px[x, y] = cols[k + 1] if f * 16 > BAYER[y % 4][x % 4] + 0.5 else cols[k]

    def glow(self, cx, cy, r, c, strength=0.8, steps=4):
        """A dithered pool of light: rings of the colour blended in, stronger toward the middle."""
        col = hexc(c)
        for y in range(max(0, int(cy - r)), min(H, int(cy + r) + 1)):
            for x in range(max(0, int(cx - r)), min(W, int(cx + r) + 1)):
                d = math.hypot(x - cx, y - cy) / r
                if d >= 1:
                    continue
                f = (1 - d) ** 1.6 * strength
                q = math.floor(f * steps + BAYER[y % 4][x % 4] / 16) / steps
                if q > 0:
                    self.px[x, y] = mix(self.px[x, y], col, min(1, q))

    def shade(self, x0, y0, x1, y1, c, amount):
        """Darken or tint a box with a checker dither (a shadow, a haze)."""
        col = hexc(c)
        for y in range(max(0, y0), min(H, y1)):
            for x in range(max(0, x0), min(W, x1)):
                if (BAYER[y % 4][x % 4] / 16) < amount:
                    self.px[x, y] = mix(self.px[x, y], col, 0.6)

    def stars(self, n, y1, cols=("#ffffff", "#9fd4ff")):
        for _ in range(n):
            x, y = self.r.randrange(W), self.r.randrange(y1)
            c = self.r.choice(cols)
            self.dot(x, y, c)
            if self.r.random() < 0.12:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    self.dot(x + dx, y + dy, mix(hexc(c), (0, 0, 0), 0.4))

    def ridge(self, base, amp, c, rough=0.5, seed=0, top=None, step=4):
        """A mountain or hill line from left to right, filled below; `top` lights its edge."""
        r = random.Random(seed)
        pts, y = [], base - r.random() * amp
        for x in range(0, W + step, step):
            y += (r.random() - 0.5) * amp * rough
            y = max(base - amp, min(base, y))
            pts.append((x, y))
        self.poly([(0, H)] + pts + [(W, H)], c)
        if top:
            for (xa, ya), (xb, yb) in zip(pts, pts[1:]):
                self.line([(xa, ya), (xb, yb)], top)

    def peaks(self, base, xs, c, snow=None, dark=None):
        """Jagged peaks: (x, width, height) triangles with a snow cap and a shaded side."""
        for x, w, h in xs:
            self.poly([(x - w, base), (x, base - h), (x + w, base)], c)
            if dark:
                self.poly([(x, base - h), (x + w, base), (x + w * 0.2, base)], dark)
            if snow:
                s = h * 0.32
                self.poly([(x - w * s / h, base - h + s), (x, base - h), (x + w * s / h, base - h + s), (x + w * 0.1, base - h + s * 0.7), (x - w * 0.15, base - h + s * 1.1)], snow)

    # -- things --
    def tree_blob(self, cx, cy, r, base, dark, light):
        for k in range(7):
            a = k / 7 * math.tau
            self.disc(cx + math.cos(a) * r * 0.6, cy + math.sin(a) * r * 0.45, r * 0.55, dark)
        self.disc(cx, cy, r * 0.7, base)
        self.disc(cx - r * 0.25, cy - r * 0.25, r * 0.35, light)

    def trunk(self, x, w, y0, y1, c, dark):
        self.rect(x, y0, w, y1 - y0, c)
        self.rect(x + w * 0.65, y0, max(1, w * 0.35), y1 - y0, dark)
        for y in range(int(y0) + 3, int(y1), 7):
            self.rect(x + 1, y, max(1, w * 0.4), 1, dark)

    def palm(self, x, base, h, trunk, leaf, leaf_dark, lean=6):
        for k in range(h):
            t = k / h
            self.rect(x + lean * t * t, base - k, 3, 1, trunk if k % 3 else mix(hexc(trunk), (0, 0, 0), 0.3))
        tx, ty = x + lean + 1, base - h
        for a in (-150, -120, -60, -30, -175, -5, -90):
            ang = math.radians(a)
            for k in range(22):
                px = tx + math.cos(ang) * k
                py = ty + math.sin(ang) * k + (k * k) * 0.035
                self.rect(px, py, 3 - k // 9, 2, leaf if k % 4 else leaf_dark)

    def cactus(self, x, base, h, c, dark, light):
        self.rect(x, base - h, 6, h, c)
        self.rect(x + 4, base - h, 2, h, dark)
        self.rect(x + 1, base - h + 1, 1, h - 2, light)
        self.rect(x + 1, base - h - 1, 4, 1, c)
        for side, ay, ah in ((-1, h * 0.45, h * 0.35), (1, h * 0.6, h * 0.3)):
            ax = x - 5 if side < 0 else x + 6
            self.rect(ax, base - ay, 5, 3, c)
            self.rect(ax if side < 0 else ax + 2, base - ay - ah, 3, ah + 3, c)
            self.rect((ax if side < 0 else ax + 2) + 2, base - ay - ah, 1, ah + 3, dark)
        for y in range(int(base - h) + 2, int(base), 4):
            self.dot(x - 1, y, light)
            self.dot(x + 6, y + 2, light)

    def crystal(self, x, base, h, w, c, light, dark):
        self.poly([(x - w, base), (x - w, base - h * 0.7), (x, base - h), (x + w, base - h * 0.7), (x + w, base)], c)
        self.poly([(x, base - h), (x + w, base - h * 0.7), (x + w, base), (x, base)], dark)
        self.line([(x - w + 1, base - h * 0.7), (x - 1, base - h + 2)], light)
        self.line([(x - w * 0.4, base - h * 0.6), (x - w * 0.4, base - 2)], light)

    def text(self, x, y, s, c, scale=1, shadow=None):
        for k, ch in enumerate(s):
            g = FONT.get(ch.upper())
            if not g:
                continue
            for gy, row in enumerate(g):
                for gx, bit in enumerate(row):
                    if bit == "1":
                        if shadow:
                            self.rect(x + (k * 6 + gx) * scale + scale, y + gy * scale + scale, scale, scale, shadow)
                        self.rect(x + (k * 6 + gx) * scale, y + gy * scale, scale, scale, c)

    def rain(self, n, c, length=6, slant=2):
        for _ in range(n):
            x, y = self.r.randrange(W), self.r.randrange(H)
            self.line([(x, y), (x - slant, y + length)], c)

    def save(self, n):
        os.makedirs(OUT, exist_ok=True)
        self.im.save(os.path.join(OUT, f"{n}.png"), optimize=True)


FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "11110", "10001", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "11110", "10000", "10000", "10000", "11111"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "K": ["10001", "10010", "11100", "10100", "10010", "10001", "10001"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
}


# ---------------------------------------------------------------- Mt. City

def city_skyline(c, base, cols, win, seed, tall=60):
    r = random.Random(seed)
    x = -4
    while x < W:
        w = r.randrange(14, 30)
        h = r.randrange(tall // 3, tall)
        c.rect(x, base - h, w, h, cols[0])
        c.rect(x + w - 3, base - h, 3, h, cols[1])
        for wy in range(base - h + 4, base - 3, 5):
            for wx in range(x + 2, x + w - 4, 4):
                if r.random() < 0.35:
                    c.rect(wx, wy, 2, 2, r.choice(win))
        x += w + r.randrange(0, 3)


def s108(c):  # Belmonti's Arcanum: a hidden study in deep blue, a glowing crystal, shelves of books and potions
    c.sky(["#070b26", "#0d1a4a", "#162a6e"])
    for x0 in (0, 228):
        c.rect(x0, 18, 92, 150, "#1b2f7a")
        for sy in range(28, 160, 26):
            c.rect(x0, sy + 20, 92, 4, "#0b143c")
            bx = x0 + 3
            while bx < x0 + 86:
                bw, bh = c.r.choice([(4, 16), (5, 14), (3, 18), (6, 12)])
                col = c.r.choice(["#6a3fa0", "#2f6fd6", "#8bd448", "#c44a8a", "#e0b84a", "#3fb7c9"])
                if c.r.random() < 0.2:
                    c.disc(bx + 3, sy + 15, 4, col)
                    c.rect(bx + 2, sy + 6, 2, 6, col)
                    c.dot(bx + 2, sy + 13, "#ffffff")
                    bx += 9
                else:
                    c.rect(bx, sy + 20 - bh, bw, bh, col)
                    c.rect(bx, sy + 20 - bh + 3, bw, 1, "#0b143c")
                    bx += bw + 1
    # the rune circle, top left, and the green dice
    c.d.ellipse([10, 4, 56, 50], outline=hexc("#8bd448"), width=2)
    c.d.ellipse([18, 12, 48, 42], outline=hexc("#4f9a2f"), width=1)
    c.line([(33, 10), (33, 44)], "#8bd448")
    c.line([(20, 27), (46, 27)], "#8bd448")
    for x, y in ((262, 120), (276, 126)):
        c.rect(x, y, 10, 10, "#8bd448")
        c.rect(x + 7, y, 3, 10, "#4f9a2f")
        c.dot(x + 3, y + 3, "#ffffff")
        c.dot(x + 5, y + 6, "#ffffff")
    # floor and the crystal on its pedestal, glowing
    c.rect(0, 168, W, 12, "#0b143c")
    c.glow(160, 96, 90, "#5fe3ff", 0.55)
    c.rect(146, 140, 28, 28, "#2a3f9a")
    c.rect(142, 136, 36, 6, "#3a56c0")
    c.crystal(160, 136, 54, 12, "#7fe9ff", "#e0fbff", "#2fb0e0")
    for _ in range(40):
        a, d = c.r.random() * math.tau, c.r.random() * 70
        c.dot(160 + math.cos(a) * d, 100 + math.sin(a) * d * 0.7, c.r.choice(["#e0fbff", "#b2f0ff", "#c6a8ff"]))


def s109(c):  # Cliffview Labs: a glowing research tower on white cliffs, night, sea spray
    c.sky(["#0a0f33", "#16246b", "#2b3f9e"])
    c.stars(60, 90)
    c.ridge(150, 40, "#1d2b7a", 0.8, 3)
    # the cliffs, white and blue, left and right
    for side in (0, 1):
        pts = [(0, 30), (44, 22), (70, 60), (84, 120), (96, 180), (0, 180)] if side == 0 else [(W, 40), (272, 34), (250, 80), (236, 140), (226, 180), (W, 180)]
        c.poly(pts, "#dfe8ff")
        sh = [(p[0] + (10 if side == 0 else -10), p[1] + 6) for p in pts[1:-1]]
        c.poly(pts[:1] + sh + pts[-2:], "#9fb0e8")
        for k in range(8):
            y = c.r.randrange(40, 170)
            x = c.r.randrange(4, 60) if side == 0 else c.r.randrange(250, 316)
            c.line([(x, y), (x + c.r.choice([-6, 6]), y + 8)], "#5a6fc8")
    # the tower: a white cylinder with blue glass rings, glowing
    c.glow(286, 56, 60, "#9fe8ff", 0.5)
    c.rect(268, 6, 36, 120, "#e8f0ff")
    c.rect(292, 6, 12, 120, "#b8c6f0")
    for y in (20, 44, 68, 92):
        c.rect(266, y, 40, 10, "#5fd0ff")
        c.rect(266, y, 40, 2, "#d8f8ff")
        c.rect(294, y, 12, 10, "#2f8fd8")
    c.rect(264, 4, 44, 4, "#2b3f9e")
    # sea and spray at the foot
    c.rect(84, 160, 152, 20, "#1b3fa0")
    for x in range(84, 236, 6):
        c.dot(x + c.r.randrange(3), 160 + c.r.randrange(3), "#bfe8ff")
    for _ in range(80):
        c.dot(c.r.randrange(70, 110), c.r.randrange(130, 178), "#ffffff")


def s110(c):  # Dino Mart: a storefront at night, overgrown, the DINO MART sign, a neon OPEN
    c.sky(["#0f1a10", "#1f3318", "#2f4a20"])
    city_skyline(c, 110, ("#22351a", "#182812"), ["#e0d070", "#c8e070"], 110, 70)
    c.rect(0, 150, W, 30, "#3a3a2a")
    c.rect(0, 150, W, 2, "#5a5a3a")
    for x in range(0, W, 24):
        c.rect(x, 162, 12, 2, "#6a6a48")
    # the shop, right of the middle: peach walls, the big sign, the glowing window
    c.rect(196, 52, 110, 98, "#f0c890")
    c.rect(290, 52, 16, 98, "#c89868")
    c.rect(190, 46, 122, 8, "#8a6040")
    c.rect(206, 62, 76, 30, "#7a2a2a")
    c.rect(208, 64, 72, 26, "#f04a3a")
    c.text(211, 66, "DINO", "#ffe0a0", 1)
    c.text(222, 78, "MART", "#ffe0a0", 1)
    c.glow(240, 124, 40, "#ffe070", 0.6)
    c.rect(206, 102, 60, 40, "#ffd860")
    c.rect(206, 102, 60, 3, "#c8a040")
    c.rect(234, 102, 2, 40, "#c8a040")
    c.rect(272, 108, 16, 42, "#4a3020")
    # the neon OPEN sign, standing, on the left
    c.glow(52, 70, 34, "#f0ff60", 0.5)
    c.rect(42, 34, 20, 76, "#1a2a10")
    c.rect(44, 36, 16, 72, "#2a3a18")
    for k, ch in enumerate("OPEN"):
        c.text(47, 40 + k * 16, ch, "#f0ff60", 2 if False else 1)
    c.rect(50, 110, 4, 40, "#1a2a10")
    # vines and jungle creeping over everything
    for x0 in (0, 120, 300):
        for k in range(5):
            c.tree_blob(x0 + c.r.randrange(-10, 30), c.r.randrange(0, 30), c.r.randrange(10, 18), "#3f7a2a", "#24501a", "#6aa83a")
    for x in range(192, 312, 9):
        h = c.r.randrange(10, 40)
        for y in range(46, 46 + h, 2):
            c.dot(x + (y // 6) % 2, y, "#4f8a2a")
    for x in range(0, W, 7):
        c.rect(x, 146 - c.r.randrange(2, 8), 2, 8, "#3f7a2a")


def s111(c):  # Zoe's Garage: blue night, the ZOE'S neon letters on the roof, a dish, machines
    c.sky(["#06102a", "#0f2458", "#1d3f8a"])
    c.stars(50, 70)
    city_skyline(c, 140, ("#13306a", "#0e2450"), ["#5fd0ff", "#ffffff"], 111, 80)
    c.rect(0, 140, W, 40, "#0f2a5a")
    # the garage: a long blue building, the letters on top
    c.rect(150, 74, 170, 76, "#2a5ab0")
    c.rect(150, 74, 170, 4, "#5f8ad8")
    for x in range(160, 310, 30):
        c.rect(x, 100, 22, 40, "#173a80")
        for y in range(102, 140, 5):
            c.rect(x + 1, y, 20, 1, "#2a5ab0")
    c.glow(232, 52, 70, "#5fe3ff", 0.45)
    c.text(178, 36, "ZOE'S", "#bff4ff", 3, shadow="#1d5ab0")
    # the satellite dish on the left
    c.rect(40, 96, 6, 54, "#4a6aa0")
    c.oval(43, 86, 22, 14, "#9fc0f0", "#5a7ab8")
    c.oval(43, 86, 12, 8, "#6a8ad0")
    c.rect(42, 70, 2, 16, "#cfe0ff")
    c.disc(43, 69, 2, "#ff5a3a")
    # machines and crates
    for x, w, h in ((70, 34, 26), (108, 22, 18), (280, 30, 20)):
        c.rect(x, 150 - h, w, h, "#3a6ac8")
        c.rect(x, 150 - h, w, 3, "#7fa8f0")
        c.rect(x + 4, 150 - h + 7, 8, 5, "#5fe3ff")
    c.rect(0, 150, W, 2, "#5f8ad8")


def s112(c):  # Hush Street Alley: a purple alley at night, a magenta-lit door, a pink window, a neon sign
    c.sky(["#120624", "#24104a", "#38186a"])
    # the walls: left and right, close; the back wall in the middle
    c.rect(0, 0, 110, H, "#2a1450")
    c.rect(210, 0, 110, H, "#2a1450")
    c.poly([(110, 0), (140, 20), (140, 160), (110, 180)], "#1f0e3c")
    c.poly([(210, 0), (180, 20), (180, 160), (210, 180)], "#1f0e3c")
    for y in range(6, 170, 9):
        for x in range(0 if (y // 9) % 2 else 8, 110, 16):
            c.rect(x, y, 14, 1, "#24104a")
            c.rect(x + 210, y, 14, 1, "#24104a")
    # the door glowing magenta on the right, a pink window on the left
    c.glow(262, 120, 56, "#ff2f8a", 0.6)
    c.rect(246, 92, 32, 60, "#ff3a8f")
    c.rect(250, 96, 24, 56, "#c01860")
    c.rect(250, 96, 24, 4, "#ff8fc0")
    c.glow(50, 70, 40, "#ff6aa8", 0.45)
    c.rect(30, 56, 40, 26, "#ff6aa8")
    c.rect(49, 56, 2, 26, "#8a2a6a")
    c.rect(30, 68, 40, 2, "#8a2a6a")
    # the neon sign up top on the right, and pipes
    c.glow(290, 30, 26, "#ff4fa3", 0.6)
    c.d.ellipse([280, 16, 302, 44], outline=hexc("#ff7ac0"), width=2)
    c.line([(291, 20), (291, 40)], "#ff7ac0", 2)
    for x in (92, 222):
        c.rect(x, 0, 4, 150, "#3a2068")
        c.rect(x, 0, 1, 150, "#5a3a8a")
    # the street, wet, reflecting
    c.rect(0, 160, W, 20, "#1a0a30")
    for x in range(0, W, 3):
        if c.r.random() < 0.3:
            c.dot(x, 162 + c.r.randrange(16), "#ff6aa8" if x > 160 else "#7a4ac0")
    for _ in range(14):
        x = c.r.randrange(120, 200)
        c.rect(x, c.r.randrange(130, 160), 6, 5, "#3a1f60")


def s113(c):  # Street Top Marketplace: teal rooftops and sandy buildings, pipes, a BAR sign, glass towers
    c.sky(["#5fc8c0", "#8ad8c0", "#c8e8c0"])
    for x, w, h in ((0, 40, 120), (34, 30, 150), (250, 36, 140), (280, 40, 110)):
        c.rect(x, 180 - h, w, h, "#3fa8b0")
        c.rect(x + w - 6, 180 - h, 6, h, "#2a8090")
        for y in range(180 - h + 4, 180, 8):
            c.rect(x + 2, y, w - 9, 4, "#7fe0e0")
    # sandy rooftop buildings in front
    for x, w, h in ((60, 70, 70), (130, 60, 54), (190, 70, 80)):
        c.rect(x, 180 - h, w, h, "#e8b888")
        c.rect(x, 180 - h, w, 4, "#f8d8a8")
        c.rect(x + w - 8, 180 - h, 8, h, "#c89068")
        c.rect(x + 10, 180 - h + 14, 12, 16, "#3a6a60")
        c.rect(x + 30, 180 - h + 14, 12, 16, "#3a6a60")
    c.rect(60, 108, 200, 3, "#c87a48")
    c.rect(100, 92, 3, 18, "#c87a48")
    c.rect(214, 84, 3, 26, "#c87a48")
    # the BAR sign
    c.rect(200, 120, 40, 14, "#4a3a3a")
    c.text(204, 123, "BAR", "#ffd8a0")
    # awnings and crates for the market
    for x in (70, 140, 200):
        for k in range(8):
            c.rect(x + k * 5, 150, 5, 6, "#ff7a5a" if k % 2 else "#fff0d8")
        c.rect(x + 4, 164, 10, 8, "#a8704a")
        c.rect(x + 18, 166, 10, 6, "#8bd448")


def s114(c):  # Restful Bonfire: a campfire in a purple night forest; logs, a sword, a pack, a bedroll
    c.sky(["#0e0620", "#24103e", "#3a1856"])
    c.stars(40, 50, ("#ffffff", "#ffb3d0"))
    for x, w in ((6, 18), (40, 12), (80, 22), (226, 20), (262, 14), (290, 24)):
        c.trunk(x, w, 0, 150, "#3a1a5a", "#24103e")
    for x in range(0, W, 30):
        c.tree_blob(x + 10, 10, 26, "#2f1450", "#1f0c38", "#4a2470")
    c.rect(0, 150, W, 30, "#2a1240")
    c.glow(160, 140, 110, "#ff7a3a", 0.55)
    c.glow(160, 140, 46, "#ffd060", 0.6)
    # the fire
    c.rect(140, 150, 40, 6, "#6a3020")
    c.poly([(146, 152), (150, 132), (156, 140), (160, 116), (166, 138), (170, 128), (174, 152)], "#ff5a2a")
    c.poly([(152, 152), (156, 138), (160, 128), (164, 140), (168, 152)], "#ffd060")
    c.poly([(157, 152), (160, 140), (163, 152)], "#ffffff")
    for k in range(6):
        c.disc(140 + k * 8, 156, 3, "#5a5a6a")
    # a log, a sword stuck in the ground, the pack, the bedroll
    c.rect(96, 150, 30, 8, "#8a4a3a")
    c.disc(126, 154, 4, "#c88a6a")
    c.rect(204, 116, 3, 36, "#c8c8e0")
    c.rect(198, 126, 15, 3, "#8a6a3a")
    c.rect(222, 140, 22, 16, "#c04a5a")
    c.rect(226, 136, 14, 6, "#a03a4a")
    c.rect(60, 158, 36, 6, "#a04a8a")


# ---------------------------------------------------------------- The Hunger

def jungle_wall(c, cols, seed, top=0):
    r = random.Random(seed)
    for x in range(-10, W + 20, 18):
        c.tree_blob(x + r.randrange(-6, 6), top + r.randrange(0, 20), r.randrange(14, 22), *cols)


def s115(c):  # Hunger's Edge Lumber Co.: orange scaffolds, stacked logs, green jungle and yellow light
    c.sky(["#e8c040", "#a8b848", "#4a8a3a"])
    jungle_wall(c, ("#3f8a3a", "#245a2a", "#7ac04a"), 115)
    c.rect(0, 140, W, 40, "#3a6a2a")
    c.rect(0, 140, W, 3, "#6aa83a")
    # scaffolds: orange beams and cross braces, both sides
    for x0 in (8, 214):
        for x in (x0, x0 + 46, x0 + 92):
            c.rect(x, 30, 6, 120, "#f07a3a")
            c.rect(x + 4, 30, 2, 120, "#b84a2a")
        for y in (36, 90):
            c.rect(x0, y, 98, 6, "#f07a3a")
            c.rect(x0, y + 4, 98, 2, "#b84a2a")
        c.line([(x0 + 4, 42), (x0 + 50, 90)], "#d85a2a", 3)
        c.line([(x0 + 96, 42), (x0 + 50, 90)], "#d85a2a", 3)
    # log piles: ends with rings, blue-grey and orange
    for cx, cy, col in ((40, 150, "#f0b070"), (64, 150, "#3a6a8a"), (52, 132, "#f0b070"), (250, 150, "#3a6a8a"), (274, 150, "#f0b070"), (298, 150, "#3a6a8a"), (262, 132, "#f0b070"), (286, 132, "#3a6a8a")):
        c.disc(cx, cy, 11, col, "#4a2a1a")
        c.d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], outline=hexc("#8a5a3a" if col == "#f0b070" else "#1f4058"))
        c.d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], outline=hexc("#8a5a3a" if col == "#f0b070" else "#1f4058"))
    # a chain hanging, a saw blade
    c.line([(150, 0), (150, 40)], "#8a8a8a")
    c.disc(150, 48, 9, "#c8c8d0", "#6a6a7a")
    c.disc(150, 48, 3, "#6a6a7a")


def s116(c):  # Rain Master's Canopy: a waterfall through the dark blue jungle, rain
    c.sky(["#020818", "#06204a", "#0a3a70"])
    c.glow(160, 90, 120, "#3ab0ff", 0.4)
    # the waterfall in the middle, white-blue
    c.poly([(130, 0), (190, 0), (210, 180), (110, 180)], "#3ac0ff")
    c.poly([(144, 0), (176, 0), (190, 180), (130, 180)], "#9fe8ff")
    for x in range(110, 210, 3):
        for y in range(0, 180, 11):
            if c.r.random() < 0.5:
                c.rect(x, y + c.r.randrange(8), 1, 5, "#ffffff")
    for _ in range(140):
        c.dot(c.r.gauss(160, 30), c.r.gauss(170, 8), "#ffffff")
    # jungle silhouettes, layered, both sides
    for side in (0, 1):
        for k in range(14):
            x = c.r.randrange(0, 110) if side == 0 else c.r.randrange(210, 320)
            y = c.r.randrange(0, 180)
            c.tree_blob(x, y, c.r.randrange(12, 22), "#0c2a50", "#061838", "#1a4a80")
    for x in (24, 286):
        c.trunk(x, 12, 0, 180, "#0a2240", "#061430")
    c.rain(160, "#5ab0e8", 7, 2)


def s117(c):  # Whispering Swamplands: a green misty swamp, rolling hills, reeds, lily pads, a stump
    c.sky(["#2a4a20", "#4a7a30", "#7aa84a"])
    c.ridge(100, 30, "#3a6a2a", 0.4, 117, "#5a9a3a")
    c.ridge(120, 26, "#2f5a24", 0.4, 118, "#4a8a30")
    c.rect(0, 130, W, 50, "#3a5a28")
    c.rect(0, 132, W, 48, "#4a6a2a")
    for y in range(134, 180, 6):
        for x in range(0, W, 14):
            if c.r.random() < 0.4:
                c.rect(x + c.r.randrange(6), y, 8, 1, "#5a7a3a")
    # the stump spire, a dead tree, left
    c.poly([(54, 130), (62, 70), (70, 60), (74, 76), (82, 130)], "#4a5a2a")
    c.poly([(70, 60), (74, 76), (82, 130), (72, 130)], "#2f3f1a")
    # reeds and cattails
    for x in list(range(10, 50, 5)) + list(range(240, 312, 5)):
        h = c.r.randrange(18, 40)
        c.rect(x, 132 - h, 1, h, "#6a9a3a")
        c.rect(x - 1, 132 - h, 3, 6, "#8a6a2a")
    # lily pads
    for _ in range(14):
        x, y = c.r.randrange(90, 240), c.r.randrange(140, 176)
        c.oval(x, y, 7, 3, "#5aa83a", "#3a7a2a")
        c.dot(x + 4, y - 1, "#3a5a28")
    # mist
    for cx, cy in ((60, 120), (160, 110), (260, 124), (110, 140), (220, 146)):
        c.glow(cx, cy, 60, "#d8ecb8", 0.35, 3)


def s118(c):  # Tangleroot Ravine: twisted thorny roots in deep teal, purple thorns
    c.sky(["#020c18", "#062438", "#0a3a50"])
    c.glow(160, 60, 100, "#1f8aa0", 0.3)
    for x in (0, 30, 60, 250, 280, 300):
        c.trunk(x, 16, 0, 180, "#0a2a3a", "#061a28")
    # roots: thick curves sweeping across, thorns along them
    for k in range(12):
        x0, y0 = c.r.randrange(-40, 340), c.r.randrange(-20, 200)
        amp, ph, ln = c.r.randrange(10, 40), c.r.random() * 6, c.r.randrange(120, 260)
        dirx = c.r.choice([-1, 1])
        pts = [(x0 + dirx * t, y0 + math.sin(t / 30 + ph) * amp + t * 0.3) for t in range(0, ln, 3)]
        for i, (x, y) in enumerate(pts):
            w = max(3, 12 - i * 10 // len(pts))
            c.rect(x, y, w, w, "#123a50")
            c.rect(x, y, w, 1, "#1f5a70")
            c.rect(x, y + w - 1, w, 1, "#061a28")
            if i % 5 == 0:
                c.poly([(x + w / 2 - 2, y), (x + w / 2, y - 7), (x + w / 2 + 2, y)], "#8a4ab0")
    for _ in range(30):
        c.dot(c.r.randrange(W), c.r.randrange(H), "#5ad0c0")
    c.rect(0, 168, W, 12, "#041420")


def s119(c):  # Grove of Silence: a giant red twisted tree in a yellow-green glow, drifting leaves
    c.sky(["#e8f040", "#b8e040", "#5a9a2a"])
    c.glow(160, 70, 150, "#ffff90", 0.55)
    jungle_wall(c, ("#4a8a2a", "#2f6020", "#8ac040"), 119)
    c.rect(0, 150, W, 30, "#3a7a24")
    # the twisted tree: magenta trunk, bands winding up, on the right
    for k in range(110):
        y = 160 - k
        x = 246 + math.sin(k / 14) * 10
        w = 48 - k * 0.2
        c.rect(x - w / 2, y, w, 1, "#a8204a")
        c.rect(x - w / 2 + (k % 12) * w / 12, y, 3, 1, "#d83a6a")
        c.rect(x + w / 2 - 5, y, 5, 1, "#6a1030")
    for a in (-2.6, -2.0, -1.2, -0.5):
        for t in range(50):
            c.rect(246 + math.cos(a) * t, 56 + math.sin(a) * t * 0.6, 6 - t // 12, 6 - t // 12, "#a8204a")
    for dx, dy, r in ((-40, 20, 30), (0, 6, 40), (44, 20, 30), (-14, 34, 26), (22, 36, 26)):
        c.tree_blob(246 + dx, dy, r, "#4a8a2a", "#2f6020", "#8ac040")
    # a rock on the left, pink
    c.poly([(20, 150), (30, 104), (60, 94), (74, 120), (66, 150)], "#c8406a")
    c.poly([(60, 94), (74, 120), (66, 150), (52, 150), (56, 110)], "#8a2048")
    for _ in range(26):
        x, y = c.r.randrange(W), c.r.randrange(130)
        c.oval(x, y, 3, 1, "#f0c040", "#b08020")


# ---------------------------------------------------------------- Sunken Harbor

def sea(c, y, cols, seed):
    r = random.Random(seed)
    c.rect(0, y, W, H - y, cols[0])
    for yy in range(y + 2, H, 4):
        for x in range(0, W, 12):
            if r.random() < 0.6:
                c.rect(x + r.randrange(6), yy, r.randrange(3, 8), 1, cols[1])


def s120(c):  # Dock City Market: an orange boardwalk on teal water, a striped stall, barrels, the fish sign
    c.sky(["#3ac0b0", "#5ad8c0", "#9fe8d0"])
    sea(c, 90, ("#1fa8a0", "#6fe0d0"), 120)
    # the boardwalk: planks across the bottom
    c.rect(0, 130, W, 50, "#d87a3a")
    for y in range(132, 180, 7):
        c.rect(0, y, W, 1, "#a8502a")
    for x in range(0, W, 22):
        c.rect(x, 130, 1, 50, "#b8602a")
    for x in (20, 120, 300):
        c.rect(x, 104, 8, 30, "#8a4a2a")
        c.rect(x, 102, 8, 3, "#c8804a")
    c.line([(24, 108), (124, 112)], "#6a6a6a")
    # the stall: red wood and a striped awning, on the right
    c.rect(220, 60, 90, 74, "#c03a3a")
    c.rect(220, 60, 90, 3, "#ff6a5a")
    for k in range(10):
        c.poly([(214 + k * 10, 70), (224 + k * 10, 70), (222 + k * 10, 86), (212 + k * 10, 86)], "#f0f0e0" if k % 2 else "#3a6a8a")
    c.rect(232, 96, 66, 24, "#ffe8a0")
    c.glow(264, 108, 40, "#fff0a0", 0.4)
    # barrels and the glowing fish sign on the left
    for x, y in ((150, 134), (166, 134), (158, 120)):
        c.rect(x, y, 14, 16, "#9a5a2a")
        c.rect(x, y + 3, 14, 2, "#5a3a2a")
        c.rect(x, y + 11, 14, 2, "#5a3a2a")
    c.glow(56, 70, 30, "#3aff8a", 0.6)
    c.disc(56, 70, 16, "#0f3a3a", "#ffb03a")
    c.poly([(46, 70), (60, 63), (66, 70), (60, 77)], "#3aff8a")
    c.poly([(66, 70), (72, 64), (72, 76)], "#3aff8a")


def s121(c):  # The Dark and Deep: deep water, light rays from above, kelp, bubbles, ruins below
    c.sky(["#1a6ab0", "#0f3a78", "#06183a", "#020814"])
    for x0 in (60, 130, 210, 270):
        c.shade(x0, 0, x0 + 26, 140, "#7fc8ff", 0.18)
    # kelp swaying up, both sides
    for x in (6, 26, 50, 72, 244, 266, 290, 312):
        h = c.r.randrange(70, 160)
        ph = c.r.random() * 6
        for k in range(h):
            kx = x + math.sin(k / 14 + ph) * 5
            c.rect(kx, 180 - k, 4, 1, "#1a4a3a")
            c.dot(kx, 180 - k, "#2a6a4a")
            if k % 16 == 8:
                side = 1 if (k // 16) % 2 else -1
                c.poly([(kx + 2, 180 - k), (kx + 2 + side * 10, 180 - k - 6), (kx + 2 + side * 4, 180 - k - 2)], "#2a6a4a")
    # sunken ruins, a broken arch
    c.rect(120, 150, 14, 30, "#1a2a48")
    c.rect(188, 140, 14, 40, "#1a2a48")
    c.poly([(120, 150), (160, 128), (202, 140), (202, 146), (160, 136), (134, 152)], "#1f3358")
    # something big and dark in the deep, its eye
    c.poly([(196, 120), (220, 98), (262, 92), (300, 104), (320, 100), (320, 150), (290, 146), (240, 146), (210, 136)], "#04101e")
    for x in range(204, 300, 9):
        c.poly([(x, 128 + (x % 3)), (x + 4, 128), (x + 2, 134)], "#c8d8e8")
    c.glow(232, 112, 14, "#ffcc3a", 0.6)
    c.disc(232, 112, 4, "#ffcc3a")
    c.rect(232, 109, 1, 6, "#000000")
    for _ in range(50):
        x, y = c.r.randrange(W), c.r.randrange(H)
        c.d.ellipse([x, y, x + 3, y + 3], outline=hexc("#9fd8ff"))


def s122(c):  # The Dockside Kraken: a red ship on teal water, giant tentacles rising, its sign
    c.sky(["#1a6a70", "#2a9a90", "#5ac8b0"])
    sea(c, 110, ("#1a8a88", "#5ad0c0"), 122)
    # the ship: a red hull and deck, cabin with a sign, right
    c.poly([(150, 120), (320, 120), (320, 166), (170, 166)], "#c02a3a")
    c.rect(150, 116, 170, 6, "#ff5a5a")
    c.rect(150, 132, 170, 3, "#8a1a2a")
    c.rect(220, 50, 100, 70, "#2a2a4a")
    c.rect(220, 50, 100, 3, "#4a4a7a")
    for x in (232, 258, 284):
        c.rect(x, 86, 12, 12, "#ffe070")
    c.rect(228, 56, 88, 22, "#1a3a5a")
    c.rect(228, 56, 88, 2, "#5a9ac8")
    c.text(232, 60, "DOCKSIDE", "#bfe8ff")
    c.rect(200, 10, 4, 108, "#5a2a2a")
    c.poly([(204, 14), (204, 60), (186, 56)], "#e8e8d8")
    # tentacles: dark, curling up out of the water on the left
    for x0, h, curl in ((30, 120, 1), (80, 90, -1), (120, 60, 1)):
        for k in range(h):
            t = k / h
            x = x0 + math.sin(t * 3.2) * 16 * curl + (t ** 3) * 30 * curl
            w = 16 * (1 - t) + 3
            c.rect(x - w / 2, 150 - k, w, 1, "#1a2a48")
            c.rect(x - w / 2, 150 - k, max(1, w * 0.3), 1, "#2f4a70")
            if k % 9 == 0 and w > 6:
                c.disc(x + w / 2 - 2, 150 - k, 2, "#c87aa0")
    # lanterns on a chain, and a barrel
    c.line([(150, 112), (110, 100)], "#6a6a6a")
    c.glow(130, 104, 14, "#ffd060", 0.6)
    c.rect(166, 104, 10, 12, "#8a5a2a")


# ---------------------------------------------------------------- Northern Frost

def s123(c):  # Slippery Caverns: an icy cave, icicles, ice pillars, a chest on a ledge
    c.sky(["#0a2a5a", "#1a5aa0", "#5aa8e0"])
    c.glow(170, 100, 110, "#bff4ff", 0.35)
    # ceiling with icicles
    c.rect(0, 0, W, 16, "#0a2048")
    for x in range(0, W, 7):
        h = c.r.randrange(6, 30)
        c.poly([(x, 14), (x + 6, 14), (x + 3, 14 + h)], "#9fd8ff")
        c.line([(x + 1, 15), (x + 3, 12 + h)], "#e8fbff")
    # ice pillars, both sides
    for x, w in ((10, 26), (50, 16), (262, 22), (292, 24)):
        c.rect(x, 0, w, H, "#5aa0e0")
        c.rect(x + w - 6, 0, 6, H, "#3a78c0")
        c.rect(x + 3, 0, 2, H, "#d8f4ff")
    # the floor, pale, and the ledge with the chest
    c.poly([(0, 150), (120, 140), (320, 152), (320, 180), (0, 180)], "#dff4ff")
    c.poly([(0, 160), (320, 162), (320, 180), (0, 180)], "#a8d8f8")
    c.poly([(180, 110), (250, 104), (262, 118), (190, 124)], "#e8f8ff")
    c.poly([(190, 124), (262, 118), (262, 132), (192, 136)], "#7ab8e8")
    c.rect(210, 92, 22, 16, "#3a5a8a")
    c.rect(210, 92, 22, 6, "#5a7ab0")
    c.rect(219, 98, 4, 4, "#ffd060")
    # crystals
    for x in (90, 110, 140):
        c.crystal(x, 150, c.r.randrange(14, 30), 5, "#9fe8ff", "#ffffff", "#5ab0e0")


def s124(c):  # Northstar Barrier: the great wall across the night, its glowing orb, mountains, clouds
    c.sky(["#06102e", "#0f2058", "#1f3a8a"])
    c.stars(70, 100)
    c.peaks(150, [(30, 50, 90), (110, 60, 70), (220, 50, 80), (300, 50, 100)], "#1a2a6a", "#cfe0ff", "#121e50")
    # the wall: a huge pale band running from low left up to the right
    c.poly([(0, 150), (320, 70), (320, 110), (0, 180)], "#c8d8f8")
    c.poly([(0, 172), (320, 100), (320, 110), (0, 180)], "#8aa0d8")
    for k in range(0, 340, 30):
        y = 150 - k * 80 / 320
        c.line([(k, y), (k, y + 26)], "#8aa0d8")
    # the pillar and its orb, left, blazing
    c.rect(52, 40, 28, 130, "#2a4aa0")
    c.rect(72, 40, 8, 130, "#1a3070")
    c.glow(66, 30, 70, "#ffffff", 0.7)
    c.glow(66, 30, 40, "#bff4ff", 0.8)
    c.disc(66, 30, 13, "#ffffff")
    c.rect(65, 43, 2, 40, "#e8f8ff")
    # clouds below
    for x in range(0, W, 26):
        c.disc(x, 178, 14, "#dfe8ff")
        c.disc(x + 13, 176, 10, "#ffffff")


# ---------------------------------------------------------------- The Spine

def s125(c):  # Rockslide Pass: purple night, a full moon, cliffs, a rope bridge
    c.sky(["#120a2a", "#2a1a4a", "#4a3070"])
    c.stars(40, 70)
    c.glow(70, 26, 40, "#e8e0ff", 0.5)
    c.disc(70, 26, 14, "#f4f0ff")
    c.disc(66, 24, 3, "#d8d0f0")
    c.ridge(130, 40, "#3a2a5a", 0.6, 125, "#5a4a80")
    # the cliffs, both sides
    c.poly([(0, 40), (60, 60), (90, 120), (100, 180), (0, 180)], "#2a1f48")
    c.poly([(320, 50), (250, 70), (220, 130), (214, 180), (320, 180)], "#2a1f48")
    for _ in range(40):
        x = c.r.choice([c.r.randrange(0, 90), c.r.randrange(222, 320)])
        y = c.r.randrange(60, 178)
        c.line([(x, y), (x + c.r.randrange(-8, 8), y + 6)], "#4a3a70")
    # the rope bridge between them, sagging
    for k in range(0, 121):
        x = 92 + k
        y = 96 + math.sin(k / 120 * math.pi) * 18
        c.dot(x, y, "#c8a06a")
        c.dot(x, y - 10, "#8a6a4a")
        if k % 6 == 0:
            c.rect(x, y - 1, 4, 3, "#8a5a3a")
            c.line([(x, y), (x, y - 10)], "#8a6a4a")
    # tumbling rocks
    for x, y, r in ((150, 150, 8), (180, 160, 6), (130, 168, 5)):
        c.disc(x, y, r, "#5a4a7a", "#2a1f48")


def s126(c):  # Lightning Jaw Chasm: lightning between jaw-shaped rocks with fangs, crystals, a sword
    c.sky(["#06102a", "#0f2a5a", "#2a6ab0"])
    c.glow(160, 80, 120, "#5fd8ff", 0.4)
    # the jaws: upper rocks with teeth from the top, lower from the bottom
    c.poly([(0, 0), (320, 0), (320, 30), (240, 50), (160, 36), (80, 56), (0, 34)], "#030a1e")
    c.line([(0, 34), (80, 56), (160, 36), (240, 50), (320, 30)], "#3a7ac8", 2)
    for x in range(20, 300, 22):
        y = 40 + math.sin(x) * 8
        c.poly([(x, y), (x + 10, y), (x + 5, y + 18)], "#e8f0ff")
    c.poly([(0, 180), (320, 180), (320, 140), (240, 128), (160, 146), (80, 124), (0, 140)], "#030a1e")
    c.line([(0, 140), (80, 124), (160, 146), (240, 128), (320, 140)], "#3a7ac8", 2)
    for x in range(30, 300, 26):
        y = 136 + math.sin(x * 1.3) * 6
        c.poly([(x, y), (x + 10, y), (x + 5, y - 16)], "#e8f0ff")
    # lightning down the middle
    pts, x = [], 160
    for y in range(30, 150, 10):
        x += c.r.randrange(-14, 14)
        pts.append((x, y))
    c.line(pts, "#ffffff", 3)
    c.line([(p[0] + 1, p[1]) for p in pts], "#9ff4ff", 1)
    br = pts[4]
    c.line([br, (br[0] + 30, br[1] + 20), (br[0] + 40, br[1] + 44)], "#bff4ff", 1)
    # crystals and a sword in the rock
    c.crystal(290, 140, 34, 8, "#8af0ff", "#ffffff", "#3ab0e0")
    c.crystal(30, 144, 24, 6, "#8af0ff", "#ffffff", "#3ab0e0")
    c.rect(250, 96, 3, 32, "#c8d0e8")
    c.rect(245, 104, 13, 3, "#8a6a3a")


def s127(c):  # Drakkenspear Peak: pink sky, snowy jagged peaks, a giant dragon-skull mountain, clouds
    c.sky(["#f08ac0", "#f0b0d0", "#f8d8e8"])
    c.peaks(130, [(20, 40, 70), (80, 40, 90), (250, 40, 86), (300, 40, 70)], "#6a5aa0", "#f4f0ff", "#4a3a80")
    # the skull mountain: a long dark head, eye sockets, a jaw of peaks
    c.poly([(90, 120), (120, 60), (170, 40), (240, 50), (260, 80), (230, 100), (200, 96), (170, 120)], "#3a2a6a")
    c.poly([(120, 60), (170, 40), (240, 50), (220, 56), (170, 50), (130, 70)], "#f4f0ff")
    c.oval(196, 66, 10, 7, "#120a2a")
    c.oval(222, 70, 7, 5, "#120a2a")
    for x in range(176, 236, 10):
        c.poly([(x, 96), (x + 6, 96), (x + 3, 108)], "#f4f0ff")
    c.peaks(160, [(60, 30, 60), (130, 26, 50), (190, 30, 56), (280, 34, 64)], "#5a4a90", "#ffffff", "#3a2a70")
    for x in range(0, W, 22):
        c.disc(x, 176, 16, "#f4ecff")
        c.disc(x + 11, 172, 12, "#ffffff")
        c.disc(x + 4, 180, 8, "#d8c8f0")


# ---------------------------------------------------------------- Lost Sands

def dunes(c, cols, seed):
    for k, (base, col) in enumerate(zip((120, 140, 160), cols)):
        c.ridge(base, 22, col, 0.35, seed + k)


def s128(c):  # Gemstone Oasis: a shimmering pool among palms, a pink crystal, sand and bushes
    c.sky(["#fff0c8", "#ffe0a8", "#f8c890"])
    c.glow(240, 20, 40, "#ffffff", 0.6)
    dunes(c, ("#f0c890", "#e8b878", "#f8d8a0"), 128)
    # the pool, bright and blue, in the middle
    c.oval(160, 150, 90, 20, "#5ac8e8", "#3a8ab0")
    c.oval(160, 148, 76, 14, "#9fe8ff")
    for _ in range(30):
        c.rect(c.r.randrange(90, 230), c.r.randrange(138, 160), c.r.randrange(2, 6), 1, "#ffffff")
    # palms, left and right
    for x, h in ((20, 90), (48, 70), (270, 84), (298, 66)):
        c.palm(x, 160, h, "#a8704a", "#4aa83a", "#2a7a2a", 6 if x < 160 else -6)
    # the pink crystal, right
    c.crystal(240, 150, 44, 10, "#ffb8c8", "#fff0f4", "#e07a98")
    for x, y in ((80, 160), (110, 166), (210, 164)):
        c.tree_blob(x, y, 9, "#4a9a3a", "#2a6a2a", "#7ac04a")


def s129(c):  # Spiny Gardens: peach dunes and a garden of cacti, spiky balls, rocks
    c.sky(["#ffe0b0", "#ffd0a0", "#f8b888"])
    c.glow(60, 30, 50, "#fff8e0", 0.6)
    c.disc(60, 30, 12, "#fff4d0")
    for x, w, h in ((40, 50, 40), (230, 70, 50)):
        c.rect(x, 110 - h, w, h, "#d8907a")
        c.rect(x - 4, 110 - h, w + 8, 4, "#e8a888")
        c.rect(x + w - 10, 110 - h, 10, h, "#c07a68")
    dunes(c, ("#f4b890", "#eca880", "#f8c8a0"), 129)
    for x, h in ((14, 96), (46, 60), (84, 40), (230, 50), (262, 104), (300, 70)):
        c.cactus(x, 168, h, "#6aa83a", "#3a7a2a", "#9ad06a")
    # prickly pears and spiky balls
    for x, y in ((120, 160), (200, 156), (150, 168)):
        c.oval(x, y, 8, 6, "#7ab040", "#3a7a2a")
        c.oval(x + 6, y - 7, 6, 5, "#7ab040", "#3a7a2a")
        c.dot(x + 6, y - 12, "#ff5a8a")
    for x, y in ((180, 170), (100, 172)):
        c.disc(x, y, 5, "#5a9a3a", "#2a5a2a")
        for k in range(8):
            a = k / 8 * math.tau
            c.dot(x + math.cos(a) * 6, y + math.sin(a) * 6, "#f8f0c0")
    for x, y in ((60, 172), (220, 174), (130, 176)):
        c.poly([(x - 8, y), (x - 4, y - 6), (x + 4, y - 7), (x + 8, y)], "#c87a6a")


def s130(c):  # Serpent's Ruins: sand and stone, a coiled serpent statue, carved pillars, broken columns
    c.sky(["#ffd890", "#f8c070", "#e8a058"])
    dunes(c, ("#e8a868", "#d89858", "#f0b878"), 130)
    # carved pillars with diamond patterns
    for x, h in ((20, 120), (60, 90), (270, 110)):
        c.rect(x, 170 - h, 24, h, "#c88a58")
        c.rect(x + 18, 170 - h, 6, h, "#a06a40")
        for y in range(170 - h + 6, 166, 10):
            c.poly([(x + 9, y), (x + 13, y + 4), (x + 9, y + 8), (x + 5, y + 4)], "#7a4a2a")
        c.rect(x - 2, 170 - h - 4, 28, 5, "#d8a070")
    # the serpent: a coiled body rising into a head, in the middle-right
    for k in range(120):
        t = k / 120
        x = 200 + math.sin(t * 7) * 22 * (1 - t * 0.5)
        y = 170 - k * 0.9
        w = 22 - t * 10
        c.rect(x - w / 2, y, w, 2, "#b07a48")
        c.rect(x - w / 2, y, w * 0.35, 2, "#d8a070")
        c.rect(x + w / 2 - 2, y, 2, 2, "#7a4a2a")
        if k % 8 == 0:
            c.rect(x - 2, y, 4, 2, "#7a4a2a")
    c.poly([(188, 66), (204, 50), (232, 48), (246, 58), (236, 66), (204, 70)], "#b07a48")
    c.poly([(204, 50), (232, 48), (246, 58), (230, 54), (206, 56)], "#d8a070")
    c.disc(226, 55, 2, "#ff4a2a")
    c.poly([(236, 66), (240, 66), (238, 74)], "#f8f0d8")
    c.line([(246, 60), (254, 62), (258, 58)], "#c03a3a")
    # broken columns and blocks
    for x, y, w, h in ((120, 150, 12, 20), (140, 158, 10, 12), (100, 164, 18, 8), (240, 160, 14, 10)):
        c.rect(x, y, w, h, "#c88a58")
        c.rect(x + w - 3, y, 3, h, "#a06a40")
    for _ in range(12):
        c.rect(c.r.randrange(W), c.r.randrange(150, 178), 3, 2, "#8a5a3a")


SCENES = {n: f for n, f in globals().items() if False}
SCENES = {int(name[1:]): fn for name, fn in list(globals().items()) if name.startswith("s1") and callable(fn)}


def main(only):
    nums = sorted(only or SCENES)
    for n in nums:
        c = Canvas(n)
        SCENES[n](c)
        c.save(n)
    if only:
        sheet = Image.new("RGB", (W * 2, H * ((len(nums) + 1) // 2)))
        for k, n in enumerate(nums):
            sheet.paste(Image.open(os.path.join(OUT, f"{n}.png")), ((k % 2) * W, (k // 2) * H))
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save("/tmp/scenes.png")
    print(f"{len(nums)} Sector scenes painted into public/backdrops/")


if __name__ == "__main__":
    main([int(a) for a in sys.argv[1:]])
