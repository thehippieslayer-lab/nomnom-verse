// Compare the two independent face reads (Phase F3): docs/nomnom/face-reads/a/<n>.json against b/<n>.json.
// Run: node scripts/faces-compare.mjs            list every difference and every doubt
//      node scripts/faces-compare.mjs --merge    also write the cards on which both reads agree, with no
//                                                doubt, into docs/nomnom/faces.jsonl (cards already there stay)
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "docs/nomnom/face-reads");
const nums = (d) => (existsSync(join(DIR, d)) ? readdirSync(join(DIR, d)).filter((f) => /^\d+\.json$/.test(f)).map((f) => +f.split(".")[0]) : []);
const load = (d, n) => JSON.parse(readFileSync(join(DIR, d, n + ".json"), "utf8"));
// Spacing and quote style are compared loosely; everything else exactly.
const norm = (v) => (typeof v === "string" ? v.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim() : v);

function diff(a, b, path, out) {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return out.push([path, a, b]);
    return a.forEach((x, i) => diff(x, b[i], `${path}[${i}]`, out));
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (k !== "unsure") diff(a[k], b[k], path ? `${path}.${k}` : k, out);
    return;
  }
  if (norm(a) !== norm(b) && !(a == null && b == null)) out.push([path, a, b]);
}

const A = new Set(nums("a")), B = new Set(nums("b"));
const both = [...A].filter((n) => B.has(n)).sort((x, y) => x - y);
const agreed = [];
let differing = 0;
for (const n of both) {
  const a = load("a", n), b = load("b", n), out = [];
  diff(a, b, "", out);
  const doubts = [...(a.unsure ?? []).map((u) => "a: " + (typeof u === "string" ? u : JSON.stringify(u))), ...(b.unsure ?? []).map((u) => "b: " + (typeof u === "string" ? u : JSON.stringify(u)))];
  if (!out.length && !doubts.length) { agreed.push(a); continue; }
  differing++;
  console.log(`\n#${n} ${a.name}`);
  for (const [p, x, y] of out) console.log(`  ${p}\n    a: ${JSON.stringify(x)}\n    b: ${JSON.stringify(y)}`);
  for (const d of doubts) console.log(`  unsure ${d}`);
}
console.log(`\n${both.length} cards read twice; ${agreed.length} agree with no doubt; ${differing} to settle. Read once only: ${[...A, ...B].filter((n) => !(A.has(n) && B.has(n))).length}.`);

if (process.argv.includes("--merge")) {
  const file = join(ROOT, "docs/nomnom/faces.jsonl");
  const rows = new Map(readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => [JSON.parse(l).n, l]));
  let added = 0;
  for (const r of agreed) if (!rows.has(r.n)) { rows.set(r.n, JSON.stringify(r)); added++; }
  writeFileSync(file, [...rows.entries()].sort((x, y) => x[0] - y[0]).map((e) => e[1]).join("\n") + "\n");
  console.log(`faces.jsonl: ${added} added, ${rows.size} of 167 in the sheet.`);
}
