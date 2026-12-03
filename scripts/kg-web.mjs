// The live half of the NomNom knowledge web: docs/nomnom/graph/web.jsonl.
//
// One node per line. Everything a person states or I decide lives here: genes, rule terms, owner rulings,
// engine readings, open questions, community notes, notes, official deck lists. It is read on every query
// and never built, so a change made with `node scripts/kg.mjs add|set|link|settle|drop` shows up at once.
// The derived half (cards, face reads, game decks, rulebook pages) is cached in graph.json by kg-build.mjs.
//
// A line: {"id":"ruling:piercing-ignores-tough-skin","kind":"ruling","date":"2026-11-19","source":"owner",
//          "text":"Piercing ignores Tough Skin.","about":["term:piercing","gene:tough-skin"]}
// Optional: "status" ("open" | "settled" | "dropped"), "links": [[rel, id], ...], and any kind-specific
// fields (gene/term: name, page, match; deck: cards, sectors, boss, source, notes).
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const WEB = "docs/nomnom/graph/web.jsonl";
const FILE = join(ROOT, WEB);

/** Kinds in file order. Unknown kinds go last, in the order they were added. */
export const KINDS = ["gene", "term", "ruling", "reading", "question", "note", "community", "deck"];

export function loadWeb() {
  if (!existsSync(FILE)) return [];
  return readFileSync(FILE, "utf8")
    .split(/\r?\n/)
    .map((l, i) => {
      if (!l.trim()) return null;
      try {
        return JSON.parse(l);
      } catch (e) {
        throw new Error(`${WEB} line ${i + 1}: ${e.message}`);
      }
    })
    .filter(Boolean);
}

/** Writes the whole file through a temp file and a rename, grouped by kind, one node per line. */
export function saveWeb(nodes) {
  const rank = (k) => (KINDS.includes(k) ? KINDS.indexOf(k) : KINDS.length);
  const sorted = nodes.map((n, i) => [n, i]).sort((a, b) => rank(a[0].kind) - rank(b[0].kind) || a[1] - b[1]).map((x) => x[0]);
  const ids = new Set();
  for (const n of sorted) {
    if (!n.id || !n.kind) throw new Error("a node needs an id and a kind: " + JSON.stringify(n));
    if (ids.has(n.id)) throw new Error("duplicate id " + n.id);
    ids.add(n.id);
  }
  const tmp = FILE + ".tmp";
  writeFileSync(tmp, sorted.map((n) => JSON.stringify(n)).join("\n") + "\n");
  renameSync(tmp, FILE);
}

export const slug = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .split("-")
    .slice(0, 6)
    .join("-");

/** A fresh id for a new node: kind:slug-of-text, with -2, -3... when taken. */
export function newId(nodes, kind, text) {
  const base = `${kind}:${slug(text) || "item"}`;
  const taken = new Set(nodes.map((n) => n.id));
  let id = base;
  for (let k = 2; taken.has(id); k++) id = `${base}-${k}`;
  return id;
}

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

/** A display name for nodes that do not carry one. */
function nameOf(n) {
  if (n.name) return n.name;
  if (n.kind === "ruling") return n.msg ? `Owner ruling (Grok chat #${n.msg})` : `Owner ruling ${n.date ?? ""}`.trim();
  // A settled reading is history: the owner's ruling that settled it is what holds, and may say the opposite.
  if (n.kind === "reading") return n.status === "settled" ? `Old engine reading${n.from ? ` (${n.from})` : ""}, REPLACED by the owner's ruling (follow the ruling, not this text); it read` : `Engine reading${n.from ? ` (${n.from})` : ""}, not ruled`;
  if (n.kind === "question") return `Open question${n.msg ? ` (Grok chat #${n.msg})` : ""}${n.status === "settled" ? ", settled" : ""}`;
  if (n.kind === "community") return "Community note (NomNomicon, not a rule)";
  if (n.kind === "note") return `Note${n.date ? ` ${n.date}` : ""}`;
  return n.id;
}

/**
 * Lay the live web over the derived graph. Returns a new {nodes, edges}; the cached graph is untouched.
 * Edges whose ends are missing after the merge are dropped, and reported in `dangling`.
 */
export function overlay(base, web = loadWeb()) {
  const nodes = { ...base.nodes };
  const edges = [...base.edges];
  const seen = new Set(edges.map((e) => e.join("\u0000")));
  const edge = (a, rel, b) => {
    const k = [a, rel, b].join("\u0000");
    if (!seen.has(k)) (seen.add(k), edges.push([a, rel, b]));
  };
  for (const w of web) {
    const n = { ...w, name: nameOf(w) };
    nodes[w.id] = n;
  }
  const cards = Object.values(nodes).filter((n) => n.kind === "card");

  for (const w of web) {
    for (const a of w.about ?? []) edge(w.id, "about", a);
    for (const [rel, b] of w.links ?? []) edge(w.id, rel, b);
    if (w.page) edge(w.id, "defined_on", "page:" + w.page);
  }

  // Rule terms a card's text uses, and the genes it has (the card nodes are derived; the terms and genes live).
  const terms = web.filter((w) => w.kind === "term" && w.match).map((w) => [w.id, new RegExp(w.match)]);
  for (const c of cards) {
    const body = [c.text, ...(c.face?.rules ?? [])].join("\n");
    for (const [tid, re] of terms) if (re.test(body)) edge(c.id, "uses", tid);
    for (const g of c.genes ?? []) edge(c.id, "has_gene", "gene:" + g);
  }

  // Official deck lists, resolved to cards by name (lowest card number wins, so an alt-art copy is never picked).
  const byName = new Map();
  for (const c of [...cards].sort((a, b) => a.num - b.num)) {
    for (const k of [norm(c.name), norm(c.face?.title)]) if (k && !byName.has(k)) byName.set(k, c.id);
  }
  for (const d of web.filter((w) => w.kind === "deck")) {
    const n = (nodes[d.id] = { ...nodes[d.id], text: `${d.source ?? ""} ${d.notes ?? ""}`.trim(), counts: {}, unresolved: [] });
    const link = (rel, name, k = 1) => {
      const cid = byName.get(norm(name));
      if (!cid) return n.unresolved.push(name);
      edge(d.id, rel, cid);
      if (rel === "contains") n.counts[cid] = k;
    };
    for (const [k, name] of d.cards ?? []) link("contains", name, k);
    for (const s of d.sectors ?? []) link("sector", s);
    if (d.boss) link("boss", d.boss);
  }
  // Does each game deck equal its official list?
  const out = (id, rel) => edges.filter((e) => e[0] === id && e[1] === rel).map((e) => e[2]).sort();
  for (const gd of Object.values(nodes).filter((n) => n.kind === "deck" && n.official)) {
    const o = nodes["deck:" + gd.official];
    if (!o) continue;
    const key = (id) => JSON.stringify([Object.entries(nodes[id].counts ?? {}).sort(), out(id, "sector"), out(id, "boss")]);
    nodes[gd.id] = { ...gd, matchesOfficial: key(gd.id) === key(o.id) };
  }

  const dangling = [];
  const kept = edges.filter((e) => {
    const ok = nodes[e[0]] && nodes[e[2]];
    if (!ok && web.some((w) => w.id === e[0])) dangling.push(e);
    return ok;
  });
  return { ...base, nodes, edges: kept, dangling };
}
