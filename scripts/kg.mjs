// Query the NomNom knowledge graph. Rebuilds it first when any source is newer.
//
//   node scripts/kg.mjs 54                 card by number (or: pitterpat, "ralph's arm")
//   node scripts/kg.mjs gene flying        a gene: rule text, rulings, cards that have it
//   node scripts/kg.mjs term pass          a rule term (also: ko, local, triggers, combat, phases, setup...)
//   node scripts/kg.mjs deck hunger        deck list with boss and sectors
//   node scripts/kg.mjs where type=nomster synergy=jungle gene=nimble deck=hunger   filter cards
//   node scripts/kg.mjs find "Search & Call"   regex over card text, face reads and rules
//   node scripts/kg.mjs open [kind]        open questions (kind filters, e.g. "X", badge, differs)
//   node scripts/kg.mjs rulings | readings | questions | community | terms | genes | stats
//   node scripts/kg.mjs deck ralph-starter-beta | amos-starter-beta   official NomNomicon beta lists
//   node scripts/kg.mjs page p11           rulebook page note + verbatim text (where the PDF has a text layer)
//   node scripts/kg.mjs json card:54       raw node
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { build, SOURCES, OUT } from "./kg-build.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const stale = () =>
  !existsSync(join(ROOT, OUT)) ||
  SOURCES.some((f) => statSync(join(ROOT, f)).mtimeMs > statSync(join(ROOT, OUT)).mtimeMs);
if (stale()) {
  await build();
  console.log("(graph rebuilt)\n");
}
const g = JSON.parse(readFileSync(join(ROOT, OUT), "utf8"));
const N = g.nodes;
const out = (a, rel) => g.edges.filter((e) => e[0] === a && (!rel || e[1] === rel)).map((e) => N[e[2]]);
const inn = (b, rel) => g.edges.filter((e) => e[2] === b && (!rel || e[1] === rel)).map((e) => N[e[0]]);
const norm = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
const label = (n) => (n.kind === "card" ? `${n.num} ${n.name}` : n.name);
const list = (ns) => ns.map(label).join("; ") || "–";
const v = (x) => (x === undefined || x === null ? "–" : x);

function resolve(q, kind) {
  if (N[q]) return N[q];
  const all = Object.values(N).filter((n) => !kind || n.kind === kind);
  if (/^\d+$/.test(q)) return N["card:" + q];
  const k = norm(q);
  return (
    all.find((n) => norm(n.name) === k || n.id.endsWith(":" + q.toLowerCase())) ??
    all.find((n) => norm(n.name).startsWith(k)) ??
    all.find((n) => norm(n.name).includes(k))
  );
}

function showCard(n) {
  console.log(`#${n.num} ${n.name}  [${n.type}${n.pathfinder ? ", pathfinder" : ""}${n.unique ? ", key" : ""}]  source: ${n.source}`);
  console.log(`  types: ${n.types?.join(", ") || "–"}${n.perDeck ? `  ·  ${n.perDeck} per deck` : ""}  ·  art ${n.art}`);
  if (n.type === "sector") console.log(`  synergy ${v(n.synergy)}  region ${v(n.region)}  spaces ${v(n.spaces)}/side`);
  else {
    console.log(`  cost ${v(n.cost)}  hearts ${v(n.hearts)}  AP ${v(n.ap)}  move ${v(n.move)}  power ${v(n.power)}  utility ${v(n.utility)}${n.xpPrize !== undefined ? `  xp prize ${n.xpPrize}` : ""}  synergy ${v(n.synergy)}`);
    console.log(`  genes: ${n.genes.join(", ") || "none"}`);
  }
  console.log(`  record text: ${n.text || "–"}${n.encoded ? "  (encoded as ops)" : ""}`);
  if (n.face) {
    console.log(`  face: ${n.face.head.join(" ")}`);
    for (const r of n.face.rules) console.log(`    - ${r}`);
  }
  const rel = (title, ns) => ns.length && console.log(`  ${title}: ${list(ns)}`);
  rel("names", out(n.id, "names"));
  rel("named by", inn(n.id, "names"));
  rel("same name", out(n.id, "same_name"));
  rel("rule terms", out(n.id, "uses"));
  rel("decks", inn(n.id).filter((x) => x.kind === "deck"));
  for (const r of inn(n.id, "about")) console.log(`  ${r.name}: ${r.text}`);
  if (n.open.length) console.log(`  OPEN: ${n.open.join(" | ")}`);
}

function showRule(n) {
  console.log(`${n.name}  [${n.kind}${n.page ? `, ${n.page}` : ""}]`);
  console.log(`  ${n.text}`);
  const page = out(n.id, "defined_on")[0];
  if (page) console.log(`  page: ${page.text}`);
  if (n.verbatim) console.log(`  verbatim: ${n.verbatim}`);
  else if (page?.verbatim) console.log(`  page verbatim available: node scripts/kg.mjs json ${page.id}`);
  for (const r of inn(n.id, "about")) console.log(`  ${r.name}: ${r.text}`);
  const cards = inn(n.id).filter((x) => x.kind === "card");
  if (cards.length) console.log(`  cards (${cards.length}): ${list(cards)}`);
}

