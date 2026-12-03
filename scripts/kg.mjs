// Query and edit the NomNom knowledge web.
// Two halves: the derived cache (cards, faces, game decks, pages; graph.json, rebuilt on its own when a
// source file is newer) and the live store docs/nomnom/graph/web.jsonl (genes, terms, rulings, readings,
// questions, notes, community notes, official decks), read fresh on every query. Edits go to the live
// store and show up on the next query; nothing is rebuilt.
//
// EDIT (live, no rebuild):
//   node scripts/kg.mjs add ruling "Text." about=card:40,term:ko [date=2026-11-28] [msg=312] [id=ruling:x]
//   node scripts/kg.mjs add reading "Text." about=card:79 from=K8        (also: question, note, term, gene...)
//   node scripts/kg.mjs set reading:x text="New text." about+=card:2 status=open
//   node scripts/kg.mjs link ruling:x settles reading:y      |  unlink ruling:x settles reading:y
//   node scripts/kg.mjs settle reading:x "The owner ruling." [date=]   records the ruling, marks x settled
//   node scripts/kg.mjs drop note:x                          marks it dropped (hidden; kept in the file)
//   node scripts/kg.mjs check                                dangling links, unknown ids
//
// QUERY:
//   node scripts/kg.mjs 54                 card by number (or: pitterpat, "ralph's arm")
//                                        shows the FACE stats; the cards.ts record only where it differs
//   node scripts/kg.mjs gene flying        a gene: rule text, rulings, cards that have it
//   node scripts/kg.mjs term pass          a rule term (also: ko, local, triggers, combat, phases, setup...)
//   node scripts/kg.mjs deck amos          game deck (ralph|amos) with boss and sectors
//   node scripts/kg.mjs where type=nomster synergy=jungle gene=nimble deck=amos   filter cards
//   node scripts/kg.mjs find "Search & Call"   regex over card text, face reads and rules
//   node scripts/kg.mjs open [kind]        open questions (kind filters, e.g. "X", "stats differ", "text differs")
//   node scripts/kg.mjs rulings | readings | questions | community | terms | genes | stats
//   node scripts/kg.mjs deck ralph-starter-beta | amos-starter-beta   official NomNomicon beta lists
//   node scripts/kg.mjs page p11           rulebook page note + verbatim text (where the PDF has a text layer)
//   node scripts/kg.mjs json card:54       raw node
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { build, SOURCES, OUT } from "./kg-build.mjs";
import { loadWeb, saveWeb, newId, overlay, WEB } from "./kg-web.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const stale = () =>
  !existsSync(join(ROOT, OUT)) ||
  SOURCES.some((f) => statSync(join(ROOT, f)).mtimeMs > statSync(join(ROOT, OUT)).mtimeMs);
if (stale()) {
  await build();
  console.log("(graph rebuilt)\n");
}
const web = loadWeb();
const g = overlay(JSON.parse(readFileSync(join(ROOT, OUT), "utf8")), web);
const live = (n) => n.status !== "dropped";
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
  // Face first. The record (Grok-era, untrusted) appears only where it disagrees.
  const f = n.face ? n.face.stats : recordView(n);
  console.log(`#${n.num} ${n.name}  [${f.type}${f.pathfinder ? ", pathfinder" : ""}${f.unique ? ", key" : ""}]${f.rarity ? `  ${f.rarity}` : ""}${n.face ? "" : "  (NO FACE READ: record shown)"}`);
  console.log(`  types: ${n.types?.join(", ") || "–"}${n.perDeck ? `  ·  ${n.perDeck} per deck` : ""}  ·  art ${n.art}`);
  if (f.type === "sector") console.log(`  synergy ${v(f.synergy)}  region ${v(f.region)}  spaces ${v(f.spaces)}/side`);
  else {
    const cost = f.cost === undefined ? "–" : `${f.cost} ${f.color ?? ""}`.trim();
    console.log(`  cost ${cost}  hearts ${v(f.hearts)}  AP ${v(f.ap)}  move ${v(f.move)}  power ${v(f.power)}  utility ${v(f.utility)}${f.xpPrize !== undefined ? `  xp prize ${f.xpPrize}` : ""}  synergy ${v(f.synergy)}`);
    console.log(`  genes: ${f.genes?.join(", ") || "none"}`);
  }
  if (n.face) for (const r of n.face.rules) console.log(`  - ${r}`);
  if (n.encoded) console.log("  (text partly running in the engine as abilities)");
  for (const d of n.recordDiffers ?? []) console.log(`  RECORD DIFFERS: ${d.field} is ${JSON.stringify(d.record)} in cards.ts, face says ${JSON.stringify(d.face)}`);
  if (n.textDiffers) console.log(`  RECORD TEXT DIFFERS: ${n.text}`);
  const rel = (title, ns) => ns.length && console.log(`  ${title}: ${list(ns)}`);
  rel("names", out(n.id, "names"));
  rel("named by", inn(n.id, "names"));
  rel("same name", out(n.id, "same_name"));
  rel("rule terms", out(n.id, "uses"));
  rel("decks", inn(n.id).filter((x) => x.kind === "deck"));
  for (const r of inn(n.id, "about").filter(live)) console.log(`  ${r.name}: ${r.text}  [${r.id}]`);
  if (n.open.length) console.log(`  OPEN: ${n.open.join(" | ")}`);
}

