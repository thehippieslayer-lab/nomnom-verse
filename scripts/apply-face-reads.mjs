#!/usr/bin/env node
/**
 * Turn docs/nomnom/FACE_READS.md into card-record values.
 *
 *   node scripts/apply-face-reads.mjs              dry run: report only, writes nothing
 *   node scripts/apply-face-reads.mjs --out <file> write the patched records to <file>
 *   node scripts/apply-face-reads.mjs --write      patch src/data/cards.ts in place
 *
 * Rules:
 * - A value the record already holds is never replaced on an owner-confirmed
 *   record. The disagreement is reported instead.
 * - Missing values are filled from the sheet. A record that was "ask" becomes "face".
 * - Nothing is invented: "X" stats and item badges have no field in the record type,
 *   so they are reported and left out.
 * - `ops` (the abilities the engine can run) are never touched.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SHEET = join(root, "docs/nomnom/FACE_READS.md");
const RECORDS = join(root, "src/data/cards.ts");

const GENES = new Map([
  ["boost", "boost"], ["defense mechanism", "defense-mechanism"], ["digger", "digger"],
  ["focus", "focus"], ["flying", "flying"], ["genius", "genius"], ["hunter", "hunter"],
  ["imposing", "imposing"], ["long range", "long-range"], ["nimble", "nimble"],
  ["quick reflex", "quick-reflexes"], ["reach", "reach"], ["siphon", "siphon"],
  ["tough skin", "tough-skin"],
]);
const MULTIWORD_TYPES = ["kaiju hunter"];
const NOTE = /^(Note:|\?|Owner confirmed|Same text as)/;

export function parseSheet(md) {
  const reads = new Map();
  for (const block of md.split(/^### /m).slice(1)) {
    const lines = block.split(/\r?\n/);
    const head = lines[0];
    const n = Number(head.match(/^(\d+)/)?.[1]);
    if (!n) continue;
    const body = lines.slice(1).filter((l) => l && !l.startsWith(">") && !l.startsWith("## "));
    const stat = body.filter((l) => !l.startsWith("- ")).join(" ");
    const bullets = body.filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim());
    const num = (re, src = stat) => {
      const m = src.match(re);
      return m && m[1] !== "X" ? Number(m[1]) : undefined;
    };
    const r = { n, head, unknown: [] };
    r.perDeck = num(/— (\d+) per deck/, head);
    r.altOf = num(/\(ALT of (\d+)\)/, head);
    r.kind = (head.match(/\((BOSS|RELIC|EVENT|TRANSFORMATION|SECTOR)/) || [])[1];
    if (/^Synergy:/.test(stat)) r.kind = "SECTOR";
    r.cost = num(/Cost (\d+)/);
    if (r.cost !== undefined) r.color = (stat.match(/Cost \d+ (green|red|yellow)/) || [])[1] ?? "green";
    r.hearts = num(/Hearts (\d+|X)/);
    r.ap = num(/\bAP (\d+)/);
    r.move = num(/Move (\d+|X)/);
    r.power = num(/Power (\d+|X)/);
    r.pack = num(/Pack (\d+)/);
    r.xp = num(/XP (\d+)/);
    for (const k of ["Hearts", "Move", "Power"]) if (new RegExp(`${k} X`).test(stat)) r.unknown.push(`${k} X`);
    r.synergy = (stat.match(/Synergy: (\w+)/) || [])[1];
    r.rarity = (stat.match(/Rarity (\w+)/) || [])[1];
    r.region = (stat.match(/Region: ([^.]+(?:\. City)?)\./) || [])[1];
    r.spaces = num(/Spaces: (\d+) per side/);
    r.badge = (stat.match(/Badge: ([^.]+)\./) || [])[1];
    const g = (stat.match(/Genes?(?: strip)?: ([^.]*)/) || [])[1];
    r.genesStated = g !== undefined;
    r.genes = [];
    if (g && !/none/i.test(g)) {
      for (const name of g.split(/,\s*/)) {
        const id = GENES.get(name.trim().toLowerCase());
        if (id) r.genes.push(id);
        else r.unknown.push(`gene "${name.trim()}"`);
      }
    }
    if (r.kind !== "SECTOR" && r.kind !== "EVENT") {
      const cls = stat.split(". ")[0];
      r.key = /, Key$/.test(cls) && !/no Key/.test(cls);
      r.classLine = cls.replace(/, Key$/, "").replace(/ \(no Key[^)]*\)/, "").trim();
    }
    r.sameAs = num(/^Same text as (\d+)/, bullets.find((b) => /^Same text as/.test(b)) ?? "");
    r.text = bullets.filter((b) => !NOTE.test(b)).join(" ");
    reads.set(n, r);
  }
  for (const r of reads.values()) {
    const src = reads.get(r.sameAs ?? r.altOf);
    if (src && !r.text) r.text = src.text;
  }
  return reads;
}

function classTypes(line) {
  let s = line.toLowerCase().replace(/[:,]/g, " ");
  const out = [];
  for (const m of MULTIWORD_TYPES) if (s.includes(m)) { out.push(m); s = s.replace(m, " "); }
  return [...out, ...s.split(/\s+/).filter(Boolean)];
}

const q = (v) => JSON.stringify(v);