function show(n) {
  if (!n) return console.log("no match");
  if (n.kind === "card") return showCard(n);
  if (n.kind === "deck") {
    console.log(`${n.name} deck — ${n.text}`);
    console.log(`  boss: ${list(out(n.id, "boss"))}`);
    console.log(`  sectors: ${list(out(n.id, "sector"))}`);
    const cs = out(n.id, "contains");
    const total = n.counts ? Object.values(n.counts).reduce((a, b) => a + b, 0) : cs.length;
    console.log(`  cards (${total}): ${cs.map((c) => (n.counts?.[c.id] ? `${n.counts[c.id]}× ` : "") + label(c)).join("; ")}`);
    if (n.unresolved?.length) console.log(`  NOT FOUND: ${n.unresolved.join(", ")}`);
    if (n.matchesOfficial !== undefined) console.log(`  matches the official list: ${n.matchesOfficial ? "yes" : "NO"}`);
    return;
  }
  if (["synergy", "type", "class"].includes(n.kind)) {
    const cards = inn(n.id);
    return console.log(`${n.kind} ${n.name} (${cards.length}): ${list(cards)}`);
  }
  showRule(n);
}

const cards = () => Object.values(N).filter((n) => n.kind === "card").sort((a, b) => a.num - b.num);
const [cmd, ...rest] = process.argv.slice(2);
const arg = rest.join(" ");
switch (cmd) {
  case undefined:
  case "stats":
    console.log(`built ${g.built}`, g.counts);
    console.log("usage: see the header of scripts/kg.mjs");
    break;
  case "gene":
  case "term":
  case "deck":
  case "card":
  case "synergy":
  case "class":
  case "type":
  case "page":
    show(resolve(arg, cmd));
    break;
  case "json":
    console.log(JSON.stringify(resolve(arg), null, 2));
    break;
  case "where": {
    const tests = rest.map((kv) => kv.split("=")).map(([k, val]) => (n) => {
      const x = norm(val);
      if (k === "gene") return n.genes.some((gg) => norm(gg).startsWith(x));
      if (k === "deck") return inn(n.id).some((d) => d.id === "deck:" + x);
      if (k === "term") return out(n.id, "uses").some((t) => norm(t.name).startsWith(x) || t.id === "term:" + val);
      if (k === "open") return n.open.some((o) => norm(o).includes(x));
      if (k === "class") return out(n.id, "class").some((c) => norm(c.name).includes(x));
      return norm(n[k] ?? "") === x;
    });
    const hits = cards().filter((n) => tests.every((t) => t(n)));
    console.log(`${hits.length} cards: ${list(hits)}`);
    break;
  }
  case "find": {
    const re = new RegExp(arg, "i");
    for (const n of cards()) {
      const lines = [n.text, ...(n.face?.rules ?? [])].filter((l) => l && re.test(l));
      if (lines.length) console.log(`${n.num} ${n.name}: ${[...new Set(lines)].join(" || ")}`);
    }
    for (const n of Object.values(N).filter((x) => x.kind !== "card" && x.text && re.test(x.text))) console.log(`[${n.kind}] ${n.name}: ${n.text}`);
    for (const n of Object.values(N).filter((x) => x.verbatim && re.test(x.verbatim))) {
      const i = n.verbatim.search(re);
      console.log(`[rulebook ${n.id.slice(5)} verbatim] …${n.verbatim.slice(Math.max(0, i - 160), i + 240)}…`);
    }
    break;
  }
  case "open": {
    const x = norm(arg);
    for (const n of cards()) {
      const o = n.open.filter((s) => (x ? norm(s).includes(x) : !s.startsWith("rules text not encoded")));
      if (o.length) console.log(`${n.num} ${n.name}: ${o.join(" | ")}`);
    }
    if (!x) for (const q of Object.values(N).filter((n) => n.kind === "question")) console.log(`question: ${q.text}`);
    if (!x) console.log(`(not listed: ${cards().filter((n) => n.open.some((s) => s.startsWith("rules text not encoded"))).length} cards whose text is not encoded as ops; use: open encoded)`);
    break;
  }
  case "rulings":
  case "readings":
  case "terms":
  case "genes":
  case "questions":
  case "community": {
    const kind = cmd === "community" ? cmd : cmd.slice(0, -1);
    for (const n of Object.values(N).filter((x) => x.kind === kind)) {
      const about = out(n.id, "about").map(label).join(", ");
      console.log(`${n.name}${n.page ? ` (${n.page})` : ""}: ${n.text}${about ? `  → ${about}` : ""}`);
    }
    break;
  }
  default:
    show(resolve([cmd, ...rest].join(" ")));
}