/** The record's stats under the face's field names, for cards with no face read. */
function recordView(n) {
  const [cost, color] = String(n.cost ?? "").split(" ");
  return {
    type: n.type, unique: n.unique, pathfinder: n.pathfinder, cost: cost === "" ? undefined : +cost, color,
    hearts: n.hearts, ap: n.ap, move: n.move, power: n.power, utility: n.utility, xpPrize: n.xpPrize,
    synergy: n.synergy, region: n.region, spaces: n.spaces, genes: n.genes,
  };
}
const fv = (n, k) => (n.face ? n.face.stats : recordView(n))[k];

function showRule(n) {
  console.log(`${n.name}  [${n.kind}${n.page ? `, ${n.page}` : ""}]`);
  console.log(`  ${n.text}`);
  const page = out(n.id, "defined_on")[0];
  if (page) console.log(`  page: ${page.text}`);
  if (n.verbatim) console.log(`  verbatim: ${n.verbatim}`);
  else if (page?.verbatim) console.log(`  page verbatim available: node scripts/kg.mjs json ${page.id}`);
  for (const r of inn(n.id, "about").filter(live)) console.log(`  ${r.name}: ${r.text}  [${r.id}]`);
  const lk = g.edges.filter((e) => e[0] === n.id && !["about", "defined_on"].includes(e[1]));
  const lb = g.edges.filter((e) => e[2] === n.id && !["about", "defined_on", "uses", "has_gene"].includes(e[1]));
  if (lk.length) console.log(`  links: ${lk.map((e) => `${e[1]} ${e[2]}`).join("; ")}`);
  if (lb.length) console.log(`  linked from: ${lb.map((e) => `${e[0]} ${e[1]}`).join("; ")}`);
  if (n.about?.length) console.log(`  about: ${out(n.id, "about").map(label).join("; ")}`);
  if (n.status) console.log(`  status: ${n.status}`);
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
    console.log(`derived cache built ${g.built}; live store ${WEB} (${web.length} lines)`);
    console.log(Object.values(N).reduce((c, n) => ((c[n.kind] = (c[n.kind] ?? 0) + 1), c), { edges: g.edges.length }));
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
      if (k === "gene") return (fv(n, "genes") ?? []).some((gg) => norm(gg).startsWith(x));
      if (k === "deck") return inn(n.id).some((d) => d.id === "deck:" + x);
      if (k === "term") return out(n.id, "uses").some((t) => norm(t.name).startsWith(x) || t.id === "term:" + val);
      if (k === "open") return n.open.some((o) => norm(o).includes(x));
      if (k === "class") return out(n.id, "class").some((c) => norm(c.name).includes(x));
      return norm(fv(n, k) ?? n[k] ?? "") === x;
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
    if (!x) for (const q of Object.values(N).filter((n) => n.kind === "question" && live(n) && n.status !== "settled")) console.log(`question [${q.id}]: ${q.text}`);
    if (!x) console.log(`(not listed: ${cards().filter((n) => n.open.some((s) => s.startsWith("rules text not encoded"))).length} cards whose text is not encoded as abilities; use: open encoded)`);
    break;
  }
  case "rulings":
  case "readings":
  case "terms":
  case "genes":
  case "questions":
  case "community": {
    const kind = cmd === "community" ? cmd : cmd.slice(0, -1);
    // Readings and questions: open ones only, unless "all".
    const want = (x) => live(x) && (arg === "all" || !["reading", "question"].includes(kind) || x.status !== "settled");
    for (const n of Object.values(N).filter((x) => x.kind === kind && want(x))) {
      const about = out(n.id, "about").map(label).join(", ");
      console.log(`[${n.id}] ${n.name}${n.page ? ` (${n.page})` : ""}: ${n.text}${about ? `  → ${about}` : ""}`);
    }
    break;
  }
  case "add": {
    const [kind, text, ...kv] = rest;
    if (!kind || !text) throw new Error('usage: add <kind> "text" [about=a,b] [field=value]');
    const f = fields(kv);
    const id = f.id ?? newId(web, kind, text);
    if (web.some((w) => w.id === id)) throw new Error(id + " already exists; use set");
    delete f.id;
    if (["reading", "question"].includes(kind)) f.status ??= "open";
    if (kind === "ruling") (f.date ??= today(), f.source ??= "owner");
    write([...web, { id, kind, ...f, text }], id, "added");
    break;
  }
  case "set": {
    const [id, ...kv] = rest;
    const w = find(id);
    for (const [k, v, op] of pairs(kv)) {
      if (op === "+=") w[k] = [...new Set([...(w[k] ?? []), ...list1(v)])];
      else if (op === "-=") w[k] = (w[k] ?? []).filter((x) => !list1(v).includes(x));
      else if (v === "") delete w[k];
      else w[k] = k === "about" ? list1(v) : coerce(v);
    }
    write(web, id, "updated");
    break;
  }
  case "link":
  case "unlink": {
    const [a, rel, b] = rest;
    const w = find(a);
    if (!rel || !b) throw new Error("usage: link <id> <rel> <id>");
    w.links = (w.links ?? []).filter(([r, x]) => !(r === rel && x === b));
    if (cmd === "link") w.links.push([rel, b]);
    if (!w.links.length) delete w.links;
    write(web, a, cmd === "link" ? `linked ${rel} ${b}` : `unlinked ${rel} ${b}`);
    break;
  }
  case "settle": {
    const [id, text, ...kv] = rest;
    const w = find(id);
    if (!text) throw new Error('usage: settle <reading|question id> "the owner ruling" [date=]');
    const f = fields(kv);
    const rid = newId(web, "ruling", text);
    const ruling = { id: rid, kind: "ruling", date: f.date ?? today(), source: "owner", about: w.about ?? [], text, links: [["settles", id]] };
    w.status = "settled";
    write([...web, ruling], rid, `added; ${id} marked settled`);
    break;
  }
  case "drop": {
    find(arg).status = "dropped";
    write(web, arg, "dropped (still in the file, hidden from queries)");
    break;
  }
  case "check": {
    const ids = new Set(Object.keys(N));
    let bad = 0;
    for (const w of web) {
      for (const a of [...(w.about ?? []), ...(w.links ?? []).map((l) => l[1])]) {
        if (!ids.has(a)) (bad++, console.log(`${w.id}: unknown ${a}`));
      }
    }
    for (const d of Object.values(N).filter((n) => n.unresolved?.length)) (bad++, console.log(`${d.id}: cards not found: ${d.unresolved.join(", ")}`));
    console.log(bad ? `${bad} problem(s) in ${WEB}` : `${web.length} live nodes, no dangling links`);
    break;
  }
  default:
    show(resolve([cmd, ...rest].join(" ")));
}

function today() {
  const d = new Date(); // local date, not UTC
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function find(id) {
  const w = web.find((x) => x.id === id);
  if (!w) throw new Error(`${id} is not in ${WEB}${N[id] ? " (it is derived from the card files; edit those)" : ""}`);
  return w;
}
function pairs(kv) {
  return kv.map((s) => {
    const m = s.match(/^([a-zA-Z]+)(\+=|-=|=)([\s\S]*)$/);
    if (!m) throw new Error("expected field=value, got " + s);
    return [m[1], m[3], m[2]];
  });
}
function fields(kv) {
  return Object.fromEntries(pairs(kv).map(([k, v]) => [k, k === "about" ? list1(v) : coerce(v)]));
}
function list1(v) {
  return v.split(",").map((x) => x.trim()).filter(Boolean);
}
function coerce(v) {
  return /^-?\d+$/.test(v) ? +v : v;
}
function write(nodes, id, what) {
  saveWeb(nodes);
  const missing = (nodes.find((n) => n.id === id)?.about ?? []).filter((a) => !N[a] && !nodes.some((n) => n.id === a));
  console.log(`${id} ${what}.${missing.length ? ` WARNING: unknown ids ${missing.join(", ")}` : ""}`);
}
