// Compare the two independent face reads (Phase F3): docs/nomnom/face-reads/a/<n>.json against b/<n>.json.
// Run: node scripts/faces-compare.mjs            list every difference and every doubt
//      node scripts/faces-compare.mjs --merge    also write the cards on which both reads agree, with no
//                                                open doubt, into docs/nomnom/faces.jsonl, replacing what is there.
// face-reads/settled.json maps a card number to how its readers' doubts were settled.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "docs/nomnom/face-reads");
const nums = (d) => (existsSync(join(DIR, d)) ? readdirSync(join(DIR, d)).filter((f) => /^\d+\.json$/.test(f)).map((f) => +f.split(".")[0]) : []);
const load = (d, n) => canon(JSON.parse(readFileSync(join(DIR, d, n + ".json"), "utf8")));
const SETTLED = existsSync(join(DIR, "settled.json")) ? JSON.parse(readFileSync(join(DIR, "settled.json"), "utf8")) : {};
// Conventions (FACE_NOTATION.md): quote style and spacing next to symbols are not differences.
const text = (v) =>
  v
    .replace(/[‘’]/g, "’").replace(/[“”]/g, "”")
    .replace(/\{gene:quick-reflex\}/g, "{gene:quick-reflexes}")
    .replace(/\s+/g, " ")
    .replace(/ ?\/ ?(?=[+\-\d{])/g, "/")
    .replace(/([+\-]?\d+|X) (?=\{(hearts|move|power|utility|xp|ap)\})/g, "$1")
    .replace(/\} (?=[.,;:)])/g, "}")
    .trim();
/** A read in canonical form: the same record, with the conventions applied. */
function canon(v, key) {
  if (typeof v === "string") return key === "file" ? v : text(v);
  // A synergy label followed by a black trigger label keeps the trigger in its own field (FACE_NOTATION.md).
  if (v && v.kind === "synergy" && !v.trigger && typeof v.text === "string") {
    const m = v.text.match(/^([A-Z][A-Z’']*:)\s*/);
    if (m) v = { ...v, trigger: m[1], text: v.text.slice(m[0].length) };
  }
  if (Array.isArray(v)) return v.map((x) => canon(x));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "badges" && x == null ? [] : canon(x, k)]));
  return v;
}
const norm = (v) => (typeof v === "string" ? v.replace(/’/g, "'").replace(/”/g, '"') : v);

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
  if (!out.length && (!doubts.length || SETTLED[n])) { agreed.push({ ...a, unsure: [], ...(SETTLED[n] ? { settled: SETTLED[n] } : {}) }); continue; }
  differing++;
  console.log(`\n#${n} ${a.name}`);
  for (const [p, x, y] of out) console.log(`  ${p}\n    a: ${JSON.stringify(x)}\n    b: ${JSON.stringify(y)}`);
  for (const d of doubts) console.log(`  unsure ${d}`);
}
console.log(`\n${both.length} cards read twice; ${agreed.length} agree with no open doubt; ${differing} to settle. Read once only: ${[...A, ...B].filter((n) => !(A.has(n) && B.has(n))).length}.`);

if (process.argv.includes("--merge")) {
  const file = join(ROOT, "docs/nomnom/faces.jsonl");
  const rows = new Map(readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => [JSON.parse(l).n, l]));
  let added = 0;
  for (const r of agreed) { rows.set(r.n, JSON.stringify(r)); added++; }
  writeFileSync(file, [...rows.entries()].sort((x, y) => x[0] - y[0]).map((e) => e[1]).join("\n") + "\n");
  console.log(`faces.jsonl: ${added} written, ${rows.size} of 167 in the sheet.`);
}
