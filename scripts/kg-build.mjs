// Build the DERIVED half of the NomNom knowledge web: docs/nomnom/graph/graph.json (a cache) and INDEX.md.
// Sources: src/data/cards.ts (what the engine plays), docs/nomnom/FACE_READS.md (what the faces print),
// docs/nomnom/RULEBOOK_SEEN.md (one line per rulebook page), src/data/decks.ts (the game decks).
// Hand knowledge (genes, terms, rulings, readings, questions, notes, official decks) is NOT built: it lives in
// docs/nomnom/graph/web.jsonl and scripts/kg-web.mjs lays it over this cache on every query.
// Run: node scripts/kg-build.mjs   (scripts/kg.mjs rebuilds on its own when a source is newer)
import { readFileSync, writeFileSync, statSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { faceStats, recordStats, statDiffs } from "./face-stats.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const p = (f) => join(ROOT, f);
export const SOURCES = [
  "src/data/cards.ts",
  "docs/nomnom/FACE_READS.md",
  "docs/nomnom/RULEBOOK_SEEN.md",
  "src/data/decks.ts",
  "scripts/kg-build.mjs",
  "scripts/face-stats.mjs",
];
export const OUT = "docs/nomnom/graph/graph.json";
const INDEX = "docs/nomnom/graph/INDEX.md";

const numOf = (id) => +id.split("-")[2];
const read = (f) => readFileSync(p(f), "utf8").replace(/\r\n/g, "\n");
// Owner rule (Grok chat #367-#371): these two-word class names are one type each.
const SINGLE_TYPES = ["Kaiju Hunter", "Dino Tamer", "Local Legend"];
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

export async function build() {
  const data = await import(pathToFileURL(p("src/data/cards.ts")).href + "?t=" + Date.now());
  const nodes = {};
  const edges = [];
  const edge = (a, rel, b) => {
    if (nodes[a] && nodes[b] && !edges.some((e) => e[0] === a && e[1] === rel && e[2] === b)) edges.push([a, rel, b]);
  };
  const add = (id, n) => (nodes[id] = { id, ...n });

  // ---- rulebook pages
  for (const line of read("docs/nomnom/RULEBOOK_SEEN.md").split("\n")) {
    const m = line.match(/^\| (p\d\d) \| ([^|]+) \| (.+) \|$/);
    if (m) add("page:" + m[1], { kind: "page", name: `Rulebook ${m[1]} (printed ${m[2].trim()})`, text: m[3].trim() });
  }
  // Verbatim wording from the PDF text layer. The extract breaks lines mid-word but keeps real spaces, so
  // joining lines with nothing restores the text. Image-only pages have almost no text and are skipped.
  for (const n of Object.values(nodes).filter((x) => x.kind === "page")) {
    const f = `artifacts/rulebook-pages/${n.id.slice(5)}.txt`;
    let t;
    try { t = read(f).replace(/\n/g, "").replace(/\s+/g, " ").trim(); } catch { continue; }
    // The text layer sometimes repeats a phrase right after itself ("A B A B C"); keep one copy.
    for (let prev = ""; prev !== t; ) { prev = t; t = t.replace(/(\S.{30,}?) \1/g, "$1"); }
    if (t.split(" ").length >= 20) n.verbatim = t;
  }

  for (const s of ["Jungle", "City", "Mountain", "Desert", "Water", "Tundra"]) add("synergy:" + s.toLowerCase(), { kind: "synergy", name: s });

  // ---- face reads
  const faces = {};
  let cur = null;
  for (const line of read("docs/nomnom/FACE_READS.md").split("\n")) {
    if (line.startsWith("## ")) {
      cur = null;
      continue;
    }
    const h = line.match(/^### (\d+) (.+?)(?: — (\d+) per deck)?(?: \(([A-Z]+)\))?$/);
    if (h) {
      cur = faces[h[1]] ??= { title: h[2], perDeck: h[3] ? +h[3] : undefined, label: h[4], lines: [] };
      continue;
    }
    if (line.startsWith("#")) cur = null;
    if (cur && line.trim() && !line.startsWith(">")) cur.lines.push(line.trim());
  }

  // ---- decks
  // The decks the game plays (src/data/decks.ts). Checked against the official lists (web.jsonl) in kg-web.mjs.
  const dk = await import(pathToFileURL(p("src/data/decks.ts")).href + "?t=" + Date.now());
  const decks = [
    ["deck:ralph", "Ralph (game deck)", dk.RALPH_DECK, dk.RALPH_SECTORS, dk.RALPH_BOSS, "ralph-starter-beta"],
    ["deck:amos", "Amos (game deck)", dk.AMOS_DECK, dk.AMOS_SECTORS, dk.AMOS_BOSS, "amos-starter-beta"],
  ];
  for (const [id, name, , , , official] of decks) add(id, { kind: "deck", name, official, text: `What the game plays (src/data/decks.ts); meant to equal deck:${official}.`, counts: {} });

  // ---- cards
  const byName = new Map();
  for (const c of data.CARDS) {
    const num = numOf(c.id);
    const face = faces[num];
    // Rules lines only: drop my own notes, and follow "Same text as N" on alt-art cards.
    const rulesOf = (f) => (f ? f.lines.filter((l) => l.startsWith("- ")).map((l) => l.slice(2)) : []);
    let faceRules = rulesOf(face).filter((l) => !/^(Owner confirmed|Note:)/.test(l));
    const same = faceRules.length === 1 && faceRules[0].match(/^Same text as (\d+)/);
    if (same) faceRules = rulesOf(faces[same[1]]).filter((l) => !/^(Owner confirmed|Note:)/.test(l));
    const head = face ? face.lines.filter((l) => !l.startsWith("- ")) : [];
    const badge = head.join(" ").match(/Badge: ([^.]*(?:\.[^ ][^.]*)*)\./)?.[1];
    const n = add("card:" + num, {
      kind: "card",
      num,
      name: c.name,
      type: c.type,
      classLine: c.classLine,
      unique: c.unique,
      pathfinder: c.pathfinder,
      perDeck: c.perDeck,
      cost: c.callingCost === undefined ? undefined : `${c.callingCost} ${c.callingColor ?? "?"}`,
      hearts: c.hearts,
      ap: c.baseAP,
      move: c.move,
      power: c.power,
      utility: c.utility,
      xpPrize: c.xpWhenKilled,
      synergy: c.synergy,
      region: c.region,
      spaces: c.spaces,
      genes: c.genetics,
      text: c.text,
      encoded: (c.abilities?.length ?? 0) > 0,
      source: c.source,
      ask: c.ask,
      art: c.art,
      face: face ? { head, rules: faceRules, badge, stats: faceStats(head) } : undefined,
      open: [],
    });
    // Face first: the record is shown only where it disagrees with the face.
    if (n.face) n.recordDiffers = statDiffs(n.face.stats, recordStats(c));
    for (const k of [norm(c.name), norm(face?.title ?? "")]) if (k) byName.set(k, [...new Set([...(byName.get(k) ?? []), n.id])]);
  }

  const namedIn = (abs) => {
    const out = [];
    const walk = (es) => { for (const e of es ?? []) { if (e.named) out.push(e.named); if (e.then) walk(e.then); } };
    for (const a of abs) { if (a.scope?.named) out.push(a.scope.named); if (a.to?.named) out.push(a.to.named); walk(a.do); }
    return out;
  };

  // ---- card edges and open questions
  const quoted = /"([^"]+)"/g;
  for (const c of data.CARDS) {
    const id = "card:" + numOf(c.id);
    const n = nodes[id];
    edge(id, "type", ensure("type:" + c.type, { kind: "type", name: c.type }));
    // Types from the face's class line (owner rule, chat #367-#371): split into words, except the
    // two-word names that are one type. "Food: Sweet" is Food + Sweet. Sectors have no class line.
    n.types = classTypes(n.face?.head?.[0] ?? "", SINGLE_TYPES);
    for (const t of n.types) edge(id, "class", ensure("class:" + norm(t), { kind: "class", name: t }));
    if (c.synergy) edge(id, "synergy", "synergy:" + c.synergy.toLowerCase());
    const body = [c.text, ...(n.face?.rules ?? [])].join("\n");
    for (const m of body.matchAll(quoted)) for (const other of byName.get(norm(m[1])) ?? []) if (other !== id) edge(id, "names", other);
    // Cards an ability names ("Search & Call \"Ralph's Arm\"", "\"Horned Fly\" have +1 power").
    for (const nm of namedIn(c.abilities ?? [])) for (const other of byName.get(norm(nm)) ?? []) if (other !== id) edge(id, "names", other);
    for (const other of byName.get(norm(c.name)) ?? []) if (other !== id) edge(id, "same_name", other);

    // open questions
    for (const a of c.ask) n.open.push(`record field "${a}" is unset`);
    const headTxt = (n.face?.head ?? []).join(" ");
    const xs = [...headTxt.matchAll(/\b(Hearts|Move|Power) X\b|\/ (Power|Move) X\b/g)].map((m) => m[1] ?? m[2]);
    if (xs.length && !c.xStats) n.open.push(`printed "X" for ${[...new Set(xs)].join(", ").toLowerCase()}; needs a rule to compute`);
    // Badges (the "+N" icons beside the art) repeat the stat effects in the text; the text is what counts.
    if (n.face && /\?/.test([...n.face.head, ...n.face.rules].join(" ")))n.open.push("face read has a '?' (unsure)");
    if (n.face && n.face.rules.length && c.text && norm(c.text) !== norm(n.face.rules.join(" "))) {
      n.open.push("record text differs from the face read");
      n.textDiffers = true;
    }
    if (n.recordDiffers?.length) n.open.push(`record stats differ from the face: ${n.recordDiffers.map((d) => d.field).join(", ")}`);
    if (!n.face) n.open.push("no face read");
    if (c.text && !n.encoded && !["sector"].includes(c.type)) n.open.push("rules text not encoded as engine abilities");
  }
  function ensure(id, v) {
    if (!nodes[id]) add(id, v);
    return id;
  }

  // ---- deck membership
  for (const [did, , deck, sectors, boss] of decks) {
    for (const cid of deck) {
      const c = "card:" + numOf(cid);
      edge(did, "contains", c);
      nodes[did].counts[c] = (nodes[did].counts[c] ?? 0) + 1;
    }
    for (const cid of sectors) edge(did, "sector", "card:" + numOf(cid));
    edge(did, "boss", "card:" + numOf(boss));
  }

  const sources = Object.fromEntries(SOURCES.map((f) => [f, statSync(p(f)).mtimeMs]));
  const graph = { built: new Date().toISOString(), sources, counts: count(nodes, edges), nodes, edges };
  mkdirSync(p("docs/nomnom/graph"), { recursive: true });
  writeFileSync(p(OUT), JSON.stringify(graph));
  writeFileSync(p(INDEX), index(nodes));
  return graph;
}

