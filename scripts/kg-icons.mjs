// Cut every icon in docs/nomnom/graph/icons.json into graph/icons/<id>.png and draw graph/LEGEND.png:
// one labeled sheet of every symbol a card face can carry. Run: node scripts/kg-icons.mjs
import { readFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readPng, writePng, crop, fit, paste, blank, rect, text, textWidth } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const G = join(ROOT, "docs/nomnom/graph");
const cat = JSON.parse(readFileSync(join(G, "icons.json"), "utf8"));
mkdirSync(join(G, "icons"), { recursive: true });

const cache = new Map();
const src = (f) => cache.get(f) ?? cache.set(f, readPng(join(ROOT, f))).get(f);
const crops = {};
for (const ic of cat.icons) {
  const s = ic.book ? cat.bookScale : 1;
  const [x0, y0, x1, y1] = ic.box.map((v) => Math.round(v * s));
  crops[ic.id] = crop(src(ic.src), x0, y0, x1, y1);
  writePng(join(G, "icons", ic.id + ".png"), crops[ic.id]);
}

// Word-wrap a label into lines of at most n characters.
const wrap = (s, n) => {
  const out = [""];
  for (const w of s.split(" ")) {
    if ((out.at(-1) + " " + w).trim().length > n) out.push(w);
    else out[out.length - 1] = (out.at(-1) + " " + w).trim();
  }
  return out;
};

const COLS = 8, CW = 230, ICON = 150, LINES = 3, SC = 2, LH = 18, CH = ICON + 12 + LINES * LH + 10, HEAD = 44, PAD = 16;
const rows = cat.families.map((f) => ({ f, icons: cat.icons.filter((i) => i.family === f.id) }));
const H = PAD + rows.reduce((h, r) => h + HEAD + Math.ceil(r.icons.length / COLS) * CH, 0) + 60;
const W = PAD * 2 + COLS * CW;
const sheet = blank(W, H, [24, 22, 34]);
let y = PAD;
text(sheet, "NOMNOM CARD FACE LEGEND - SEE ICONS.JSON FOR WHERE EACH SITS", PAD, H - 40, 2, [160, 160, 180]);
for (const { f, icons } of rows) {
  rect(sheet, PAD, y + 6, W - PAD, y + 34, [60, 48, 80]);
  text(sheet, f.name, PAD + 10, y + 10, 3, [255, 200, 90]);
  y += HEAD;
  icons.forEach((ic, k) => {
    const cx = PAD + (k % COLS) * CW, cy = y + Math.floor(k / COLS) * CH;
    rect(sheet, cx + 4, cy, cx + CW - 4, cy + ICON + 4, [44, 40, 58]);
    const im = fit(crops[ic.id], ICON, ICON);
    paste(sheet, im, cx + Math.round((CW - im.w) / 2), cy + 2 + Math.round((ICON - im.h) / 2));
    wrap(ic.name, Math.floor((CW - 8) / (6 * SC))).slice(0, LINES).forEach((ln, i) =>
      text(sheet, ln, cx + Math.round((CW - textWidth(ln, SC)) / 2), cy + ICON + 12 + i * LH, SC, [235, 235, 245]));
  });
  y += Math.ceil(icons.length / COLS) * CH;
}
writePng(join(G, "LEGEND.png"), sheet);
console.log(`icons: ${cat.icons.length}; legend ${W}x${H} -> docs/nomnom/graph/LEGEND.png`);
