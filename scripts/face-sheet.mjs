// Read the face sheet (docs/nomnom/faces.jsonl, Phase F) for the knowledge web: stats under the
// face-stats field names, and each printed line written out with its symbols marked.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SHEET = "docs/nomnom/faces.jsonl";

/** Every face in the sheet, by card number. */
export function loadSheet() {
  const out = {};
  for (const l of readFileSync(join(ROOT, SHEET), "utf8").split("\n")) if (l.trim()) out[JSON.parse(l).n] = JSON.parse(l);
  return out;
}

/** A gene by its rulebook name (p.23-24): the token is the icon file's name, "quick-reflexes" is "Quick Reflex". */
const geneName = (id) => (id === "quick-reflexes" ? "Quick Reflex" : id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "));
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const val = (v) => (v == null ? undefined : v === "X" ? "X" : Number(v));

/** The face's stats, named like scripts/face-stats.mjs so statDiffs compares them with the record. */
export function sheetStats(f) {
  const s = { type: f.type, rarity: f.rarity, synergy: cap(f.synergy ?? undefined) };
  if (f.type === "sector") Object.assign(s, { region: f.region, spaces: f.spaces, genes: [] });
  else {
    s.unique = !!f.key;
    if (f.cost) Object.assign(s, { cost: f.cost.pills, color: f.cost.colour });
    if (f.cost?.colour === "yellow") s.pathfinder = true;
    Object.assign(s, { hearts: val(f.hearts), ap: val(f.ap), move: val(f.move), power: val(f.power), utility: val(f.utility), xpPrize: val(f.xp), genes: f.genes ?? [] });
  }
  for (const k of Object.keys(s)) if (s[k] === undefined) delete s[k];
  return s;
}

/**
 * One printed line as text. "marked" keeps each symbol visible as a symbol ([hearts], [gene: reach]),
 * so a reader can tell a printed icon from a printed word; "words" writes symbols as the records do.
 */
export function lineText(l, mode = "marked") {
  const sym = (t) => {
    const [k, v] = t.split(":");
    if (mode === "words") return k === "gene" ? `[${geneName(v)} icon]` : k === "syn" ? `[${cap(v)}]` : ` ${k === "hearts" ? "hearts" : k}`;
    return k === "gene" ? `[gene: ${geneName(v)}]` : k === "syn" ? `[${v}]` : `[${k}]`;
  };
  const t = (s) => (s ?? "").replace(/\{([^}]+)\}/g, (_, x) => sym(x));
  const ap = l.ap ? (mode === "marked" ? "[ap]".repeat(l.ap) + " " : `(${l.ap} AP) `) : "";
  return [t(l.label), l.trigger, ap + (l.name ? `${t(l.name)}: ` : "") + t(l.text)].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}
