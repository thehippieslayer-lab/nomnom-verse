// Phase F5: list every place the face sheet (docs/nomnom/faces.jsonl) differs from the card records
// (src/data/cards.ts). Nothing is written. Exits 1 when any difference is found, so `npm run check` fails on
// a record that no longer matches its face. Run: node --experimental-strip-types scripts/faces-records.ts [--md out.md]
import { readFileSync, writeFileSync } from "node:fs";
import { CARDS } from "../src/data/cards.ts";

type Face = Record<string, any>;
const faces: Face[] = readFileSync("docs/nomnom/faces.jsonl", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const byN = new Map(CARDS.map((c) => [Number(c.id.split("-")[2]), c]));
const num = (v: unknown) => (v == null || v === "X" ? (v ?? undefined) : Number(v));
const word: Record<string, string> = { hearts: "heart", move: "move", power: "power", utility: "utility", xp: "XP", ap: "AP", key: "key" };
// Face text as the records write it: symbols as words, labels and names joined back in.
const plain = (t: string) => t.replace(/\{gene:([^}]+)\}/g, "[$1 icon]").replace(/\{syn:([^}]+)\}/g, (_, s) => `[${s[0].toUpperCase()}${s.slice(1)}]`).replace(/\{(\w+)\}/g, (_, s) => " " + (word[s] ?? s));
const loose = (s: string) => s.replace(/\(?1 AP\)?/g, " AP").toLowerCase().replace(/\bhearts\b/g, "heart").replace(/\(1 ap\)/g, "ap").replace(/[‘’“”'"]/g, "").replace(/\[[^\]]*icon\]/g, "#").replace(/[^a-z0-9#]+/g, "");
function faceText(f: Face): string {
  return (f.text ?? []).map((l: any) => [l.label, l.trigger, l.ap ? "(" + l.ap + " AP)" : "", l.name ? l.name + ":" : "", l.text].filter(Boolean).join(" ")).map(plain).join(" ");
}

const rows: { n: number; name: string; field: string; record: unknown; face: unknown }[] = [];
for (const f of faces) {
  const c = byN.get(f.n);
  const add = (field: string, record: unknown, face: unknown) => rows.push({ n: f.n, name: f.name, field, record, face });
  if (!c) { add("record", "missing", f.name); continue; }
  // Names keep straight apostrophes (owner ruling 2026-12-01 on names; quote style is a convention).
  if (c.name !== f.name.replace(/[‘’]/g, "'")) add("name", c.name, f.name);
  // The type circle as printed; a Pathfinder keeps its printed type (owner ruling 2026-12-02).
  if (c.type !== f.type) add("type", c.type, f.type);
  if (f.type !== "sector") {
    const pd = f.perDeck ? Number(String(f.perDeck).match(/\d+/)?.[0]) : undefined;
    // Bosses are 1 per deck whether or not the face says so (owner ruling 2026-11-20).
    if ((c.perDeck ?? undefined) !== pd && !(f.type === "boss" && c.perDeck === 1)) add("per deck", c.perDeck, f.perDeck);
    if (c.unique !== !!f.key) add("key", c.unique, f.key);
    if ((c.classLine ?? "") !== (f.class ?? "")) add("class line", c.classLine, f.class);
    const cost = f.cost?.pills, colour = f.cost?.colour;
    const recCost = c.type === "nomster" && c.dp != null ? c.dp : c.callingCost;
    if ((recCost ?? 0) !== (cost ?? 0) && !(c.type === "event")) add("cost", recCost, cost);
    if (colour && c.callingColor && c.callingColor !== colour) add("cost colour", c.callingColor, colour);
    for (const [k, rk] of [["hearts", "hearts"], ["move", "move"], ["power", "power"], ["utility", "utility"], ["xp", "xpWhenKilled"]] as const) {
      const fv = num(f[k]), rv = (c as any)[rk];
      if (fv === "X") { if (!(c.xStats ?? []).includes(k as any)) add(k, rv, "X"); continue; }
      if ((rv ?? undefined) !== fv) add(k, rv, f[k]);
    }
    if ((c.baseAP ?? undefined) !== (f.ap ?? undefined)) add("AP", c.baseAP, f.ap);
    const fg = [...(f.genes ?? [])].sort().join(","), rg = [...c.genetics].sort().join(",");
    if (fg !== rg) add("genes", c.genetics, f.genes);
  } else {
    if ((c.spaces ?? undefined) !== f.spaces) add("spaces", c.spaces, f.spaces);
    if ((c.region ?? "") !== (f.region ?? "")) add("region", c.region, f.region);
  }
  const fs = f.synergy ? f.synergy[0].toUpperCase() + f.synergy.slice(1) : undefined;
  if ((c.synergy ?? undefined) !== fs) add("synergy", c.synergy, fs);
  // An alt art is functionally its original (owner ruling 2026-12-01), so only the original's wording is compared.
  if (!c.id.endsWith("-alt") && loose(c.text ?? "") !== loose(faceText(f))) add("text", c.text, faceText(f));
}

const show = (v: unknown) => (v === undefined ? "–" : typeof v === "string" ? v : JSON.stringify(v));
const byField = new Map<string, number>();
for (const r of rows) byField.set(r.field, (byField.get(r.field) ?? 0) + 1);
console.log(`${faces.length} faces in the sheet; ${new Set(rows.map((r) => r.n)).size} cards differ from their record; ${rows.length} differences.`);
console.log([...byField].map(([k, v]) => `${k} ${v}`).join(", "));
for (const r of rows.filter((r) => r.field !== "text")) console.log(`#${r.n} ${r.name}: ${r.field}  record ${show(r.record)}  face ${show(r.face)}`);
const md = process.argv.indexOf("--md");
if (md > 0) {
  const out = ["| Card | Field | Record | Face |", "|---|---|---|---|", ...rows.map((r) => `| ${r.n} ${r.name} | ${r.field} | ${show(r.record).replace(/\|/g, "\\|")} | ${show(r.face).replace(/\|/g, "\\|")} |`)];
  writeFileSync(process.argv[md + 1], out.join("\n") + "\n");
}
if (rows.length) process.exitCode = 1;
