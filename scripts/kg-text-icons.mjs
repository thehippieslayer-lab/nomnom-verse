// Cut the stat symbols as they are printed INSIDE rules text (a red heart, a tan foot, a tan burst), with the
// text box behind them made transparent, into docs/nomnom/graph/icons/text-<stat>.png. The legend's stat
// crops show where a stat sits on the card (with its number and disc), so they do not fit inside a sentence.
// Source: Dino Blood (90), "Gain +2{hearts}/+2{move}/+2{power} while this card is equipped."
// Run: node scripts/kg-text-icons.mjs
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readPng, writePng, crop } from "./png.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const face = readPng(join(ROOT, "public/cards/KS-BS-90-Dino-Blood.png"));
const BOXES = { hearts: [428, 1690, 490, 1752], move: [605, 1690, 655, 1752], power: [775, 1690, 850, 1752] };

for (const [stat, [x0, y0, x1, y1]] of Object.entries(BOXES)) {
  const img = crop(face, x0, y0, x1, y1);
  // The text box is dark purple; the symbols are red or tan. Keep what is bright in red, fade the edge.
  for (let i = 0; i < img.w * img.h; i++) {
    const r = img.data[i * 4];
    img.data[i * 4 + 3] = r >= 170 ? 255 : r <= 120 ? 0 : Math.round(((r - 120) / 50) * 255);
  }
  writePng(join(ROOT, "docs/nomnom/graph/icons", `text-${stat}.png`), img);
  console.log(`text-${stat}.png ${img.w}x${img.h}`);
}