/** Patch one record's source text. Returns the new text plus what happened. */
function patchRecord(block, r, report) {
  const owner = /source: "owner"/.test(block);
  const type = (block.match(/type: "(\w+)"/) || [])[1];
  const name = (block.match(/name: "([^"]*)"/) || [])[1];
  const tag = `${r.n} ${name}`;
  let out = block;
  let filled = 0;

  const get = (field) => {
    const m = out.match(new RegExp(`^    ${field}: (.*),$`, "m"));
    return m ? m[1] : undefined;
  };
  const set = (field, value, before = "genetics") => {
    if (value === undefined) return;
    const lit = q(value);
    const cur = get(field);
    if (cur === undefined) {
      out = out.replace(new RegExp(`^(    ${before}: )`, "m"), `    ${field}: ${lit},\n$1`);
      filled++;
    } else if (cur !== lit) {
      if (owner) report.kept.push(`${tag}: ${field} record ${cur} / face ${lit}`);
      else {
        out = out.replace(new RegExp(`^    ${field}: .*,$`, "m"), `    ${field}: ${lit},`);
        report.replaced.push(`${tag}: ${field} ${cur} -> ${lit}`);
      }
    }
  };

  set("perDeck", r.perDeck, "art");
  if (r.color === "yellow") set("pathfinder", true);
  set("callingColor", r.color);
  set("callingCost", r.cost);
  set("hearts", r.hearts);
  set("baseAP", r.ap);
  set("move", r.move);
  set("power", r.power);
  if (type === "champion" || type === "transformation" || r.color === "yellow") set("utility", r.pack);
  set("synergy", r.synergy);
  if (type === "sector") {
    set("region", r.region);
    set("spaces", r.spaces);
  }
  if (type === "nomster" || r.color === "yellow") set("xpWhenKilled", r.xp, "text");
  if (r.color === "red") set("dp", r.cost, "text");
  if (r.key !== undefined && !owner && type !== "boss") set("unique", r.key);

  if (r.classLine && get("classLine") === '""') {
    out = out.replace(/^    classLine: "",$/m, `    classLine: ${q(r.classLine)},`);
    filled++;
    out = out.replace(/^    classTypes: \[\],$/m, `    classTypes: ${q(classTypes(r.classLine))},`);
  }
  if (r.genesStated) {
    const cur = get("genetics");
    const lit = `[${r.genes.map(q).join(", ")}]`;
    const norm = (s) => s.replace(/\s/g, "").split(/[[\],]/).filter(Boolean).sort().join();
    if (norm(cur ?? "[]") !== norm(lit)) {
      if (cur === "[]" || !owner) { out = out.replace(/^    genetics: .*,$/m, `    genetics: ${lit},`); filled++; }
      else report.kept.push(`${tag}: genetics record ${cur} / face ${lit}`);
    }
  }
  if (r.text) {
    if (get("text") === '""') { out = out.replace(/^    text: "",$/m, `    text: ${q(r.text)},`); filled++; }
    else report.textKept.push(tag);
  }

  // Drop "ask" entries the sheet has now answered.
  const now = (f) => new RegExp(`^    ${f}: `, "m").test(out);
  out = out.replace(/^    ask: \[(.*)\],$/m, (_, inner) => {
    const left = inner.split(",").map((s) => s.trim()).filter(Boolean).filter((s) => !now(JSON.parse(s)));
    return `    ask: [${left.join(", ")}],`;
  });
  if (!owner && filled) out = out.replace(/source: "ask"/, 'source: "face"');

  if (r.badge && !/^No badge/i.test(r.badge)) report.notEncoded.push(`${tag}: badge ${r.badge}`);
  for (const u of r.unknown) report.notEncoded.push(`${tag}: ${u}`);
  report.filled += filled;
  if (out !== block) report.touched++;
  return out;
}

export function apply(recordsText, reads) {
  const report = { filled: 0, touched: 0, kept: [], replaced: [], textKept: [], notEncoded: [], noRead: [] };
  const parts = recordsText.split(/(?=^  \{\r?\n    id: ")/m);
  const out = parts.map((part) => {
    const n = Number((part.match(/setCode: "KS-BS-(\d+)"/) || [])[1]);
    if (!n) return part;
    const r = reads.get(n);
    if (!r) { report.noRead.push(String(n)); return part; }
    const end = part.search(/^  \},?\r?$/m);
    return patchRecord(part.slice(0, end), r, report) + part.slice(end);
  });
  return { text: out.join(""), report };
}

function main() {
  const args = process.argv.slice(2);
  const outIdx = args.indexOf("--out");
  const target = args.includes("--write") ? RECORDS : outIdx >= 0 ? args[outIdx + 1] : null;
  const reads = parseSheet(readFileSync(SHEET, "utf8"));
  const { text, report } = apply(readFileSync(RECORDS, "utf8"), reads);
  const show = (title, list, max = 60) => {
    if (!list.length) return;
    console.log(`\n${title} (${list.length})`);
    for (const l of list.slice(0, max)) console.log("  " + l);
    if (list.length > max) console.log(`  … ${list.length - max} more`);
  };
  console.log(`sheet entries: ${reads.size}; records changed: ${report.touched}; values filled: ${report.filled}`);
  show("Owner-confirmed value kept, face differs", report.kept);
  show("Unconfirmed value replaced by the face", report.replaced);
  show("Record already had text, kept", report.textKept, 200);
  show("On the face but not encodable yet", report.notEncoded, 200);
  show("Records with no sheet entry", report.noRead);
  if (target) { writeFileSync(target, text); console.log(`\nwrote ${target}`); }
  else console.log("\ndry run: nothing written");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
