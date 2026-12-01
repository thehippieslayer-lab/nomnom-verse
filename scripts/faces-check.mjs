// Check docs/nomnom/faces.jsonl (Phase F): every record has every field for its card type, and every
// symbol token is in the legend. Run: node scripts/faces-check.mjs   (exit 1 on any fault)
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const icons = new Set(JSON.parse(readFileSync(join(ROOT, "docs/nomnom/graph/icons.json"), "utf8")).icons.map((i) => i.id));
const rows = readFileSync(join(ROOT, "docs/nomnom/faces.jsonl"), "utf8").split("\n").filter(Boolean);

const TYPES = ["champion", "nomster", "boss", "item", "event", "relic", "transformation", "sector"];
const COMMON = ["n", "file", "type", "name", "text", "flavor", "footer", "rarity", "gem", "unsure"];
const PORTRAIT = ["perDeck", "class", "key", "classMark", "cost", "synergy", "genes", "hearts", "ap", "move", "power", "utility", "xp", "badges"];
const SECTOR = ["synergy", "region", "spaces", "pin"];
const KINDS = ["plain", "level", "trigger", "synergy"];
const STAT = { hearts: "stat-hearts", move: "stat-move", power: "stat-power", utility: "stat-utility", xp: "stat-xp", ap: "ap-activate", key: "mark-key" };
const legendId = (tok) => (tok.startsWith("syn:") ? "syn-" + tok.slice(4) : tok.startsWith("gene:") ? "gene-" + tok.slice(5) : STAT[tok]);

const faults = [];
const seen = new Set();
rows.forEach((line, k) => {
  let r;
  try {
    r = JSON.parse(line);
  } catch {
    return faults.push(`line ${k + 1}: not JSON`);
  }
  const at = `#${r.n} ${r.name ?? ""}`;
  const bad = (m) => faults.push(`${at}: ${m}`);
  if (seen.has(r.n)) bad("listed twice");
  seen.add(r.n);
  if (!TYPES.includes(r.type)) bad(`unknown type ${r.type}`);
  for (const f of [...COMMON, ...(r.type === "sector" ? SECTOR : PORTRAIT)]) if (!(f in r)) bad(`missing field ${f}`);
  if (r.file && !existsSync(join(ROOT, "public/cards", r.file))) bad(`no image ${r.file}`);
  for (const f of ["credit", "set", "number", "edition"]) if (!(f in (r.footer ?? {}))) bad(`footer missing ${f}`);
  if (r.footer?.set && r.rarity && !r.footer.set.endsWith(r.rarity)) bad("rarity does not match the footer's set code");
  if (r.type !== "sector" && !Array.isArray(r.badges)) bad("badges must be a list");
  for (const g of r.genes ?? []) if (!icons.has("gene-" + g)) bad(`gene ${g} is not in the legend`);
  if (r.synergy && !icons.has("syn-" + r.synergy)) bad(`synergy ${r.synergy} is not in the legend`);
  for (const b of r.badges ?? []) if (!icons.has(legendId(b.symbol ?? "") ?? "")) bad(`badge symbol ${b.symbol} is not in the legend`);
  for (const t of r.text ?? []) {
    if (!KINDS.includes(t.kind)) bad(`text kind ${t.kind}`);
    if ((t.kind === "plain") !== (t.label == null)) bad(`label and kind disagree in "${t.text}"`);
    for (const m of `${t.label ?? ""} ${t.name ?? ""} ${t.text ?? ""}`.matchAll(/\{([^}]*)\}/g))
      if (!icons.has(legendId(m[1]) ?? "")) bad(`token {${m[1]}} is not in the legend`);
  }
});

console.log(`${rows.length} of 167 faces in the sheet; ${faults.length} fault(s).`);
for (const f of faults) console.log("  " + f);
process.exit(faults.length ? 1 : 0);