/** Types named by a face-read class line, e.g. "Predator Dino, Key." -> ["Predator", "Dino"]. */
export function classTypes(line, single = SINGLE_TYPES) {
  if (!line || /^(Synergy|Cost|No cost)\b/.test(line)) return [];
  let s = line.split(/\.(\s|$)/)[0].replace(/,\s*Key\b.*$/, "").replace(/\s*\([^)]*\)/g, "").trim();
  if (/^Transform:/.test(s)) return [];
  s = s.replace(/^Food:\s*/, "Food ");
  const out = [];
  for (const one of single) if (s.includes(one)) { out.push(one); s = s.replace(one, " "); }
  return [...out, ...s.split(/\s+/).filter(Boolean)];
}

function count(nodes, edges) {
  const c = { edges: edges.length };
  for (const n of Object.values(nodes)) c[n.kind] = (c[n.kind] ?? 0) + 1;
  return c;
}

function index(nodes) {
  const cards = Object.values(nodes).filter((n) => n.kind === "card").sort((a, b) => a.num - b.num);
  const v = (x) => (x === undefined ? "–" : x);
  const rows = cards.map((n) => {
    // Face stats; the record only for a card with no face read.
    const f = n.face?.stats ?? { type: n.type, cost: n.cost, hearts: n.hearts, ap: n.ap, move: n.move, power: n.power, utility: n.utility, synergy: n.synergy, region: n.region, spaces: n.spaces, genes: n.genes };
    const cost = f.cost === undefined ? "–" : f.color ? `${f.cost} ${f.color}` : f.cost;
    const stats = f.type === "sector"
      ? `${v(f.synergy)}, ${v(f.region)}, ${v(f.spaces)} sp`
      : `${cost} | H${v(f.hearts)} AP${v(f.ap)} M${v(f.move)} P${v(f.power)} U${v(f.utility)} | ${v(f.synergy)} | ${f.genes?.join(", ") || "–"}`;
    const flags = n.open.filter((o) => !o.startsWith("rules text not encoded")).length ? " ⚠" : "";
    return `| ${n.num} | ${n.name}${flags} | ${f.type ?? n.type} | ${stats} |`;
  });
  return [
    "# Card index (generated)",
    "",
    "Generated by `node scripts/kg-build.mjs` from the face reads (the record only where a card has no face read). Do not edit. ⚠ = an open question;",
    "see `node scripts/kg.mjs open`. Columns: cost | hearts AP move power utility | synergy | genes.",
    "",
    "| # | Name | Type | Stats |",
    "|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const g = await build();
  console.log("graph built:", JSON.stringify(g.counts));
}
